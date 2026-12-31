// Teknik ayarlar — müşteri metni yok. Tek yapılandırma noktası.

/** Medya yolları (public/ altında). */
export const mediaConfig = {
  imgBase: '/media/img',
  videoBase: '/media/video',
};

/**
 * Form gönderimi. endpoint null iken veri console.log ile yazılır ve başarı gösterilir.
 * Web3Forms: { provider: 'web3forms', endpoint: 'https://api.web3forms.com/submit', accessKey: '…' }
 *   Alıcı adresi koddan değil, anahtarın Web3Forms hesabından gelir. Anahtar herkese açık olacak şekilde tasarlanmıştır.
 * Formspree: { endpoint: 'https://formspree.io/f/XXXX', mode: 'json' }
 * Resend vb. (kendi sunucu fonksiyonunuz): { endpoint: '/api/contact', mode: 'json' }
 */
export const formConfig: {
  endpoint: string | null;
  mode: 'json' | 'form-data';
  provider?: 'web3forms';
  accessKey?: string;
  headers?: Record<string, string>;
} = {
  provider: 'web3forms',
  endpoint: 'https://api.web3forms.com/submit',
  accessKey: '3653c7db-3066-4b15-83a0-789d3f422aca',
  mode: 'json',
};

/** Bildirim e-postasındaki alan adları (alıcı Türkçe okur; sitenin diline bağlı değildir). */
export const formMailLabels = {
  subject: 'web sitesinden yeni talep',
  name: 'Ad Soyad',
  phone: 'Telefon',
  email: 'E-posta',
  date: 'Tercih edilen tarih',
  guests: 'Misafir sayısı',
  tour: 'Tur',
  route: 'Rota',
  message: 'Mesaj',
  lang: 'Site dili',
  source: 'Gönderildiği sayfa',
};

export const heroConfig = {
  /** Bu sorgu eşleşirse 720p sürümler kullanılır. */
  mobileQuery: '(max-width: 900px), (max-height: 600px)',
  curtainMs: 900,
  /** false: slayt başlık/alt başlıkları görünmez; ilk başlık yalnızca ekran okuyucular için h1 olarak kalır. */
  showText: false,
};

export const waterConfig = {
  simSizeDesktop: 256,
  simSizeMobile: 128,
  dprDesktop: 2,
  dprMobile: 1.5,
  mobileQuery: '(max-width: 760px), (pointer: coarse)',
};

/** "Teknede" dönen halkası. */
export const onboardConfig = {
  /** Bir tam tur süresi (sn). */
  periodS: 90,
  /** Kaydırma hızının ivmeye çevrilme katsayısı (rad/sn başına px/sn). */
  scrollBoost: 0.0004,
  /** Azami ivme (rad/sn). */
  maxBoost: 0.9,
  /** Arkadaki kartların azami bulanıklığı (px, yalnızca masaüstü). */
  maxBlur: 3,
};

export const breakpoints = {
  mobile: '(max-width: 760px)',
};
