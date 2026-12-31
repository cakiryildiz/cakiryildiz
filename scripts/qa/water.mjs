// Faz 5 QA: OGL su efekti.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const out = 'shots/phase-5';
mkdirSync(out, { recursive: true });
const ok = (c, m) => console.log(`${c ? '✓' : '✗'} ${m}`);
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function toRoute(page, f = 0.3) {
  await page.evaluate((ff) => {
    const t = document.querySelector('[data-route-track]');
    window.scrollTo(0, t.getBoundingClientRect().top + scrollY + t.offsetHeight * ff - innerHeight / 2);
  }, f);
}

const scenarios = [
  { name: 'desktop', args: GL, vp: { width: 1440, height: 900 } },
  { name: 'mobile', args: GL, vp: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } },
  { name: 'desktop-nowebgl', args: ['--disable-webgl', '--disable-3d-apis'], vp: { width: 1440, height: 900 } },
  { name: 'mobile-reduced', args: GL, vp: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, reduced: true },
];

for (const sc of scenarios) {
  console.log(`\n== ${sc.name} ==`);
  const browser = await chromium.launch({ args: sc.args });
  const { width, height, ...rest } = sc.vp;
  const ctx = await browser.newContext({ viewport: { width, height }, ...rest, locale: 'tr-TR', reducedMotion: sc.reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GL Driver Message|GPU stall/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await page.evaluate(() => document.fonts.ready);
  await toRoute(page, 0.3);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__water?.running, null, { timeout: 5000 }).catch(() => {});

  const st = await page.evaluate(() => {
    const c = document.querySelector('.route__canvas');
    return {
      live: document.querySelector('[data-water]').classList.contains('is-live'),
      canvas: c ? { w: c.width, h: c.height, cssW: c.clientWidth, cssH: c.clientHeight } : null,
      water: window.__water ?? null,
      staticVisible: getComputedStyle(document.querySelector('.route__water-static')).display !== 'none',
    };
  });

  if (sc.name.startsWith('desktop-no') || sc.reduced) {
    ok(!st.live && st.staticVisible && !st.canvas, 'WebGL yok / hareket azaltıldı → statik su görseli');
    await page.screenshot({ path: `${out}/${sc.name}-static.png` });
  } else {
    ok(st.live && !!st.canvas, 'WebGL canvas aktif');
    const dpr = st.canvas.w / st.canvas.cssW;
    const cap = sc.name === 'mobile' ? 1.5 : 2;
    ok(dpr <= cap + 0.01, `DPR üst sınırı ${cap} (gerçek ${dpr.toFixed(2)}, cihaz ${rest.deviceScaleFactor ?? 1})`);
    ok(st.water.sim === (sc.name === 'mobile' ? 128 : 256), `Simülasyon ızgarası ${st.water.sim}x${st.water.sim}`);
    ok(st.water.running, 'Bölüm ekrandayken render çalışıyor');

    // İmleç / parmak halkaları
    if (sc.name === 'desktop') {
      await page.mouse.move(200, 300);
      for (let i = 0; i <= 30; i++) { await page.mouse.move(200 + i * 22, 300 + Math.sin(i / 4) * 120); await page.waitForTimeout(16); }
    } else {
      await page.evaluate(async () => {
        const fire = (type, x, y) => {
          const t = new Touch({ identifier: 1, target: document.body, clientX: x, clientY: y });
          window.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t] }));
        };
        for (let i = 0; i <= 25; i++) { fire('touchmove', 40 + i * 12, 300 + i * 8); await new Promise((r) => setTimeout(r, 16)); }
        fire('touchend', 0, 0);
      });
    }
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}/${sc.name}-01-ripples.png` });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/${sc.name}-02-ripples-later.png` });

    // Ekran dışında render durmalı
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(600);
    const f1 = await page.evaluate(() => window.__water.frames);
    await page.waitForTimeout(800);
    const f2 = await page.evaluate(() => window.__water.frames);
    ok(f1 === f2 && !(await page.evaluate(() => window.__water.running)), `Ekran dışında render durdu (kare ${f1} → ${f2})`);
    await toRoute(page, 0.6);
    await page.waitForTimeout(800);
    const f3 = await page.evaluate(() => window.__water.frames);
    ok(f3 > f2, `Geri dönünce render devam etti (kare ${f3})`);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${sc.name}-03-wake.png` });
  }
  console.log(errors.length ? 'Konsol:\n' + errors.join('\n') : 'Konsol: hata/uyarı yok ✓');
  await browser.close();
}
