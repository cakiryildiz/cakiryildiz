import { gsap, reducedMotion } from '../lib/motion';
import { $, $$, splitLines, debounce } from '../lib/dom';
import { heroConfig, mediaConfig } from '../config';

/**
 * Hero slayt değiştirici.
 * - Her slayt bir fotoğraf; "Ken Burns" hareketiyle (yavaş yakınlaşma + yana kayma) video hissi verir.
 *   Yön içerikten gelir: data-zoom (in|out), data-pan (left|right).
 *   Görsel mobilde ekran yüksekliğine göre boyutlanır ve yanlardan taşar → kayma payı geniştir.
 * - İsteğe bağlı: slaytta data-video varsa video görselin üstünde oynatılır (yalnızca aktif + sıradaki DOM'da).
 * - Perde: yeni slayt clip-path ile soldan sağa açılır (expo.inOut).
 * - Başlık/alt başlık satırları maskeli olarak aşağıdan gelir.
 * - Sekme gizlenince / hero ekran dışındayken hareket, videolar ve zamanlayıcı durur.
 */
export function initHero() {
  const root = $('[data-hero]');
  if (!root) return;
  const slides = $$('.hero__slide', root);
  const texts = $$('.hero__text', root);
  const dots = $$<HTMLButtonElement>('.hero__dot', root);
  const pauseBtn = $<HTMLButtonElement>('[data-hero-pause]', root);
  const n = slides.length;
  const interval = Number(root.dataset.interval) || 7000;
  const quality = matchMedia(heroConfig.mobileQuery).matches ? '720' : '1080';
  const rm = reducedMotion();

  let active = 0;
  let busy = false;
  let userPaused = rm; // hareket azaltıldıysa otomatik geçiş kapalı
  let docHidden = document.hidden;
  let offscreen = false;
  const progress = { v: 0 };
  let timer: gsap.core.Tween | null = null;

  /* ---------- Ken Burns ---------- */
  const imgOf = (i: number) => $<HTMLImageElement>('.hero__poster img', slides[i]);
  const kb: (gsap.core.Tween | null)[] = slides.map(() => null);
  const shouldPlay = () => !docHidden && !offscreen;

  /** Slaytın hareketini baştan başlatır. Süre: bekleme + iki perde (geçiş boyunca da akmaya devam etsin). */
  function startKB(i: number) {
    kb[i]?.kill();
    const img = imgOf(i);
    if (!img || rm) return;
    const zoomIn = slides[i].dataset.zoom !== 'out';
    const dir = slides[i].dataset.pan === 'right' ? -1 : 1; // kamera sola kayarsa görsel sağa gider
    const vw = root!.clientWidth;
    const w = img.offsetWidth; // dönüşüm öncesi (cover) genişlik
    const s0 = zoomIn ? 1.04 : 1.16;
    const s1 = zoomIn ? 1.16 : 1.04;
    // Kenar görünmesin: taşma payının yalnızca bir kısmını kullan
    const pan = (sc: number) => Math.max(0, (w * sc - vw) / 2) * 0.55;
    kb[i] = gsap.fromTo(
      img,
      { scale: s0, x: -dir * pan(s0) },
      {
        scale: s1,
        x: dir * pan(s1),
        duration: interval / 1000 + (heroConfig.curtainMs / 1000) * 2,
        ease: 'sine.inOut',
        paused: !shouldPlay() || userPaused,
      },
    );
  }

  /* ---------- İsteğe bağlı video ---------- */
  const videoOf = (i: number) => $<HTMLVideoElement>('video', slides[i]);
  const hasVideo = (i: number) => !!slides[i].dataset.video;

  function ensureVideo(i: number) {
    if (rm || !hasVideo(i)) return null;
    const existing = videoOf(i);
    if (existing) return existing;
    const base = `${mediaConfig.videoBase}/${slides[i].dataset.video}-${quality}`;
    const v = document.createElement('video');
    v.className = 'hero__video';
    v.muted = true;
    v.defaultMuted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
    v.setAttribute('aria-hidden', 'true');
    v.preload = i === active ? 'auto' : 'metadata';
    v.innerHTML = `<source src="${base}.mp4" type="video/mp4"><source src="${base}.webm" type="video/webm">`;
    v.addEventListener('playing', () => v.classList.add('is-ready'), { once: true });
    slides[i].appendChild(v);
    return v;
  }

  function unloadVideo(i: number) {
    const v = videoOf(i);
    if (!v) return;
    v.pause();
    v.querySelectorAll('source').forEach((s) => s.remove());
    v.load(); // ağ isteğini bırak
    v.remove();
  }

  function play(i: number) {
    const v = videoOf(i);
    if (v && shouldPlay() && !userPaused) v.play().catch(() => { /* otomatik oynatma engellendi: görsel kalır */ });
  }

  /** Aktif + sıradaki dışındaki videoları boşalt; sıradakini önceden yükle. */
  function syncLoaded() {
    const next = (active + 1) % n;
    slides.forEach((_, i) => {
      if (i !== active && i !== next) unloadVideo(i);
    });
    ensureVideo(active);
    play(active);
    const nv = ensureVideo(next);
    if (nv) { nv.preload = 'auto'; nv.pause(); }
  }

  /* ---------- Metin bölme ---------- */
  function split() {
    texts.forEach((t, i) => {
      $$('[data-split]', t).forEach((el) => {
        const lines = splitLines(el);
        if (i !== active) gsap.set(lines, { yPercent: 110 });
      });
    });
  }

  /* ---------- Zamanlayıcı + ilerleme çizgisi ---------- */
  function setProgress(v: number) {
    dots[active]?.style.setProperty('--progress', String(v));
  }
  function startTimer(from = 0) {
    timer?.kill();
    progress.v = from;
    setProgress(from);
    if (userPaused) return;
    timer = gsap.to(progress, {
      v: 1,
      duration: (interval / 1000) * (1 - from),
      ease: 'none',
      onUpdate: () => setProgress(progress.v),
      onComplete: () => goTo((active + 1) % n),
    });
    if (!shouldPlay()) timer.pause();
  }

  /* ---------- Geçiş ---------- */
  function goTo(i: number) {
    if (i === active || busy) return;
    const prev = active;
    active = i;
    busy = true;
    timer?.kill();
    dots[prev].style.setProperty('--progress', '0');
    dots.forEach((d, k) => (k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));

    ensureVideo(i);
    play(i);
    startKB(i);

    const inSlide = slides[i];
    const outSlide = slides[prev];
    const inText = texts[i];
    const outText = texts[prev];
    const dur = rm ? 0 : heroConfig.curtainMs / 1000;

    // Yazılar kapalıysa (heroConfig.showText = false) metin dizisi boştur
    inText?.removeAttribute('aria-hidden');
    outText?.setAttribute('aria-hidden', 'true');

    const tl = gsap.timeline({
      onComplete: () => {
        outSlide.classList.remove('is-active');
        inSlide.classList.remove('is-entering');
        inSlide.classList.add('is-active');
        gsap.set(inSlide, { clearProps: 'clipPath' });
        outText?.classList.remove('is-active');
        videoOf(prev)?.pause();
        kb[prev]?.kill();
        kb[prev] = null;
        busy = false;
        syncLoaded();
        startTimer(0);
      },
    });

    inSlide.classList.add('is-entering');
    tl.fromTo(inSlide, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: dur, ease: 'expo.inOut' }, 0);

    const outLines = outText ? $$('.line-inner', outText) : [];
    const inLines = inText ? $$('.line-inner', inText) : [];
    if (outLines.length) tl.to(outLines, { yPercent: -110, duration: dur * 0.5, ease: 'expo.in', stagger: 0.03 }, 0);
    tl.add(() => inText?.classList.add('is-active'), dur * 0.45);
    if (inLines.length) tl.fromTo(inLines, { yPercent: 110 }, { yPercent: 0, duration: dur * 1.2, ease: 'expo.out', stagger: 0.07 }, dur * 0.45);
  }

  /* ---------- Olaylar ---------- */
  dots.forEach((d, i) => d.addEventListener('click', () => goTo(i)));

  function updatePlayback() {
    const run = shouldPlay() && !userPaused;
    const v = videoOf(active);
    if (run) v?.play().catch(() => {});
    else v?.pause();
    kb.forEach((t) => (run ? t?.resume() : t?.pause()));
    if (shouldPlay()) timer?.resume();
    else timer?.pause();
  }

  pauseBtn?.addEventListener('click', () => {
    userPaused = !userPaused;
    pauseBtn.setAttribute('aria-pressed', String(userPaused));
    pauseBtn.setAttribute('aria-label', (userPaused ? pauseBtn.dataset.labelPlay : pauseBtn.dataset.labelPause) ?? '');
    if (userPaused) timer?.kill();
    else startTimer(progress.v);
    updatePlayback();
  });
  if (rm && pauseBtn) pauseBtn.hidden = true;

  document.addEventListener('visibilitychange', () => {
    docHidden = document.hidden;
    updatePlayback();
  });
  new IntersectionObserver(([e]) => {
    offscreen = !e.isIntersecting;
    updatePlayback();
  }).observe(root);

  // Satırlar fontlar hazır olunca bölünür; genişlik değişince yeniden (Ken Burns payı da yeniden hesaplanır)
  document.fonts.ready.then(split);
  let w = innerWidth;
  addEventListener('resize', debounce(() => {
    if (innerWidth === w) return;
    w = innerWidth;
    split();
    if (!busy) startKB(active);
  }, 200));

  // Hareket hemen başlar (görsel zaten LCP); varsa videolar sayfa yüklendikten sonra
  startKB(0);
  const boot = () => {
    syncLoaded();
    startTimer(0);
  };
  if (document.readyState === 'complete') boot();
  else addEventListener('load', boot, { once: true });
}
