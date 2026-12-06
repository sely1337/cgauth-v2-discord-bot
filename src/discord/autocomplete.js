// "uygulama" seçeneği için paneldeki uygulamaları Discord'un otomatik tamamlamasına verir.
// Değer olarak uygulama ID'si gider (ör. ake_f8411e76), isim olarak paneldeki adı.

// Autocomplete her tuş vuruşunda tetiklenir; panelin rate limit'ini (100 istek/saat)
// dökmemek için uygulama listesi 60 saniye önbelleklenir ve aynı anda gelen vuruşlar
// tek panel isteğini paylaşır.
const cache = { apps: null, at: 0, ttlMs: 60_000, pending: null };

async function fetchApps(cg) {
  if (cache.apps && Date.now() - cache.at < cache.ttlMs) return cache.apps;
  cache.pending ??= cg
    .fetchPanel()
    .then((panel) => {
      cache.apps = panel.apps;
      cache.at = Date.now();
      return cache.apps;
    })
    .finally(() => {
      cache.pending = null;
    });
  return cache.pending;
}

export async function respondWithApps(interaction, cg) {
  let choices = [];
  try {
    const typed = (interaction.options.getFocused() ?? '').toLowerCase();
    choices = (await fetchApps(cg))
      .filter((app) => app.name.toLowerCase().includes(typed))
      .slice(0, 25)
      .map((app) => ({ name: app.name, value: app.id }));
  } catch (error) {
    // Oturum yoksa/panel isteği başarısızsa öneri listesi boş kalır; asıl hata
    // komut çalıştırılınca gösterilir.
    console.error('Uygulama listesi alınamadı:', error.message);
  }
  await interaction.respond(choices).catch(() => {});
}
