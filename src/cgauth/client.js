import { load } from 'cheerio';
import {
  AmbiguousLicenseError,
  CloudflareBlockedError,
  LicenseNotFoundError,
  PanelError,
  SessionExpiredError,
} from './errors.js';
import { readSession } from './session.js';

export const BASE_URL = 'https://cheatauth.xyz';
const LICENSES_PATH = '/user/?p=licenses';
const LOGIN_PATH = '/user/login.php';
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const REQUEST_TIMEOUT_MS = 20_000;

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

// Panelde "2HYR-ZRC3-YKM8-TPZG" biçimindeki key'i eksik/yanlış tirelerle veya
// küçük harfle yazılmışsa da bulsun diye panelin biçimine çevirir.
export function normalizeKey(ref) {
  const raw = String(ref ?? '').trim().toUpperCase();
  const bare = raw.replace(/[\s-]/g, '');
  return /^[A-Z0-9]{16}$/.test(bare) ? bare.replace(/(.{4})(?=.)/g, '$1-') : raw;
}

// Lisans sayfasının HTML'ini okur. Panelin tamamı tek sayfa: hesap, uygulamalar ve
// bütün key'ler (her satır kendi işlem formlarıyla birlikte) burada durur.
export function parsePanel(html) {
  const $ = load(html);

  const apps = [];
  $('form')
    .filter((_, form) => $(form).find('input[name="do"]').val() === 'create_license')
    .first()
    .find('select[name="app_id"] option')
    .each((_, option) => apps.push({ id: $(option).attr('value'), name: clean($(option).text()) }));

  const licenses = [];
  $('table tr').each((_, tr) => {
    const lid = String($(tr).find('.lic-chk').val() ?? '').trim();
    if (!lid) return;
    const td = $(tr).children('td');
    const badge = td.eq(6).find('.badge');
    licenses.push({
      lid,
      app: clean(td.eq(1).text()),
      key: clean(td.eq(2).find('.key-val').text()),
      // Panel HWID'i zaten kısaltılmış gösterir ("78a0c2352684…"), bağlı değilken "-" yazar.
      hwid: clean(td.eq(3).text()),
      expires: clean(td.eq(4).text()),
      duration: clean(td.eq(5).text()),
      status: clean(badge.text()),
      // Rozet rengi (badge-g / -r / -b / -a / -p): emojiye çevirmek için saklanır.
      statusKind: badge.attr('class')?.match(/badge-(\w)/)?.[1] ?? null,
      usage: Number(clean(td.eq(7).text())) || 0,
      note: clean(td.eq(8).text()),
      // HWID bağlıysa panel satıra "↺ HWID" formunu koyar.
      hasHwid: $(tr).find('input[name="do"][value="hwid_reset"]').length > 0,
    });
  });

  const flashEl = $('#main .flash-ok, #main .flash-err').first();
  return {
    csrf: $('input[name="_csrf"]').first().val() || null,
    account: clean($('.user-tile .u-email').first().text()),
    apps,
    licenses,
    flash: flashEl.length
      ? { type: flashEl.hasClass('flash-ok') ? 'ok' : 'err', text: clean(flashEl.text()) }
      : null,
  };
}

const isCloudflareBlock = (res, html) =>
  res.headers.get('cf-mitigated') === 'challenge' || /Just a moment|Attention Required/i.test(html);

export class CgAuthClient {
  #fetchImpl;
  #baseUrl;

  constructor({ fetchImpl = globalThis.fetch, baseUrl = BASE_URL } = {}) {
    this.#fetchImpl = fetchImpl;
    this.#baseUrl = baseUrl;
  }

  // GET/POST atıp panelin HTML'ini döndürür. Yönlendirmeler elle izlenir: giriş sayfasına
  // düşmek "oturum bitti" demektir ve hata olarak yükselir.
  async #request(path, { method = 'GET', form } = {}) {
    const session = readSession();
    if (!session) throw new SessionExpiredError();

    const referer = new URL(LICENSES_PATH, this.#baseUrl).href;
    let url = new URL(path, this.#baseUrl);

    for (let hop = 0; hop < 6; hop++) {
      const isPost = method === 'POST';
      const res = await this.#fetchImpl(url, {
        method,
        redirect: 'manual',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
          Cookie: `cgauth_user=${session.cookie}`,
          'User-Agent': session.userAgent,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8',
          // Form POST'ları tarayıcı gibi Origin/Referer ile gider.
          ...(isPost && {
            'Content-Type': 'application/x-www-form-urlencoded',
            Origin: this.#baseUrl,
            Referer: referer,
          }),
        },
        body: isPost ? new URLSearchParams(form).toString() : undefined,
      });

      if (REDIRECT_STATUSES.has(res.status)) {
        const location = res.headers.get('location');
        if (!location) throw new PanelError('Panel yönlendirme hedefi göndermedi.');
        url = new URL(location, url);
        if (url.origin !== this.#baseUrl) throw new PanelError('Panel beklenmedik bir adrese yönlendirdi.');
        if (url.pathname === LOGIN_PATH) throw new SessionExpiredError();
        // 301/302/303 sonrası tarayıcı gibi GET'e dönülür.
        if (res.status !== 307 && res.status !== 308) {
          method = 'GET';
          form = undefined;
        }
        continue;
      }

      const html = await res.text();
      if (url.pathname === LOGIN_PATH) throw new SessionExpiredError();
      if (res.status === 429) {
        throw new PanelError('Panel istek sınırına takıldı (HTTP 429). Bir dakika sonra tekrar dene.');
      }
      if (res.status !== 200) {
        if ((res.status === 403 || res.status === 503) && isCloudflareBlock(res, html)) {
          throw new CloudflareBlockedError();
        }
        throw new PanelError(`Panel HTTP ${res.status} yanıtı döndürdü.`);
      }
      return html;
    }
    throw new PanelError('Panel çok fazla yönlendirme yaptı.');
  }

  // Lisans sayfası: hesap, uygulamalar ve tüm key'ler.
  async fetchPanel() {
    const panel = parsePanel(await this.#request(LICENSES_PATH));
    if (!panel.csrf) {
      throw new PanelError('Panel sayfası beklenmedik geldi (CSRF token bulunamadı). Panel değişmiş olabilir.');
    }
    return panel;
  }

  // Paneldeki her işlem aynı uç noktaya form POST'udur: _csrf + do=<işlem> + parametreler.
  // Panel PRG kullanır; yanıt (yönlendirme takip edilince) güncel lisans sayfasıdır.
  async #submit(panel, action, fields) {
    const html = await this.#request(LICENSES_PATH, {
      method: 'POST',
      form: { _csrf: panel.csrf, do: action, ...fields },
    });
    const after = parsePanel(html);
    if (after.flash?.type === 'err') throw new PanelError(after.flash.text);
    return after;
  }

  async status() {
    const panel = await this.fetchPanel();
    return { account: panel.account, apps: panel.apps, licenseCount: panel.licenses.length };
  }

  // ref, key kodu ("XXXX-XXXX-XXXX-XXXX") ya da panelin satır ID'si (lid) olabilir.
  async findLicense(ref) {
    return this.#locate(await this.fetchPanel(), ref);
  }

  async createKeys({ appId, count = 1, days, hours, note = '' }) {
    const panel = await this.fetchPanel();
    const app = panel.apps.find((a) => a.id === appId);
    if (!app) throw new PanelError(`Uygulama bulunamadı: ${appId}`);

    // Panelin "oluşturuldu" mesajının biçimine bağlı kalmamak için yeni key'ler
    // işlem öncesi/sonrası listelerin farkından bulunur.
    const known = new Set(panel.licenses.map((l) => l.lid));
    const isNew = (l) => !known.has(l.lid) && l.app === app.name;

    // Gün ve saat boş bırakılırsa panel key'i süresiz oluşturur.
    const form = { app_id: appId, count, note };
    if (days) form.days = days;
    if (hours) form.hours = hours;

    let after = await this.#submit(panel, 'create_license', form);
    let created = after.licenses.filter(isNew);
    if (created.length === 0) {
      // Yanıt liste sayfası değilse yeniden oku.
      after = await this.fetchPanel();
      created = after.licenses.filter(isNew);
    }
    if (created.length === 0) {
      throw new PanelError('Panel key oluşturdu ancak yeni key\'ler okunamadı. Panelden kontrol et.');
    }
    return { created, message: after.flash?.text };
  }

  async deleteLicense(ref) {
    const panel = await this.fetchPanel();
    const license = this.#locate(panel, ref);
    const after = await this.#submit(panel, 'delete_license', { lid: license.lid });
    if (after.licenses.some((l) => l.lid === license.lid)) {
      throw new PanelError('Panel key\'i silmedi. Panelden kontrol et.');
    }
    return { license, message: after.flash?.text };
  }

  async freezeLicense(ref) {
    const panel = await this.fetchPanel();
    const before = this.#locate(panel, ref);
    const after = await this.#submit(panel, 'freeze_license', { lid: before.lid });
    return {
      before,
      license: after.licenses.find((l) => l.lid === before.lid) ?? before,
      message: after.flash?.text,
    };
  }

  async resetHwid(ref) {
    const panel = await this.fetchPanel();
    const before = this.#locate(panel, ref);
    // HWID bağlı olmayan satırda panelde sıfırlama formu hiç yoktur.
    if (!before.hasHwid) return { before, license: before, changed: false };
    const after = await this.#submit(panel, 'hwid_reset', { lid: before.lid });
    return {
      before,
      license: after.licenses.find((l) => l.lid === before.lid) ?? before,
      changed: true,
      message: after.flash?.text,
    };
  }

  #locate(panel, ref) {
    const key = normalizeKey(ref);
    const byKey = panel.licenses.filter((l) => l.key.toUpperCase() === key);
    // Sayısal değer panelin satır ID'si (lid) de olabilir.
    const matches =
      byKey.length > 0 ? byKey : /^\d+$/.test(key) ? panel.licenses.filter((l) => l.lid === key) : [];
    if (matches.length > 1) throw new AmbiguousLicenseError(matches);
    if (matches.length === 0) throw new LicenseNotFoundError(`Key bulunamadı: ${key}`);
    return matches[0];
  }
}
