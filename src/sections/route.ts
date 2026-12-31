import { gsap, ScrollTrigger, reducedMotion } from '../lib/motion';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { $, $$, debounce } from '../lib/dom';
import { breakpoints } from '../config';
import { routeState } from '../lib/bus';

gsap.registerPlugin(MotionPathPlugin);

type Pt = [number, number];

/** Catmull-Rom → kübik Bézier: noktalardan yumuşak S kıvrımlı path. */
function smoothPath(pts: Pt[]): string {
  const p = [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/**
 * Rota: bölüm boyunca inen S kıvrımlı SVG yol; kuşbakışı tekne MotionPath ile ilerler.
 * Pin yok — ScrollTrigger scrub: tekne ekranın dikey ortasına yakın kalır.
 */
export function initRoute() {
  const root = $('[data-route]');
  if (!root) return;
  const track = $('[data-route-track]', root)!;
  const svg = $<SVGSVGElement>('.route__svg', root)!;
  const ghost = $<SVGPathElement>('[data-route-ghost]', root)!;
  const trail = $<SVGPathElement>('[data-route-trail]', root)!;
  const boat = $('[data-route-boat]', root)!;
  const stops = $$('[data-stop]', root);
  const n = stops.length;
  const rm = reducedMotion();
  const mq = matchMedia(breakpoints.mobile);

  let tl: gsap.core.Timeline | null = null;
  let stopAt: number[] = [];

  function build() {
    tl?.scrollTrigger?.kill();
    tl?.kill();
    const w = track.clientWidth;
    const h = track.clientHeight;
    const mobile = mq.matches;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    // Path noktaları: masaüstünde orta eksen, mobilde sol kenar; durakların karşı tarafına kıvrılır
    const cx = mobile ? 38 : w / 2;
    // Kıvrım genişliği durak aralığıyla sınırlı: kısa rotada çizgi yataylaşıp tekne yana dönmesin
    const amp = mobile ? 16 : Math.min(w * 0.11, 150, (h / n) * 0.35);
    const pts: Pt[] = [[cx, 0]];
    stops.forEach((s, i) => {
      const y = ((i + 0.5) / n) * h;
      const side = s.classList.contains('stop--right') ? -1 : 1;
      pts.push([cx + (mobile ? (i % 2 ? amp : -amp) : side * amp), y]);
    });
    pts.push([cx, h]);
    const d = smoothPath(pts);
    ghost.setAttribute('d', d);
    trail.setAttribute('d', d);

    const L = trail.getTotalLength();
    trail.style.strokeDasharray = `${L}`;
    trail.style.strokeDashoffset = `${L}`;

    // Her durağın path üzerindeki ilerleme oranı (y eşleşmesiyle örnekleme)
    const samples = 400;
    stopAt = stops.map((_, i) => {
      const target = ((i + 0.5) / n) * h;
      for (let k = 0; k <= samples; k++) {
        if (trail.getPointAtLength((k / samples) * L).y >= target) return k / samples;
      }
      return 1;
    });

    const motionPath = { path: trail, align: trail, alignOrigin: [0.5, 0.5] as [number, number], autoRotate: true };

    if (rm) {
      // Hareket azaltıldı: tekne başta durur, duraklar görünür, iz çizilmez
      gsap.set(boat, { motionPath: { ...motionPath, end: 0 } });
      stops.forEach((s) => s.classList.add('is-visible'));
      publish();
      return;
    }

    let lastX = 0, lastY = 0;
    tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: track, start: 'top center', end: 'bottom center', scrub: 1 },
      onUpdate: () => {
        const p = tl!.progress();
        stops.forEach((s, i) => s.classList.toggle('is-visible', p >= stopAt[i] - 0.07));
        publish();
        routeState.speed = Math.hypot(routeState.x - lastX, routeState.y - lastY);
        lastX = routeState.x;
        lastY = routeState.y;
      },
    });
    tl.to(boat, { motionPath }, 0).to(trail, { strokeDashoffset: 0 }, 0);
    publish();
  }

  /** Teknenin konumunu su efektine bildir (bölüme göre px). */
  function publish() {
    const t = gsap.getProperty(boat, 'x') as number;
    const u = gsap.getProperty(boat, 'y') as number;
    const r = gsap.getProperty(boat, 'rotation') as number;
    routeState.x = t + boat.offsetWidth / 2 + track.offsetLeft;
    routeState.y = u + boat.offsetHeight / 2 + track.offsetTop;
    routeState.angle = r;
    routeState.ready = true;
  }

  build();
  let lastW = track.clientWidth;
  new ResizeObserver(debounce(() => {
    if (track.clientWidth === lastW) return;
    lastW = track.clientWidth;
    build();
    ScrollTrigger.refresh();
  }, 150)).observe(track);
  mq.addEventListener('change', () => { build(); ScrollTrigger.refresh(); });
}
