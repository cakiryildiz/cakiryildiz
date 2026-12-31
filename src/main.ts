// Font: Plus Jakarta Sans (yerel, @fontsource). latin + latin-ext alt kümeleri unicode-range ile yüklenir.
import '@fontsource-variable/plus-jakarta-sans/wght.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/sections/header.css';
import './styles/sections/hero.css';
import './styles/sections/route.css';
import './styles/sections/onboard.css';
import './styles/sections/tours-contact.css';

import { initImgFallback } from './lib/imgFallback';
import { initHeader } from './sections/header';
import { initHero } from './sections/hero';
import { initRoute } from './sections/route';
import { initOnboard } from './sections/onboard';
import { initContact } from './sections/contact';
import { reducedMotion } from './lib/motion';
import { whenNear } from './lib/dom';
import { initReveal } from './sections/reveal';
import { initWhatsappFab } from './sections/whatsapp';
import { initGallery } from './sections/gallery';
import { initPrivacy } from './sections/privacy';

initImgFallback(); // ilk sırada: çözülemeyen görseller JPEG'e geçer
initHeader();
initHero();
initOnboard();
initContact();
initWhatsappFab();
initGallery();
initPrivacy();
// Satır bölme ve rota ölçümü fontlar yüklendikten sonra (doğru yükseklikler için)
document.fonts.ready.then(() => {
  initReveal();
  initRoute();
});

// Su efekti: bölüm yaklaşınca ayrı parça olarak yüklenir. WebGL yoksa / hareket azaltıldıysa statik görsel kalır.
const route = document.querySelector<HTMLElement>('[data-route]');
const waterHost = document.querySelector<HTMLElement>('[data-water]');
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
if (route && waterHost && !reducedMotion() && hasWebGL()) {
  waterHost.classList.add('is-pending');
  whenNear(route, async () => {
    let ok = false;
    try {
      const { initWater } = await import('./sections/water');
      ok = initWater(route, waterHost);
    } catch (err) {
      console.info('Su efekti devre dışı, statik görsel kullanılıyor.', err);
    }
    waterHost.classList.remove('is-pending');
    if (!ok) waterHost.classList.remove('is-live');
  }, '800px 0px');
}
