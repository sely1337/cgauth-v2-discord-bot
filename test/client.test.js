import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';

// Testler ağa çıkmaz; session.js'in gerçek oturum dosyası yerine bu cookie'yi kullanması için
// ortam değişkeni testlerin en başında sabitlenir.
process.env.CGAUTH_COOKIE = 'test-cookie';

const { CgAuthClient } = await import('../src/cgauth/client.js');
const {
  AmbiguousLicenseError,
  LicenseNotFoundError,
  PanelError,
  SessionExpiredError,
} = await import('../src/cgauth/errors.js');

const CSRF = 'test-csrf-token';
const APP_NAMES = { ake_f8411e76: 'ake', jantiapp_76d43cf3: 'jantiapp' };

// Sahte panelin satır HTML'i — parsePanel'in beklediği yapı.
const rowHtml = (l) => `<tr>
<td><input type="checkbox" name="selected_ids[]" value="${l.lid}" class="lic-chk"></td>
<td>${l.app}</td>
<td><div class="key-row"><span class="key-val mono">${l.key}</span></div></td>
<td><span class="mono">${l.hwid}</span></td>
<td>${l.expires}</td>
<td>${l.duration}</td>
<td><span class="badge ${l.badge}">${l.status}</span></td>
<td style="text-align:center">${l.usage}</td>
<td>${l.note}</td>
<td>
<form method="post"><input type="hidden" name="_csrf" value="${CSRF}"><input type="hidden" name="do" value="freeze_license"><input type="hidden" name="lid" value="${l.lid}"></form>
${l.hwid !== '-' ? `<form method="post"><input type="hidden" name="_csrf" value="${CSRF}"><input type="hidden" name="do" value="hwid_reset"><input type="hidden" name="lid" value="${l.lid}"></form>` : ''}
<form method="post"><input type="hidden" name="_csrf" value="${CSRF}"><input type="hidden" name="do" value="delete_license"><input type="hidden" name="lid" value="${l.lid}"></form>
</td>
</tr>`;

const panelHtml = (state) => `<!doctype html><html><body><div id="main">
${state.flash ? `<div class="flash-${state.flash.type}">${state.flash.text}</div>` : ''}
<div class="sidebar-bottom"><div class="user-tile"><div class="avatar">T</div><div class="u-email">tester@example.com</div></div></div>
<form method="post" action="/user/?p=licenses"><input type="hidden" name="_csrf" value="${CSRF}"><input type="hidden" name="do" value="create_license"><select name="app_id"><option value="ake_f8411e76">ake</option><option value="jantiapp_76d43cf3">jantiapp</option></select></form>
<table><tbody>
${state.licenses.map(rowHtml).join('\n')}
</tbody></table>
</div></body></html>`;

// Panelin işlem semantiği: POST → 302 → GET güncel sayfa. Hata mesajları flash-err ile döner.
const applyAction = (state, body) => {
  const action = body.get('do');
  const lid = body.get('lid');
  const license = state.licenses.find((l) => l.lid === lid);
  switch (action) {
    case 'create_license': {
      const count = Number(body.get('count') || 1);
      const days = Number(body.get('days') || 0);
      const hours = Number(body.get('hours') || 0);
      for (let i = 0; i < count; i++) {
        state.licenses.push({
          lid: String(++state.nextLid),
          key: `TEST-${String(state.nextLid).padStart(4, '0')}-ABCD-EFGH`,
          app: APP_NAMES[body.get('app_id')],
          hwid: '-',
          expires: days || hours ? '01.01.2030 00:00' : 'Süresiz',
          duration: days ? `${days} gün` : '—',
          status: 'Kullanılmadı',
          badge: 'b',
          usage: 0,
          note: body.get('note') || '—',
        });
      }
      return { type: 'ok', text: `${count} lisans oluşturuldu.` };
    }
    case 'delete_license':
      if (!license) return { type: 'err', text: 'Lisans bulunamadı.' };
      state.licenses = state.licenses.filter((l) => l.lid !== lid);
      return { type: 'ok', text: 'Lisans silindi.' };
    case 'freeze_license':
      if (!license) return { type: 'err', text: 'Lisans bulunamadı.' };
      if (lid === '666') return { type: 'err', text: 'Bu lisans zaten dondurulmuş.' };
      license.status = 'Donduruldu';
      license.badge = 'b';
      return { type: 'ok', text: 'Lisans donduruldu.' };
    case 'hwid_reset':
      if (!license) return { type: 'err', text: 'Lisans bulunamadı.' };
      license.hwid = '-';
      return { type: 'ok', text: 'HWID sıfırlandı.' };
    default:
      return { type: 'err', text: `Bilinmeyen işlem: ${action}` };
  }
};

const makeFetch = (state) => async (url, init = {}) => {
  const u = new URL(url);
  if (u.pathname === '/user/login.php') {
    return new Response('<html>login</html>', { status: 200, headers: { 'content-type': 'text/html' } });
  }
  if (u.pathname !== '/user/') return new Response('not found', { status: 404 });
  if ((init.method ?? 'GET') === 'POST') {
    const flash = applyAction(state, new URLSearchParams(init.body));
    if (flash) state.flash = flash;
    return new Response(null, { status: 302, headers: { location: '/user/?p=licenses' } });
  }
  const html = panelHtml(state);
  state.flash = null; // panel PRG kullanır: mesaj bir kez gösterilir
  return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
};

const initialState = () => ({
  nextLid: 200,
  flash: null,
  licenses: [
    { lid: '101', key: 'AAAA-BBBB-CCCC-DDDD', app: 'ake', hwid: '78a0c2352684', expires: '01.12.2026 18:47', duration: '2 gün', status: 'Aktif', badge: 'g', usage: 5, note: '—' },
    { lid: '102', key: 'EEEE-FFFF-GGGG-HHHH', app: 'jantiapp', hwid: '-', expires: 'Süresiz', duration: '—', status: 'Aktif', badge: 'g', usage: 0, note: '—' },
    { lid: '666', key: 'ZZZZ-YYYY-XXXX-WWWW', app: 'ake', hwid: 'abcd1234efgh', expires: 'Süresiz', duration: '—', status: 'Donduruldu', badge: 'b', usage: 1, note: '—' },
    { lid: '103', key: 'DUP1-DUP2-DUP3-DUP4', app: 'ake', hwid: '-', expires: 'Süresiz', duration: '—', status: 'Aktif', badge: 'g', usage: 0, note: '—' },
    { lid: '104', key: 'DUP1-DUP2-DUP3-DUP4', app: 'jantiapp', hwid: '-', expires: 'Süresiz', duration: '—', status: 'Aktif', badge: 'g', usage: 0, note: '—' },
  ],
});

describe('CgAuthClient (sahte panel ile)', () => {
  let state;
  let cg;

  before(() => {
    state = initialState();
    cg = new CgAuthClient({ fetchImpl: makeFetch(state) });
  });

  it('fetchPanel sayfayı okur', async () => {
    const panel = await cg.fetchPanel();
    assert.equal(panel.account, 'tester@example.com');
    assert.equal(panel.licenses.length, state.licenses.length);
  });

  it('key küçük harf/boşlukla yazılsa da bulunur', async () => {
    const license = await cg.findLicense('aaaa bbbb cccc dddd');
    assert.equal(license.lid, '101');
  });

  it('lid ile de bulunur', async () => {
    const license = await cg.findLicense('102');
    assert.equal(license.key, 'EEEE-FFFF-GGGG-HHHH');
  });

  it('olmayan key LicenseNotFoundError verir', async () => {
    await assert.rejects(cg.findLicense('NOPE-NOPE-NOPE-NOPE'), LicenseNotFoundError);
  });

  it('aynı key iki uygulamada varsa AmbiguousLicenseError verir', async () => {
    await assert.rejects(cg.findLicense('DUP1-DUP2-DUP3-DUP4'), AmbiguousLicenseError);
  });

  it('createKeys istenen adette key oluşturur', async () => {
    const { created } = await cg.createKeys({ appId: 'ake_f8411e76', count: 2, days: 30, note: 'satış' });
    assert.equal(created.length, 2);
    assert.ok(created.every((l) => l.app === 'ake'));
    assert.ok(created.every((l) => l.key.startsWith('TEST-')));
    assert.equal(created[0].expires, '01.01.2030 00:00');
    assert.equal(created[0].note, 'satış');
    assert.equal((await cg.status()).licenseCount, state.licenses.length);
  });

  it('createKeys gün/saat verilmezse süresiz oluşturur', async () => {
    const { created } = await cg.createKeys({ appId: 'jantiapp_76d43cf3', count: 1 });
    assert.equal(created[0].expires, 'Süresiz');
  });

  it('createKeys bilinmeyen uygulamayı reddeder', async () => {
    await assert.rejects(cg.createKeys({ appId: 'yok_123' }), (error) => {
      assert.ok(error instanceof PanelError);
      assert.match(error.message, /Uygulama bulunamadı/);
      return true;
    });
  });

  it('freezeLicense key\'i dondurur', async () => {
    const { license } = await cg.freezeLicense('EEEE-FFFF-GGGG-HHHH');
    assert.equal(license.status, 'Donduruldu');
  });

  it('panel hata mesajını PanelError olarak yükseltir', async () => {
    await assert.rejects(cg.freezeLicense('666'), (error) => {
      assert.ok(error instanceof PanelError);
      assert.match(error.message, /zaten dondurulmuş/);
      return true;
    });
  });

  it('resetHwid bağlı HWID\'i temizler', async () => {
    const { before: old, license, changed } = await cg.resetHwid('AAAA-BBBB-CCCC-DDDD');
    assert.equal(changed, true);
    assert.equal(old.hwid, '78a0c2352684');
    assert.equal(license.hwid, '-');
  });

  it('resetHwid HWID yoksa değişiklik yapmaz', async () => {
    const { changed } = await cg.resetHwid('EEEE-FFFF-GGGG-HHHH');
    assert.equal(changed, false);
  });

  it('deleteLicense key\'i siler', async () => {
    const { license } = await cg.deleteLicense('aaaa-bbbb-cccc-dddd');
    assert.equal(license.key, 'AAAA-BBBB-CCCC-DDDD');
    assert.ok(!state.licenses.some((l) => l.key === 'AAAA-BBBB-CCCC-DDDD'));
    await assert.rejects(cg.deleteLicense('AAAA-BBBB-CCCC-DDDD'), LicenseNotFoundError);
  });
});

describe('CgAuthClient (oturum)', () => {
  it('panel giriş sayfasına yönlendirirse SessionExpiredError atar', async () => {
    const redirectFetch = async () =>
      new Response(null, { status: 302, headers: { location: '/user/login.php' } });
    const client = new CgAuthClient({ fetchImpl: redirectFetch });
    await assert.rejects(client.fetchPanel(), SessionExpiredError);
  });
});
