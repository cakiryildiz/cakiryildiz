import { $ } from '../lib/dom';

/** Sabit WhatsApp butonu: hero geçildikten sonra görünür. */
export function initWhatsappFab() {
  const fab = $('[data-wa-fab]');
  const hero = $('[data-hero]');
  if (!fab || !hero) return;
  new IntersectionObserver(([e]) => fab.classList.toggle('is-visible', !e.isIntersecting), { threshold: 0 }).observe(hero);
}
