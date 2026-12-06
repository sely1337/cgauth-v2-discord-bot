// Cihaz tahmini. Discord interaction'ların hangi cihazdan yapıldığını bota söylemez;
// BetterDiscord'un PlatformIndicators gibi eklentilerinin kullandığı tek sinyal
// presence'taki client_status'tur (desktop/mobile/web). O eklentiler kendi istemcisinin
// içinde çalıştığı için veriye doğrudan erişir; bot içinse bu bir tahmindir:
// "yalnız mobilde çevrimiçi" kullanıcının komutu büyük olasılıkla telefondandır.
const statuses = new Map(); // userId -> clientStatus | null

export function trackPresence(userId, clientStatus) {
  statuses.set(userId, clientStatus ?? null);
}

const isOnline = (value) => typeof value === 'string' && value !== 'offline';

// 'mobile' | 'desktop' | 'unknown'
export function guessDevice(userId) {
  const cs = statuses.get(userId);
  if (!cs) return 'unknown'; // çevrimdışı / görünmez / presence verisi hiç gelmedi
  const mobile = isOnline(cs.mobile);
  const bigScreen = isOnline(cs.desktop) || isOnline(cs.web);
  if (mobile && !bigScreen) return 'mobile';
  if (bigScreen && !mobile) return 'desktop';
  return 'unknown'; // ikisi de açık: komutun hangisinden geldiği bilinemez
}
