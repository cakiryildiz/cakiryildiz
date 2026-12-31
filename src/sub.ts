// Alt sayfalar (rotalar, tur sayfaları, hakkımızda) için giriş: hero/halka/su efekti yüklenmez.
// Font: Plus Jakarta Sans (yerel, @fontsource). latin + latin-ext alt kümeleri unicode-range ile yüklenir.
import '@fontsource-variable/plus-jakarta-sans/wght.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/sections/header.css';
import './styles/sections/tours-contact.css';
import './styles/sections/pages.css';

import { initImgFallback } from './lib/imgFallback';
import { initHeader } from './sections/header';
import { initReveal } from './sections/reveal';
import { initWhatsappFab } from './sections/whatsapp';
import { initRouteFilter } from './sections/routes';
import { initVoyage } from './sections/voyage';
import { initContact } from './sections/contact';
import { initGallery } from './sections/gallery';
import { initPrivacy } from './sections/privacy';

initImgFallback(); // ilk sırada: çözülemeyen görseller JPEG'e geçer
initHeader();
initWhatsappFab();
initRouteFilter();
initContact();
initVoyage();
initGallery();
initPrivacy();
document.fonts.ready.then(() => initReveal());
