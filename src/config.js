import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// .env proje kökünden okunur; bot hangi klasörden başlatılırsa başlatılsın.
dotenv.config({ path: path.join(ROOT, '.env') });

// Virgülle ayrılmış ID listelerini ("123, 456") diziye çevirir.
const idList = (value) => (value ?? '').split(',').map((id) => id.trim()).filter(Boolean);

export const config = {
  discordToken: process.env.DISCORD_TOKEN?.trim(),
  clientId: process.env.CLIENT_ID?.trim(),
  guildId: process.env.GUILD_ID?.trim() || undefined,
  authorizedUserIds: idList(process.env.AUTHORIZED_USER_IDS),
  authorizedRoleIds: idList(process.env.AUTHORIZED_ROLE_IDS),
  logChannelId: process.env.LOG_CHANNEL_ID?.trim() || undefined,
  // Testler kendi geçici klasörünü DATA_DIR ile belirtir; normalde data/ kullanılır.
  dataDir: process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data'),
};
