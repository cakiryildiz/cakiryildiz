import { gsap, ScrollTrigger, reducedMotion } from '../lib/motion';
import { $ } from '../lib/dom';

/**
 * Tur sayfası haritası (fiyatların yanında): kaydırdıkça tekne kalkıştan varışa ilerler, arkasında iz kalır.
 * Tekne SVG'nin dışında (HTML) durur; yoldaki nokta viewBox'a göre yüzdeye çevrilir → her ekran boyutunda doğru yerde.
 * Hareket azaltıldıysa iz tam, tekne varışta sabit.
 */
export function initVoyage() {
  const root = $('[data-voyage]');
  const path = root && $<SVGPathElement>('[data-voyage-path]', root);
  const boat = root && $<HTMLElement>('[data-voyage-boat]', root);
  if (!root || !path || !boat) return;

  const [vx, vy, vw, vh] = (boat.dataset.vb ?? '0 0 1 1').split(' ').map(Number);
  const L = path.getTotalLength();

  const place = (p: number) => {
    const s = Math.min(Math.max(p, 0), 1) * L;
    const a = path.getPointAtLength(Math.max(0, s - 2));
    const b = path.getPointAtLength(Math.min(L, s + 2));
    const pt = path.getPointAtLength(s);
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    boat.style.left = `${((pt.x - vx) / vw) * 100}%`;
    boat.style.top = `${((pt.y - vy) / vh) * 100}%`;
    boat.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
    path.style.strokeDashoffset = String(1 - p);
  };

  if (reducedMotion()) {
    place(1);
    return;
  }

  root.classList.add('is-animated');
  const state = { p: 0 };
  place(0);
  gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: () => place(state.p),
    // Harita ekranın altına girince başlar, ~0,7 ekran kaydırmada biter (uzun kaydırma gerekmez)
    scrollTrigger: { trigger: root, start: 'top 85%', end: () => `+=${Math.round(window.innerHeight * 0.7)}`, scrub: 0.4, invalidateOnRefresh: true },
  });
  // Görseller/yazı tipleri sonrası yükseklik değişirse
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}
