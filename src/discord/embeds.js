// Komut çıktılarının ortak görünüm modeli. sendView() bu modeli kullanıcının
// tercihine göre Components V2 konteynerine ya da klasik embed'e çevirir.

export const COLORS = { ok: 0x1fd87a, err: 0xf24444, info: 0x4f7cff, warn: 0xfbbf24 };

// Panelin rozet renkleri (badge-g / -r / -b / -a / -p) emojiye çevrilir.
const STATUS_EMOJI = { g: '🟢', r: '🔴', b: '🔵', a: '🟠', p: '🟣' };

export const statusText = (license) => `${STATUS_EMOJI[license.statusKind] ?? '⚪'} ${license.status}`;

// Panelde boş görünen değerler "—" olur.
const orDash = (value) => value || '—';

export function licenseModel(license, { color = COLORS.info, title, description } = {}) {
  const model = {
    color,
    title: title ?? `🔑 ${license.key}`,
    fields: [
      { name: 'Uygulama', value: orDash(license.app), inline: true },
      { name: 'Durum', value: orDash(statusText(license)), inline: true },
      { name: 'Kullanım', value: String(license.usage), inline: true },
      { name: 'Bitiş', value: orDash(license.expires), inline: true },
      { name: 'Süre', value: orDash(license.duration), inline: true },
      { name: 'HWID', value: license.hasHwid ? orDash(license.hwid) : 'Yok', inline: true },
    ],
    footer: `ID: ${license.lid}`,
  };
  if (description) model.description = description;
  if (license.note && license.note !== '—') model.fields.push({ name: 'Not', value: license.note });
  return model;
}

export function errorModel(message) {
  return { color: COLORS.err, description: `⚠️ ${message}` };
}
