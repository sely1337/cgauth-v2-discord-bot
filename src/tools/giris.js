// CG Auth oturumu açan yardımcı: gerçek bir tarayıcı penceresi açar, oradan giriş
// yapmanı bekler; giriş algılanınca cgauth_user cookie'sini data/session.json'a kaydeder.
//
// Kullanım: npm run giris
//   - Edge veya Chrome otomatik bulunur; farklı tarayıcı için CHROME_PATH=. ile yol ver.
//   - Tarayıcı profilini data/browser-profile altında saklar; tekrar çalıştırmada
//     oturum hâlâ geçerliyse yeniden giriş istemez.

import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { BASE_URL } from '../cgauth/client.js';
import { config } from '../config.js';
import { writeSession } from '../cgauth/session.js';

const BROWSER_PATHS = [
  process.env.CHROME_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/microsoft-edge',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const LOGIN_URL = `${BASE_URL}/user/login.php`;
const TIMEOUT_MS = 10 * 60 * 1000;

const executablePath = BROWSER_PATHS.find((p) => p && existsSync(p));
if (!executablePath) {
  console.error('Edge/Chrome bulunamadı. Kurulu tarayıcının yolunu CHROME_PATH ile ver, örn.:');
  console.error('  CHROME_PATH="C:\\\\Program Files\\\\...\\\\chrome.exe" npm run giris');
  process.exit(1);
}

console.log(`Tarayıcı açılıyor: ${executablePath}`);
console.log('CG Auth hesabınla giriş yap (Turnstile/2FA dahil). Giriş algılanınca oturum kaydedilecek.');

const browser = await puppeteer.launch({
  executablePath,
  headless: false,
  defaultViewport: null,
  userDataDir: path.join(config.dataDir, 'browser-profile'),
  args: ['--no-first-run', '--no-default-browser-check'],
});

try {
  const [page] = await browser.pages();
  await page.goto(LOGIN_URL, { waitUntil: 'domcontentloaded' });

  const deadline = Date.now() + TIMEOUT_MS;
  let loggedIn = false;
  while (Date.now() < deadline) {
    const url = new URL(page.url());
    if (url.pathname === '/user/' && url.searchParams.get('do') !== 'logout') {
      loggedIn = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  if (!loggedIn) {
    console.error('Zaman aşımı: 10 dakika içinde giriş yapılmadı.');
    process.exit(1);
  }

  // Panel çerezlerini oku ve botun kullanacağı oturumu yaz.
  const cookies = await page.cookies(BASE_URL);
  const cookie = cookies.find((c) => c.name === 'cgauth_user')?.value;
  if (!cookie) {
    console.error('cgauth_user çerezi bulunamadı; giriş tamamlanmamış olabilir.');
    process.exit(1);
  }
  const userAgent = await browser.userAgent();
  writeSession({ cookie, userAgent });

  console.log('✅ Oturum kaydedildi (data/session.json). Artık botu çalıştırabilirsin: npm start');
  console.log('   Not: oturumun süresi panel tarafında dolarsa bu komutu tekrar çalıştır.');
} finally {
  await browser.close().catch(() => {});
}
