import { $, $$ } from '../lib/dom';

/**
 * Görseller galerisi: ortada büyük, iki yanda küçük ve açılı slaytlar (CSS [data-pos]).
 * Oklar, klavye (←/→), sürükleme/kaydırma ve yandaki slayta tıklama. Döngüsel.
 * JS yoksa .gallery__track yatay kaydırılabilir bir listedir.
 */
export function initGallery() {
  const root = $('[data-gallery]');
  if (!root) return;
  const slides = $$<HTMLElement>('[data-gallery-slide]', root);
  const count = $('[data-gallery-count]', root);
  const n = slides.length;
  if (!n) return;
  let cur = 0;

  const render = () => {
    slides.forEach((s, i) => {
      let d = i - cur;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      s.dataset.pos = Math.abs(d) <= 2 ? String(d) : 'far';
      const active = d === 0;
      s.setAttribute('aria-hidden', String(!active));
      s.toggleAttribute('inert', Math.abs(d) > 1);
    });
    if (count) count.textContent = `${cur + 1} / ${n}`;
  };
  const go = (step: number) => {
    cur = (cur + step + n) % n;
    render();
  };

  root.classList.add('is-ready');
  render();

  $('[data-gallery-prev]', root)?.addEventListener('click', () => go(-1));
  $('[data-gallery-next]', root)?.addEventListener('click', () => go(1));
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  });
  // Yandaki slayta tıklayınca ona geç
  slides.forEach((s) =>
    s.addEventListener('click', () => {
      const p = Number(s.dataset.pos);
      if (p === -1 || p === 1) go(p);
    }),
  );

  // Sürükleme / kaydırma (dokunmatik + fare)
  const track = $('[data-gallery-track]', root)!;
  let x0: number | null = null;
  let y0 = 0;
  track.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
  track.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  });
  track.addEventListener('pointercancel', () => (x0 = null));
  track.addEventListener('dragstart', (e) => e.preventDefault());
}
