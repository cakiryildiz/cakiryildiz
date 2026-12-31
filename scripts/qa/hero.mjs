// QA: hero görsel slaytları + Ken Burns hareketi (video yok).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/';
const out = 'shots/qa-hero';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${m}`); };

for (const vp of [
  { tag: 'desktop', width: 1440, height: 900 },
  { tag: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
]) {
  console.log(`\n== ${vp.tag} ==`);
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1, locale: 'tr-TR' });
  const page = await ctx.newPage();
  const errors = [];
  const videoReqs = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => /\.(mp4|webm)/.test(r.url()) && videoReqs.push(r.url()));

  await page.goto(url, { waitUntil: 'load' });
  const state = () => page.evaluate(() => {
    const img = document.querySelector('.hero__slide.is-active .hero__poster img');
    const r = img.getBoundingClientRect();
    return {
      active: [...document.querySelectorAll('.hero__dot')].findIndex((d) => d.getAttribute('aria-current') === 'true'),
      transform: getComputedStyle(img).transform,
      left: r.left, right: r.right, vw: innerWidth,
      src: img.currentSrc.split('/').pop(),
      progress: getComputedStyle(document.querySelector('.hero__dot[aria-current]')).getPropertyValue('--progress'),
    };
  });
  const a = await state();
  await page.waitForTimeout(1500);
  const b = await state();
  console.log('Görsel:', a.src);
  ok(a.transform !== b.transform, `Ken Burns hareket ediyor (${a.transform.slice(0, 40)} → ${b.transform.slice(0, 40)})`);
  ok(b.left <= 0.5 && b.right >= b.vw - 0.5, `Görsel kenarı görünmüyor (sol ${b.left.toFixed(0)}, sağ ${b.right.toFixed(0)} / ${b.vw})`);
  await page.screenshot({ path: `${out}/${vp.tag}-01.png` });

  // Duraklat → hareket durur
  await page.click('[data-hero-pause]');
  const p1 = await state();
  await page.waitForTimeout(800);
  const p2 = await state();
  ok(p1.transform === p2.transform, 'Duraklatınca görsel hareketi durdu');
  ok(p1.progress === p2.progress, 'Duraklatınca ilerleme çizgisi durdu');
  await page.click('[data-hero-pause]');

  // Manuel geçiş
  await page.click('.hero__dot[data-goto="2"]');
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${out}/${vp.tag}-02-curtain.png` });
  await page.waitForTimeout(1600);
  const c = await state();
  ok(c.active === 2 && c.src.startsWith('hero-3'), `Tıklamayla 3. slayta geçildi (${c.src})`);
  ok(c.left <= 0.5 && c.right >= c.vw - 0.5, 'Geçiş sonrası da kenar görünmüyor');
  await page.screenshot({ path: `${out}/${vp.tag}-03-slide3.png` });

  // Otomatik geçiş (7 sn)
  await page.waitForTimeout(7600);
  ok((await state()).active === 0, 'Otomatik geçiş çalışıyor');

  ok(videoReqs.length === 0, `Video isteği yok (${videoReqs.length})`);
  ok(!errors.length, errors.length ? 'Konsol:\n' + errors.join('\n') : 'Konsol: hata/uyarı yok');
  await ctx.close();
}

// Hareket azaltıldığında: hareket yok, duraklat düğmesi gizli
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: 'load' });
const t1 = await page.$eval('.hero__slide.is-active .hero__poster img', (el) => getComputedStyle(el).transform);
await page.waitForTimeout(1000);
const t2 = await page.$eval('.hero__slide.is-active .hero__poster img', (el) => getComputedStyle(el).transform);
console.log('\n== reduced motion ==');
ok(t1 === t2, 'Görsel sabit');
ok(await page.$eval('[data-hero-pause]', (el) => el.hidden), 'Duraklat düğmesi gizli');
await browser.close();
console.log(fails ? `\n${fails} kontrol başarısız` : '\nTüm kontroller geçti');
process.exitCode = fails ? 1 : 0;
