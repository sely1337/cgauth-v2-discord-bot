import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

const SESSION_FILE = path.join(config.dataDir, 'session.json');
const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

// Botun CG Auth oturumu. `npm run giris` (src/tools/giris.js) buraya yazar;
// CGAUTH_COOKIE / CGAUTH_USER_AGENT env'leri verilirse dosya yerine onlar kullanılır.
// Her istekte yeniden okunur, bu yüzden oturum yenilendiğinde botu yeniden başlatmak gerekmez.
export function readSession() {
  // Elle yapıştırırken "cgauth_user=..." biçiminde gelen değeri de kabul et.
  const envCookie = process.env.CGAUTH_COOKIE?.trim().replace(/^cgauth_user=/, '');
  if (envCookie) {
    return {
      cookie: envCookie,
      userAgent: process.env.CGAUTH_USER_AGENT?.trim() || DEFAULT_USER_AGENT,
      savedAt: null,
    };
  }

  try {
    const saved = JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8'));
    if (saved?.cookie) {
      return {
        cookie: saved.cookie,
        userAgent: saved.userAgent || DEFAULT_USER_AGENT,
        savedAt: saved.savedAt ?? null,
      };
    }
  } catch {
    // dosya yok ya da bozuk: oturum yok sayılır
  }
  return null;
}

export function writeSession({ cookie, userAgent }) {
  fs.mkdirSync(config.dataDir, { recursive: true });
  const savedAt = new Date().toISOString();
  fs.writeFileSync(SESSION_FILE, JSON.stringify({ cookie, userAgent, savedAt }, null, 2));
}
