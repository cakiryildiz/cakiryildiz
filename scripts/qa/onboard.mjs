// QA: "Teknede" dönen halka.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/tr/';
const out = 'shots/qa-onboard';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${m}`); };

const snap = (page) => page.evaluate(() => [...document.querySelectorAll('[data-ob-item]')].map((el) => el.style.transform));
const toSection = (page) => page.evaluate(() => document.getElementById('teknede').scrollIntoView({ behavior: 'instant', block: 'start' }));

for (const vp of [
  { tag: 'desktop', width: 1440, height: 900 },
  { tag: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
]) {
  console.log(`\n== ${vp.tag} ==`);
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1, locale: 'tr-TR' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'load' });

  // Ekran dışındayken dönmüyor
  const off1 = await snap(page);
  await page.waitForTimeout(600);
  ok(JSON.stringify(off1) === JSON.stringify(await snap(page)), 'Ekran dışındayken halka duruyor');

  await toSection(page);
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => ({
    n: document.querySelectorAll('[data-ob-item]').length,
    alts: [...document.querySelectorAll('[data-ob-item] img')].every((i) => i.alt.length > 3),
    label: document.querySelector('.onboard__ring').getAttribute('aria-label'),
  }));
  ok(info.n >= 12, `${info.n} kart, liste etiketi: "${info.label}"`);
  ok(info.alts, 'Tüm kart görsellerinde alt metin var');
  const a = await snap(page);
  await page.waitForTimeout(1000);
  const b = await snap(page);
  ok(JSON.stringify(a) !== JSON.stringify(b), 'Ekrandayken halka dönüyor');
  await page.screenshot({ path: `${out}/${vp.tag}-01.png` });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/${vp.tag}-02-3sn-sonra.png` });

  // Metin okunabilir: başlık ve buton ekranda
  const box = await page.evaluate(() => {
    const r = document.querySelector('.onboard__cta').getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, h: innerHeight };
  });
  ok(box.bottom < box.h, 'Buton ilk ekranda görünüyor');

  // Duraklat
  await page.click('[data-ob-pause]');
  const p1 = await snap(page);
  await page.waitForTimeout(800);
  ok(JSON.stringify(p1) === JSON.stringify(await snap(page)), 'Duraklatınca halka durdu');
  ok((await page.getAttribute('[data-ob-pause]', 'aria-pressed')) === 'true', 'aria-pressed="true"');
  await page.click('[data-ob-pause]');
  await page.waitForTimeout(500);
  ok(JSON.stringify(p1) !== JSON.stringify(await snap(page)), 'Tekrar başlatınca dönüyor');

  ok(!errors.length, errors.length ? 'Konsol:\n' + errors.join('\n') : 'Konsol: hata/uyarı yok');
  await ctx.close();
}

// Hareket azaltıldığında: sabit halka, duraklat gizli, kartlar görünür
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: 'load' });
await toSection(page);
await page.waitForTimeout(800);
const r1 = await snap(page);
await page.waitForTimeout(800);
console.log('\n== reduced motion ==');
ok(JSON.stringify(r1) === JSON.stringify(await snap(page)), 'Halka sabit');
ok(await page.$eval('[data-ob-pause]', (el) => el.hidden), 'Duraklat düğmesi gizli');
ok(await page.$$eval('[data-ob-item]', (els) => els.every((e) => +e.style.opacity > 0.2)), 'Tüm kartlar görünür');
await page.screenshot({ path: `${out}/reduced.png` });
await browser.close();
console.log(fails ? `\n${fails} kontrol başarısız` : '\nTüm kontroller geçti');
process.exitCode = fails ? 1 : 0;
