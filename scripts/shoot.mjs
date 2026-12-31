// Faz ekran görüntüleri + konsol hata kontrolü.
// Kullanım: node scripts/shoot.mjs <klasör> [url] [--sections=tekne,rota] [--reduced]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith('--') && !a.startsWith('http')) ?? 'adhoc';
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5173/';
const sections = (args.find((a) => a.startsWith('--sections='))?.split('=')[1] ?? '').split(',').filter(Boolean);
const reduced = args.includes('--reduced');
const out = `shots/${name}`;
mkdirSync(out, { recursive: true });

const VIEWPORTS = [
  { tag: 'desktop', width: 1440, height: 900, isMobile: false, deviceScaleFactor: 1 },
  { tag: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
];

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
let totalErrors = 0;

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor, reducedMotion: reduced ? 'reduce' : 'no-preference', locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GL Driver Message|GPU stall/.test(m.text())) errors.push(`[${m.type()}] ${m.text()}`); }); // SwiftShader ekran görüntüsü uyarıları hariç
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => { if (!r.url().includes('.mp4') && !r.url().includes('.webm')) errors.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`); });

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${vp.tag}-01-top.png` });

  // Tüm sayfayı yavaşça kaydır (reveal/lazy tetiklensin)
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += Math.round(vp.height * 0.6)) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await page.waitForTimeout(160);
  }
  await page.waitForTimeout(800);

  for (const [i, id] of sections.entries()) {
    await page.evaluate((sel) => document.getElementById(sel)?.scrollIntoView({ behavior: 'instant', block: 'start' }), id);
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${out}/${vp.tag}-${String(i + 2).padStart(2, '0')}-${id}.png` });
  }

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${vp.tag}-99-full.png`, fullPage: true });

  // Türkçe glyph kontrolü: latin-ext font dosyaları gerçekten yüklendi mi?
  const fontInfo = await page.evaluate(async () => {
    const sample = 'ŞĞİıçöü şğİ';
    const fams = ['Plus Jakarta Sans Variable'];
    const res = {};
    for (const f of fams) {
      await document.fonts.load(`16px "${f}"`, sample);
      res[f] = [...document.fonts].filter((ff) => ff.family.replace(/"/g, '') === f && ff.status === 'loaded').map((ff) => ff.unicodeRange.slice(0, 18));
    }
    return { res, check: fams.map((f) => [f, document.fonts.check(`16px "${f}"`, sample)]) };
  });
  const metrics = await page.evaluate(() => ({ screens: +(document.documentElement.scrollHeight / innerHeight).toFixed(1) }));

  console.log(`\n== ${vp.tag} ${vp.width}x${vp.height} ==`);
  console.log('Sayfa uzunluğu (ekran):', metrics.screens);
  console.log('Font kontrolü:', JSON.stringify(fontInfo.check));
  for (const [f, r] of Object.entries(fontInfo.res)) console.log(`  ${f}: yüklü alt kümeler →`, r.join(' | '));
  console.log(errors.length ? errors.join('\n') : 'Konsol: hata/uyarı yok ✓');
  totalErrors += errors.length;
  await ctx.close();
}
await browser.close();
console.log(`\nKaydedildi: ${out}/`);
process.exitCode = totalErrors ? 1 : 0;
