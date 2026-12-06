# CG Auth Discord Bot

[cheatauth.xyz](https://cheatauth.xyz) (CG Auth) lisans panelini Discord `/` komutlarıyla yöneten bot:
key oluşturma, silme, dondurma (freeze) ve HWID sıfırlama — hepsi Discord'dan.

## Hızlı Kurulum (özet)

> Gereksinim: [Node.js 18+](https://nodejs.org) (22 önerilir). Aşağıdaki adımların ayrıntısı [Kurulum](#kurulum) bölümünde.

1. `npm install`
2. `.env.example`'ı `.env` olarak kopyala → `DISCORD_TOKEN` ve `CLIENT_ID` doldur
3. Botu sunucuna ekle (aşağıdaki davet bağlantısı)
4. `npm run giris` → açılan tarayıcıda CG Auth'a giriş yap (şifren kaydedilmez)
5. `npm run deploy` → komutlar Discord'a kaydedilir
6. `npm start` → Discord'da `/key-olustur` yazmayı dene

## Komutlar

| Komut | Ne yapar |
|---|---|
| `/key-olustur` | Yeni key üretir (uygulama, adet, gün/saat, not). Uygulama adı otomatik tamamlanır. |
| `/key-sil` | Key'i kalıcı olarak siler. Önce bilgi gösterir, **Evet, sil** butonuyla onaylar. |
| `/key-freeze` | Key'i dondurur (erişim kesilir). *Panelde dondurmayı geri alan işlem yoktur.* |
| `/hwid-reset` | Key'e bağlı HWID'i sıfırlar; key yeni cihazda kullanılabilir olur. |
| `/key-bilgi` | Key'in durumunu, bitişini, HWID'ini ve notunu gösterir. |
| `/cg-oturum` | Panel oturumunun ve uygulamaların durumunu gösterir. |
| `/ui-mod` | Görünüm seçimi: otomatik (cihaza göre) / Components V2 / klasik embed. |

Tüm komutlar yalnızca **yetkili kişilere** açıktır (aşağıya bakın) ve yanıtlar **gizli (ephemeral)** gelir;
key'ler yalnızca senin göreceğin şekilde listelenir.

## Nasıl çalışıyor?

### Uygulama seçimi (`/key-olustur`)

`uygulama` alanı Discord'un **otomatik tamamlama (autocomplete)** özelliğini kullanır.
Kullanıcı uygulamayı elle yazmaz; yazmaya başladığında Discord botdan öneri ister ve
kullanıcı listeden seçer:

```
/key-olustur uygulama:a█        →  Discord, bota yazdığın metni yollar ("a")
                                   ↓
                                Bot panelden (/user/?p=licenses) uygulama listesini çeker
                                   ↓
                                Metne göre filtreler, en fazla 25 öneri döner
                                   ↓
        ake        (ake_f8411e76)
        jantiapp   (jantiapp_76d43cf3)
                                   ↓
Kullanıcı "ake" seçer → komut çalışır → bot panele app_id=ake_f8411e76 ile
do=create_license isteği atar → yeni key'leri Discord'a yazar.
```

Paneldeki uygulama listesi, `Key Ekle` formundaki açılır listeden okunur
(`id` = `ake_f8411e76` gibi panel ID'si, `name` = görünen ad). Discord'a **isim** gösterilir
ama komuta **ID** gönderilir; paneldeki adı değişse bile ID değişmediği sürece çalışır.

Autocomplete her tuş vuruşunda tetiklendiği için bot uygulama listesini **60 saniye**
önbelleğe alır — panelin 100 istek/saat limiti zarar görmez. Panele yeni uygulama
eklediysen bir dakika içinde komutta görünür.

### Görünüm: Components V2 ya da klasik embed

Discord, interaction'ların **hangi cihazdan** yapıldığını bota söylemez. PlatformIndicators
gibi BetterDiscord eklentileri bu bilgiyi kendi istemcisinin içindeki presence verisinden
okur; botlar için aynı veri `Presence Intent` ile gelir. Bot kullanıcıların presence'ındaki
`client_status` alanını takip eder ve şöyle karar verir:

- Yalnızca mobil çevrimiçi → **klasik embed**
- Masaüstü/web çevrimiçi → **Components V2** (renkli konteyner kutusu)
- İkisi de açık, görünmez mod veya veri yok → **Components V2** (varsayılan)

Bu bir tahmindir: presence, komutun gönderildiği cihazı değil anlık oturumları yansıtır.
Her kullanıcı `/ui-mod` ile görünümü elle sabitleyebilir (`Otomatik` ile tespit tekrar
açılır). Not: Components V2 mobil Discord uygulamalarında da düzgün render edilir; ayar
tamamen zevk meselesidir.

### Panel iletişimi

- Botun panele girişi tarayıcı gibi çalışır: kayıtlı `cgauth_user` çerezi + User-Agent ile
  HTML sayfaları çeker, form POST'larını yapar. Login sayfası Cloudflare Turnstile korumalı
  olduğundan bot **şifreni asla bilmez**; kaydedilen tek şey oturum çerezidir.
- Panelden dönen hata mesajları (`flash-err`) birebir kullanıcıya yansıtılır; oturum bitince
  bot "oturum doldu" der ve `npm run giris` yeterlidir.
- Key aramaları hem key kodu hem panel satır ID'si (`lid`) ile çalışır. Aynı kod iki
  uygulamada varsa bot karışıklığı önlemek için hata verir ve ID ile hedeflemeni ister.

## Kurulum

Gereksinim: [Node.js 18+](https://nodejs.org) (22 önerilir).

```bash
npm install
copy .env.example .env   # Windows (cmd); Git Bash'te: cp .env.example .env
```

### 1. Discord tarafı

1. [Discord Developer Portal](https://discord.com/developers/applications) → **New Application**.
2. **Bot** sekmesi → **Reset Token** → token'ı `.env` içindeki `DISCORD_TOKEN`'a yaz.
3. Aynı sekmede **Privileged Gateway Intents** → **Presence Intent**'i aç — botun cihaz
   tespiti (telefonda klasik embed, PC'de Components V2) bunu kullanır. Açmazsan bot yine
   çalışır; sadece cihaz tespiti olmaz ve herkese Components V2 gösterilir.
4. **General Information** → **Application ID**'yi `CLIENT_ID`'ye yaz.
5. Botu sunucuna ekle: aşağıdaki URL'de `CLIENT_ID` yerine kendi ID'ni yaz ve tarayıcıda aç:

   ```
   https://discord.com/oauth2/authorize?client_id=CLIENT_ID&scope=bot+applications.commands&permissions=0
   ```

### 2. CG Auth oturumu

Login sayfası Cloudflare Turnstile korumalı olduğu için bot şifrenle giriş yapamaz.
Onun yerine bir kez gerçek tarayıcıyla giriş yapıp oturumu kaydediyoruz:

```bash
npm run giris
```

Edge/Chrome penceresi açılır → CG Auth hesabınla giriş yap → bot `cgauth_user` çerezini
`data/session.json`'a kaydeder ve pencereyi kapatır. **Şifren hiçbir yere yazılmaz**;
yalnızca oturum çerezi kaydedilir.

> Oturumun süresi panel tarafında dolarsa (bot "oturum doldu" hatası verir) `npm run giris`'i tekrar çalıştır.

Elle yapmak istersen: tarayıcıda paneldesine gir → F12 → Application → Cookies → `cgauth_user`
değerini `.env` içindeki `CGAUTH_COOKIE`'ye yaz.

### 3. Komutları kaydet ve başlat

```bash
npm run deploy   # slash komutları Discord'a kaydeder
npm start        # botu başlatır
```

`.env` içindeki `GUILD_ID` boşsa komutlar **global** kaydedilir (Discord'da görünmesi ~1 saat sürebilir).
Sunucu ID'si yazarsan kayıt anında tamamlanır: Discord → sunucu ayarları → Widget → Server ID.

## Yetkilendirme

- Sunucuda **Administrator** iznine sahip üyeler her komutu kullanabilir.
- Ek kişiler/roller için `.env` içine Discord ID'lerini yaz (ID'yi almak için Discord'da
  geliştirici modunu açıp kullanıcıya/role sağ tıkla → *Copy ID*):

  ```
  AUTHORIZED_USER_IDS=123456789012345678,234567890123456789
  AUTHORIZED_ROLE_IDS=345678901234567890
  ```

## Log kanalı

`.env` içinde `LOG_CHANNEL_ID` belirtilirse yapılan her işlem (key oluşturma/silme,
dondurma, HWID reset) o kanala kim yaptığı ve ne zaman yapıldığıyla birlikte düşer.

## Sınırlar ve notlar

- Panel hesabında API rate limit **100 istek/saat**; botun her komutu panel açıp 1-2 istek atar.
- `/key-freeze` panelin tek yönlü **Dondur** işlemidir; panelde "çözme" işlemi yoktur.
- Panelde botun dışında da `ban_license`, `suspend_license`, toplu silme, toplu HWID reset,
  süre ekleme uçları vardır (`src/cgauth/client.js` içinde aynı kalıpla yeni komut ekleyebilirsin).
- Key'ler birden fazla uygulamada aynı kodla varsa bot hangi key'in kastedildiğini sorar;
  satır ID'si (`/key-bilgi`'de footer'daki ID) ile hedefleyebilirsin.

## Güvenlik

- `data/session.json` ve `.env` **tam panel erişimi** demektir; paylaşma, commit'leme
  (`.gitignore` kapsamda) veya ortak klasörde bırakma.
- Botu herkesin olduğu sunucularda çalıştırıyorsan komutları yalnızca senin
  yönetici kanalında açığa al.

## Sorun giderme

| Sorun | Çözüm |
|---|---|
| "CG Auth oturumu yok ya da süresi dolmuş" | `npm run giris` |
| "Cloudflare isteği engelledi" | 1-2 dk bekleyip tekrar dene |
| Komutlar Discord'da görünmüyor | `npm run deploy` çalıştırdın mı? Global kayıtta ~1 saat sürebilir; `GUILD_ID` yaz. |
| `/key-olustur`'da uygulama listesi boş geliyor | Oturum doldu: `npm run giris`. Panele yeni uygulama eklediysen 1 dk bekle (önbellek). |
| Telefonda V2 kutu görünümü hoşuma gitmiyor | `/ui-mod` → **Her zaman klasik embed** (ya da Otomatik'e al). |
| Konsolda "Presence Intent kapalı" uyarısı | Developer Portal → Bot → Privileged Gateway Intents → Presence Intent'i aç. Açmazsan cihaz tespiti olmaz, herkese V2 gösterilir. |
| "Bu komutu kullanma yetkin yok" | Administrator ol ya da `.env`'e ID'lerini ekle. |
| `npm run giris` tarayıcı bulamıyor | `CHROME_PATH="C:\...\msedge.exe" npm run giris` |

## Testler

```bash
npm test
```

Panel ayrıştırma, key normalizasyonu ve istemci işlemleri (sahte panel sunucusu üzerinden,
ağa çıkmadan) test edilir.
