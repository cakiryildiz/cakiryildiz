import { Renderer, Program, Mesh, Triangle, RenderTarget, Texture } from 'ogl';
import { fullscreenVert, simFrag, renderFrag } from './shaders';
import { waterConfig, mediaConfig } from '../../config';
import { routeState } from '../../lib/bus';

const MAX_DROPS = 8;
/** QA için: çizilen kare sayısı ve durum (window.__water) */
const stats = { frames: 0, running: false, sim: 0 };
(window as unknown as { __water: typeof stats }).__water = stats;
type Drop = [number, number, number, number]; // x, y (sim uv, y yukarı), yarıçap (uv), güç

/** CSS rengi (#RRGGBB) → vec3 */
function cssColor(name: string, fallback: string): number[] {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  const m = v.match(/^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i);
  return m ? [1, 2, 3].map((i) => parseInt(m[i], 16) / 255) : [0, 0, 0];
}

/**
 * Rota bölümünün arka planı: GPU'da ping-pong yükseklik haritası.
 * Başarısız olursa false döner; statik görsel yerinde kalır.
 */
export function initWater(section: HTMLElement, host: HTMLElement): boolean {
  const mobile = matchMedia(waterConfig.mobileQuery).matches;
  const N = mobile ? waterConfig.simSizeMobile : waterConfig.simSizeDesktop;
  const dpr = Math.min(devicePixelRatio || 1, mobile ? waterConfig.dprMobile : waterConfig.dprDesktop);

  let renderer: Renderer;
  try {
    renderer = new Renderer({ dpr, alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  } catch {
    return false;
  }
  const gl = renderer.gl;
  if (!gl) return false;

  // Yarı-float, render edilebilir doku desteği
  let type: number;
  let internalFormat: number | undefined;
  if (renderer.isWebgl2) {
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
    type = (gl as WebGL2RenderingContext).HALF_FLOAT;
    internalFormat = (gl as WebGL2RenderingContext).RGBA16F;
  } else {
    const ext = gl.getExtension('OES_texture_half_float');
    if (!ext || !gl.getExtension('OES_texture_half_float_linear')) return false;
    gl.getExtension('EXT_color_buffer_half_float');
    type = ext.HALF_FLOAT_OES;
  }
  const rtOpts = { width: N, height: N, type, format: gl.RGBA, internalFormat, minFilter: gl.LINEAR, magFilter: gl.LINEAR, depth: false, wrapS: gl.CLAMP_TO_EDGE, wrapT: gl.CLAMP_TO_EDGE };
  let read = new RenderTarget(gl, rtOpts);
  let write = new RenderTarget(gl, rtOpts);
  gl.bindFramebuffer(gl.FRAMEBUFFER, read.buffer);
  const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!complete) return false;

  const geometry = new Triangle(gl);
  // OGL dizi uniform'ları için düz Array bekler (Array.isArray kontrolü)
  const drops: number[] = new Array(MAX_DROPS * 4).fill(0);
  const sim = new Program(gl, {
    vertex: fullscreenVert,
    fragment: simFrag,
    uniforms: {
      tPrev: { value: read.texture },
      uTexel: { value: [1 / N, 1 / N] },
      uOffset: { value: [0, 0] },
      uDamping: { value: 0.985 },
      uDrops: { value: drops },
    },
    depthTest: false,
    depthWrite: false,
  });
  const simMesh = new Mesh(gl, { geometry, program: sim });

  const waterTex = new Texture(gl, { wrapS: gl.MIRRORED_REPEAT, wrapT: gl.MIRRORED_REPEAT, generateMipmaps: true, minFilter: gl.LINEAR_MIPMAP_LINEAR });
  const img = new Image();
  img.decoding = 'async';
  img.src = `${mediaConfig.imgBase}/water-512.jpg`;
  img.onload = () => (waterTex.image = img);

  const view = new Program(gl, {
    vertex: fullscreenVert,
    fragment: renderFrag,
    uniforms: {
      tState: { value: read.texture },
      tWater: { value: waterTex },
      uRes: { value: [1, 1] },
      uSimSize: { value: 1 },
      uSimTexel: { value: [1 / N, 1 / N] },
      uScroll: { value: 0 },
      uTime: { value: 0 },
      uTile: { value: mobile ? 560 : 1000 },
      uTint: { value: cssColor('--lacivert', '#0B1F33') },
      uCrest: { value: cssColor('--turkuaz', '#2FA4A9') },
    },
    depthTest: false,
    depthWrite: false,
  });
  const viewMesh = new Mesh(gl, { geometry, program: view });

  const canvas = gl.canvas as HTMLCanvasElement;
  canvas.className = 'route__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  /* ---------- Boyut ---------- */
  let W = 1, H = 1, S = 1;
  function resize() {
    W = host.clientWidth;
    H = innerHeight; // OGL satır içi stil yazdığı için CSS yüksekliği okunmaz
    S = Math.max(W, H);
    renderer.setSize(W, H);
    view.uniforms.uRes.value = [W, H];
    view.uniforms.uSimSize.value = S;
  }
  resize();
  new ResizeObserver(resize).observe(host);
  visualViewport?.addEventListener('resize', resize);
  addEventListener('resize', resize);

  /* ---------- Girdi: imleç / parmak ---------- */
  const pending: Drop[] = [];
  const toSim = (cx: number, cy: number): [number, number] => {
    // css px (canvas'a göre, y aşağı) → sim uv (y yukarı)
    return [(cx + (S - W) / 2) / S, (H - cy + (S - H) / 2) / S];
  };
  const addDrop = (cx: number, cy: number, rPx: number, strength: number) => {
    if (pending.length >= MAX_DROPS - 2) pending.shift();
    const [x, y] = toSim(cx, cy);
    pending.push([x, y, rPx / S, strength]);
  };

  let last: { x: number; y: number; t: number } | null = null;
  const onMove = (clientX: number, clientY: number) => {
    const r = canvas.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) { last = null; return; }
    const t = performance.now();
    if (last) {
      const dist = Math.hypot(x - last.x, y - last.y);
      const speed = dist / Math.max(16, t - last.t); // px/ms
      if (dist > 4) addDrop(x, y, mobile ? 22 : 18, Math.min(0.12, 0.015 + speed * 0.04));
    }
    last = { x, y, t };
  };
  addEventListener('pointermove', (e) => e.pointerType === 'mouse' && onMove(e.clientX, e.clientY), { passive: true });
  addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t) onMove(t.clientX, t.clientY); }, { passive: true });
  addEventListener('touchend', () => (last = null), { passive: true });

  /* ---------- Döngü ---------- */
  let running = false;
  let raf = 0;
  let prevScroll: number | null = null;
  let t0 = performance.now();
  let wakeToggle = 0;

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    stats.frames++;
    const time = (now - t0) / 1000;

    // Canvas bölümde nerede? (sticky)
    const scrollIn = canvas.getBoundingClientRect().top - section.getBoundingClientRect().top;
    const dScroll = prevScroll === null ? 0 : scrollIn - prevScroll;
    prevScroll = scrollIn;

    // Tekne izi (wake): kıçtan sürekli iz, hızla güçlenir; yanlardan küçük dalgalar
    if (routeState.ready) {
      const bx = routeState.x, by = routeState.y - scrollIn;
      if (by > -60 && by < H + 60) {
        const a = (routeState.angle * Math.PI) / 180;
        const dx = Math.cos(a), dy = Math.sin(a);
        const sp = Math.min(routeState.speed, 30);
        addDrop(bx - dx * 34, by - dy * 34, 10, -(0.011 + sp * 0.003));
        wakeToggle ^= 1;
        const side = wakeToggle ? 1 : -1;
        if (sp > 0.5) addDrop(bx + dx * 10 - dy * 14 * side, by + dy * 10 + dx * 14 * side, 7, 0.008 + sp * 0.0015);
      }
      routeState.speed *= 0.9;
    }

    // Damlaları yükle
    drops.fill(0);
    pending.splice(0, MAX_DROPS).forEach((d, i) => d.forEach((v, k) => (drops[i * 4 + k] = v)));

    // 2 alt adım
    for (let step = 0; step < 2; step++) {
      sim.uniforms.tPrev.value = read.texture;
      sim.uniforms.uOffset.value = [0, step === 0 ? -dScroll / S : 0];
      renderer.render({ scene: simMesh, target: write });
      [read, write] = [write, read];
      if (step === 0) drops.fill(0);
    }

    view.uniforms.tState.value = read.texture;
    view.uniforms.uScroll.value = scrollIn;
    view.uniforms.uTime.value = time;
    renderer.render({ scene: viewMesh });
  }

  function setRunning(on: boolean) {
    if (on === running) return;
    running = on;
    stats.running = on;
    if (on) {
      prevScroll = null;
      raf = requestAnimationFrame(frame);
    } else cancelAnimationFrame(raf);
  }

  // Bölüm ekranda değilken render durur
  new IntersectionObserver(([e]) => setRunning(e.isIntersecting), { rootMargin: '100px 0px' }).observe(section);

  stats.sim = N;
  host.classList.add('is-live');
  return true;
}
