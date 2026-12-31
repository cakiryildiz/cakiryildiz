import { gsap, ScrollTrigger, reducedMotion } from '../lib/motion';
import { $$, splitLines, debounce } from '../lib/dom';

/** Kaydırınca beliren metinler: [data-reveal-lines] satır satır, [data-reveal] blok olarak. */
export function initReveal() {
  if (reducedMotion()) return;

  const lineEls = $$('[data-reveal-lines]');
  for (const el of lineEls) {
    gsap.set(splitLines(el), { yPercent: 110 });
    ScrollTrigger.create({
      trigger: el,
      start: 'top 88%',
      once: true,
      onEnter: () => {
        el.dataset.revealed = '1';
        gsap.to(el.querySelectorAll('.line-inner'), { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.09 });
      },
    });
  }

  // Satır kırılımları genişliğe bağlı: genişlik değişince yeniden böl
  let w = window.innerWidth;
  window.addEventListener(
    'resize',
    debounce(() => {
      if (window.innerWidth === w) return;
      w = window.innerWidth;
      for (const el of lineEls) {
        const lines = splitLines(el);
        if (el.dataset.revealed !== '1') gsap.set(lines, { yPercent: 110 });
      }
      ScrollTrigger.refresh();
    }, 200),
  );

  for (const el of $$('[data-reveal]')) {
    const i = Number(getComputedStyle(el).getPropertyValue('--i') || 0);
    ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      once: true,
      onEnter: () => gsap.to(el, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', delay: i * 0.12 }),
    });
  }
}
