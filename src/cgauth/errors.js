// CG Auth istemcisinden çıkan hatalar. Discord tarafı mesajı bu tiplere göre seçer,
// bu yüzden message alanları kullanıcıya gösterilebilecek Türkçe metinlerdir.

export class CgAuthError extends Error {}

// cgauth_user cookie'si yok ya da geçersiz: panel giriş sayfasına yönlendirdi.
export class SessionExpiredError extends CgAuthError {
  constructor() {
    super('CG Auth oturumu yok ya da süresi dolmuş. Botun çalıştığı bilgisayarda `npm run giris` çalıştırıp tarayıcıdan giriş yap.');
  }
}

// Cloudflare, isteği bot korumasıyla engelledi.
export class CloudflareBlockedError extends CgAuthError {
  constructor() {
    super('Cloudflare isteği engelledi. Birkaç dakika sonra tekrar dene.');
  }
}

// Panel bir işlemi reddetti (flash-err) ya da beklenmedik bir yanıt döndü.
export class PanelError extends CgAuthError {}

// Verilen key/lid panelde bulunamadı.
export class LicenseNotFoundError extends CgAuthError {}

// Aynı key birden fazla uygulamada var; hangisinin kastedildiği belirsiz.
export class AmbiguousLicenseError extends CgAuthError {
  constructor(licenses) {
    const list = licenses.map((l) => `${l.key} (uygulama: ${l.app}, ID: ${l.lid})`).join('\n');
    super(`Bu key birden fazla uygulamada kayıtlı, hangisi olduğunu belirtmek için ID ile dene:\n${list}`);
    this.licenses = licenses;
  }
}
