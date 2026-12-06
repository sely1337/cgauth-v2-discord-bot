import {
  ContainerBuilder,
  EmbedBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
} from 'discord.js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { guessDevice } from './presence.js';

// ── Kullanıcı başına görünüm tercihi ─────────────────────────────────────
// 'v2' (Components V2 kutuları) | 'embed' (klasik) | 'auto' (cihaza göre).
// Veri data/ui-prefs.json'da tutulur; her editReply'de yeniden okunur.

const PREFS_FILE = path.join(config.dataDir, 'ui-prefs.json');

let prefsCache = null;
function prefs() {
  if (prefsCache) return prefsCache;
  try {
    prefsCache = JSON.parse(readFileSync(PREFS_FILE, 'utf8'));
  } catch {
    prefsCache = {};
  }
  return prefsCache;
}

export function setUiMode(userId, mode) {
  prefs()[userId] = { mode, at: new Date().toISOString() };
  mkdirSync(config.dataDir, { recursive: true });
  writeFileSync(PREFS_FILE, JSON.stringify(prefs(), null, 2));
}

export function uiMode(userId) {
  const pref = prefs()[userId]?.mode;
  if (pref === 'v2' || pref === 'embed') return pref;
  // Tercih yok / 'auto': cihaz tahmini — yalnız mobilde çevrimiçi kullanıcıya klasik embed,
  // diğer herkese (PC, belirsiz, veri yok) Components V2.
  return guessDevice(userId) === 'mobile' ? 'embed' : 'v2';
}

// ── Görünüm modeli → Discord mesajı ──────────────────────────────────────
// Komutlar EmbedBuilder yerine nötr "model" üretir (color/title/description/fields/footer);
// sendView() bunu kullanıcının görünümüne göre embed'e ya da CV2 konteynerine çevirir.

// CV2'de embed alanı tablosu yok; inline alanlar üçlü gruplar halinde yan yana, diğerleri
// kendi satırına yazılır.
function fieldsToText(fields) {
  const inline = fields.filter((f) => f.inline).map((f) => `**${f.name}:** ${f.value}`);
  const lines = [];
  for (let i = 0; i < inline.length; i += 3) lines.push(inline.slice(i, i + 3).join(' · '));
  for (const f of fields.filter((f) => !f.inline)) lines.push(`**${f.name}:** ${f.value}`);
  return lines.join('\n');
}

export function toContainer(model, rows = []) {
  const container = new ContainerBuilder().setAccentColor(model.color);
  if (model.title) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${model.title}`));
  }
  if (model.description) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(model.description));
  }
  if (model.fields?.length > 0) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(fieldsToText(model.fields)));
  }
  if (model.footer || rows.length > 0) {
    container.addSeparatorComponents(
      new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
    );
  }
  if (rows.length > 0) container.addActionRowComponents(...rows);
  if (model.footer) {
    // "-#" Discord'un küçük/alt yazı markdown'ı; embed footer'ının CV2 karşılığı.
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${model.footer}`));
  }
  return container;
}

function toEmbed(model) {
  const embed = new EmbedBuilder().setColor(model.color);
  if (model.title) embed.setTitle(model.title);
  if (model.description) embed.setDescription(model.description);
  if (model.footer) embed.setFooter({ text: model.footer });
  if (model.fields?.length > 0) embed.addFields(model.fields);
  return embed;
}

// Komut yanıtlarını kullanıcının görünümüne göre gönderir. Components V2 gönderimi
// (eski istemci/portal farkı vb.) başarısız olursa aynı içerik klasik embed ile denenir.
export async function sendView(interaction, userId, { model, rows = [] }) {
  if (uiMode(userId) === 'embed') {
    return interaction.editReply({ embeds: [toEmbed(model)], components: rows });
  }
  try {
    return await interaction.editReply({
      components: [toContainer(model, rows)],
      flags: MessageFlags.IsComponentsV2,
    });
  } catch (error) {
    console.error('Components V2 gönderilemedi, klasik embed ile deneniyor:', error.message);
    return interaction.editReply({ embeds: [toEmbed(model)], components: rows });
  }
}
