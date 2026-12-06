import { EmbedBuilder } from 'discord.js';

export const COLORS = { ok: 0x1fd87a, err: 0xf24444, info: 0x4f7cff, warn: 0xfbbf24 };

// Panelin rozet renkleri (badge-g / -r / -b / -a / -p) emojiye çevrilir.
const STATUS_EMOJI = { g: '🟢', r: '🔴', b: '🔵', a: '🟠', p: '🟣' };

export const statusText = (license) => `${STATUS_EMOJI[license.statusKind] ?? '⚪'} ${license.status}`;

// Boş embed alanı Discord'a gönderilemez; panelde boş görünen değerler "—" olur.
const orDash = (value) => value || '—';

export function licenseEmbed(license, { color = COLORS.info, title } = {}) {
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title ?? `🔑 ${license.key}`)
    .addFields(
      { name: 'Uygulama', value: orDash(license.app), inline: true },
      { name: 'Durum', value: orDash(statusText(license)), inline: true },
      { name: 'Kullanım', value: String(license.usage), inline: true },
      { name: 'Bitiş', value: orDash(license.expires), inline: true },
      { name: 'Süre', value: orDash(license.duration), inline: true },
      { name: 'HWID', value: license.hasHwid ? orDash(license.hwid) : 'Yok', inline: true },
    )
    .setFooter({ text: `ID: ${license.lid}` });
  // Not yoksa alan hiç eklenmez.
  if (license.note && license.note !== '—') embed.addFields({ name: 'Not', value: license.note });
  return embed;
}

export const errorEmbed = (message) => new EmbedBuilder().setColor(COLORS.err).setDescription(`⚠️ ${message}`);
