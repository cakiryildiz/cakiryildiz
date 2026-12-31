import { gsap, ScrollTrigger, reducedMotion } from '../lib/motion';
import { $, $$, debounce } from '../lib/dom';
import { onboardConfig, breakpoints } from '../config';

/**
 * "Teknede" bölümü: başlığın etrafında yavaşça dönen 3B halka.
 * - Kartlar eğik bir elips üzerinde dizilir (kamera hafif yukarıdan bakar):
 *   öndekiler aşağıda, büyük ve net; arkadakiler yukarıda, küçük, soluk ve bulanık.
 * - CSS 3D yerine JS izdüşümü: z-sırası, opaklık ve bulanıklık açıya göre hesaplanır.
 * - Kaydırma hızı halkaya kısa bir ivme verir (aşağı kaydırınca hızlanır, yukarıda geri döner).
 * - Yalnızca ekrandayken ve sekme görünürken döner. Duraklat düğmesi (WCAG 2.2.2).
 * - Hareket azaltıldıysa halka sabit durur.
 * - Kartlar düğmedir: üzerine gelince büyür (CSS), tıklanınca <dialog> içinde büyük açılır.
 *   Fare kartın üzerindeyken ya da büyük görsel açıkken halka durur.
 */
export function initOnboard() {
  const root = $('[data-onboard]');
  if (!root) return;
  const stage = $('[data-ob-stage]', root)!;
  const items = $$('[data-ob-item]', root);
  const caps = items.map((it) => $('.ob-item__cap', it));
  const pauseBtn = $<HTMLButtonElement>('[data-ob-pause]', root);
  const n = items.length;
  if (!n) return;
  const rm = reducedMotion();

  // Kartlara sabit (deterministik) küçük sapmalar: dağınık, el yapımı bir görünüm
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const jit = items.map(() => ({ y: rnd() * 2 - 1, r: 0.88 + rnd() * 0.2, tilt: (rnd() * 2 - 1) * 6 }));

  let W = 0;
  let H = 0;
  let mobile = false;
  let rot = rm ? 0.35 : 0;
  let boost = 0;
  const lastBlur = new Array<number>(n).fill(-1);
  const TAU = Math.PI * 2;

  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    mobile = matchMedia(breakpoints.mobile).matches;
  }

  function render() {
    // Mobilde yatay yarıçap geniş: yandaki kartlar ekran dışına çıkar, metnin üstüne binmez
    const rx = W * (mobile ? 0.76 : 0.43);
    // Elips asimetrik: arka yarı yukarıya daha çok açılır, ön yarı basık (öndeki büyük kartlar taşmasın)
    const ryBack = H * (mobile ? 0.34 : 0.33);
    const ryFront = H * (mobile ? 0.3 : 0.28);
    const jy = H * (mobile ? 0.04 : 0.07);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rot;
      const z = Math.cos(a); // 1 = en ön, -1 = en arka
      const t = (z + 1) / 2;
      const j = jit[i];
      const x = Math.sin(a) * rx * j.r;
      const y = z * (z > 0 ? ryFront : ryBack) + j.y * jy;
      const sc = 0.4 + 0.52 * t;
      const el = items[i];
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${sc.toFixed(3)}) rotate(${(j.tilt * (0.4 + t * 0.6)).toFixed(2)}deg)`;
      el.style.opacity = (0.28 + 0.72 * t ** 1.3).toFixed(3);
      el.style.zIndex = String(Math.round(t * 100));
      // Bulanıklık yalnızca masaüstünde ve 0,5 px adımlarla (her karede filtre yazılmasın)
      const b = !mobile && t < 0.5 ? Math.round((0.5 - t) * 2 * onboardConfig.maxBlur * 2) / 2 : 0;
      if (b !== lastBlur[i]) {
        el.style.filter = b ? `blur(${b}px)` : '';
        lastBlur[i] = b;
      }
      const cap = caps[i];
      if (cap) cap.style.opacity = Math.min(1, Math.max(0, (t - 0.62) / 0.25)).toFixed(2);
    }
  }

  /* ---------- Büyük görsel (lightbox) ---------- */
  let hovering = false;
  let lbOpen = false;
  let onHold = () => {};
  const dialog = $<HTMLDialogElement>('[data-ob-lightbox]', root);
  if (dialog) {
    const media = $('[data-lb-media]', dialog)!;
    const cap = $('[data-lb-cap]', dialog)!;
    let opener: HTMLElement | null = null;
    // Dialog'u bölümün dışına (body sonuna) taşı: bölümdeki overflow/isolation etkilemesin
    document.body.append(dialog);

    const open = (btn: HTMLElement) => {
      const pic = btn.querySelector('picture');
      if (!pic) return;
      const big = pic.cloneNode(true) as HTMLElement;
      big.removeAttribute('class');
      // Büyük boy: tarayıcı srcset'ten ekrana uygun (1200 px'e kadar) sürümü seçer
      big.querySelectorAll('source').forEach((s) => s.setAttribute('sizes', '(max-width: 760px) 92vw, min(60rem, 80vh)'));
      const img = big.querySelector('img')!;
      img.loading = 'eager';
      img.removeAttribute('class');
      media.replaceChildren(big);
      cap.textContent = btn.dataset.label ?? '';
      opener = btn;
      dialog.showModal();
      lbOpen = true;
      onHold();
    };
    const close = () => dialog.open && dialog.close();

    root.addEventListener('click', (e) => {
      const btn = (e.target as Element).closest<HTMLElement>('[data-ob-open]');
      if (btn) open(btn);
    });
    $('[data-lb-close]', dialog)?.addEventListener('click', close);
    // Görselin dışına (koyu zemine) tıklayınca kapanır
    dialog.addEventListener('click', (e) => {
      if (!(e.target as Element).closest('img, [data-lb-close]')) close();
    });
    dialog.addEventListener('close', () => {
      lbOpen = false;
      media.replaceChildren();
      opener?.focus({ preventScroll: true });
      onHold();
    });
  }
  root.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const over = !!(e.target as Element).closest('[data-ob-open]');
    if (over !== hovering) { hovering = over; onHold(); }
  });
  root.addEventListener('pointerleave', () => { if (hovering) { hovering = false; onHold(); } });

  measure();
  render();
  root.classList.add('is-ready');
  addEventListener('resize', debounce(() => { measure(); render(); }, 150));
  if (rm) {
    if (pauseBtn) pauseBtn.hidden = true;
    return;
  }

  /* ---------- Dönüş ---------- */
  const speed = TAU / onboardConfig.periodS; // rad/sn
  let userPaused = false;
  let visible = false;
  let ticking = false;

  const tick = (_time: number, deltaMs: number) => {
    const dt = Math.min(deltaMs, 64) / 1000;
    rot += (speed + boost) * dt;
    boost *= Math.pow(0.05, dt); // ivme ~1 sn'de söner
    render();
  };
  function sync() {
    const run = visible && !userPaused && !document.hidden && !hovering && !lbOpen;
    if (!run) boost = 0;
    if (run && !ticking) gsap.ticker.add(tick);
    if (!run && ticking) gsap.ticker.remove(tick);
    ticking = run;
  }

  onHold = sync;

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) measure();
    sync();
  }).observe(root);
  document.addEventListener('visibilitychange', sync);

  ScrollTrigger.create({
    trigger: root,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: (self) => {
      if (userPaused || hovering || lbOpen) return;
      const v = self.getVelocity(); // px/sn
      boost = Math.max(-onboardConfig.maxBoost, Math.min(onboardConfig.maxBoost, boost + v * onboardConfig.scrollBoost));
    },
  });

  pauseBtn?.addEventListener('click', () => {
    userPaused = !userPaused;
    boost = 0;
    pauseBtn.setAttribute('aria-pressed', String(userPaused));
    pauseBtn.setAttribute('aria-label', (userPaused ? pauseBtn.dataset.labelPlay : pauseBtn.dataset.labelPause) ?? '');
    sync();
  });
}
