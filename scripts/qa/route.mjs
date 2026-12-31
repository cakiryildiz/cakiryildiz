// Faz 4 QA: rota + MotionPath. --reduced ile hareket azaltma modunu da dener.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:5173/';
const out = 'shots/phase-4';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ok = (c, m) => console.log(`${c ? '✓' : '✗'} ${m}`);

for (const reduced of [false, true]) {
  for (const vp of [
    { tag: 'desktop', width: 1440, height: 900 },
    { tag: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  ]) {
    const tag = `${vp.tag}${reduced ? '-reduced' : ''}`;
    console.log(`\n== ${tag} ==`);
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1, locale: 'tr-TR', reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);

    const fractions = reduced ? [0.15] : [0.08, 0.35, 0.62, 0.95];
    for (const f of fractions) {
      // track içinde f oranındaki nokta ekranın ortasına gelsin
      await page.evaluate((ff) => {
        const t = document.querySelector('[data-route-track]');
        const top = t.getBoundingClientRect().top + scrollY;
        window.scrollTo(0, top + t.offsetHeight * ff - innerHeight / 2);
      }, f);
      await page.waitForTimeout(1800); // scrub: 1 yerleşsin
      const s = await page.evaluate(() => {
        const b = document.querySelector('[data-route-boat]').getBoundingClientRect();
        const trail = document.querySelector('[data-route-trail]');
        return {
          boatCenterY: Math.round(b.top + b.height / 2),
          vh: innerHeight,
          rotCss: getComputedStyle(document.querySelector('[data-route-boat]')).transform,
          dash: Math.round(parseFloat(getComputedStyle(trail).strokeDashoffset)),
          len: Math.round(trail.getTotalLength()),
          visibleStops: [...document.querySelectorAll('.stop')].filter((x) => getComputedStyle(x).opacity > 0.5).length,
          totalStops: document.querySelectorAll('.stop').length,
        };
      });
      const m = s.rotCss.match(/matrix\(([^,]+), ([^,]+)/);
      const angle = m ? Math.round((Math.atan2(+m[2], +m[1]) * 180) / Math.PI) : 0;
      console.log(`  f=${f}: tekne y=${s.boatCenterY}/${s.vh}, açı=${angle}°, iz=${s.len - s.dash}/${s.len}px, görünen durak=${s.visibleStops}`);
      if (!reduced) ok(Math.abs(s.boatCenterY - s.vh / 2) < s.vh * 0.12, 'Tekne ekranın dikey ortasına yakın');
      if (!reduced) ok(angle > 20 && angle < 160, `Burun aşağı/gidiş yönünde (${angle}°)`);
      if (reduced) {
        ok(s.dash === s.len, 'İz çizilmedi (statik)');
        ok(s.visibleStops === s.totalStops, `Tüm duraklar doğrudan görünür (${s.visibleStops}/${s.totalStops})`);
      }
      await page.screenshot({ path: `${out}/${tag}-f${String(Math.round(f * 100)).padStart(2, '0')}.png` });
    }
    if (reduced) {
      const b = await page.evaluate(() => {
        const t = document.querySelector('[data-route-track]').getBoundingClientRect();
        const b = document.querySelector('[data-route-boat]').getBoundingClientRect();
        return Math.round(b.top + b.height / 2 - t.top);
      });
      ok(b < 40, `Tekne rotanın başında sabit (track'e göre y=${b}px)`);
    }
    console.log(errors.length ? 'Konsol:\n' + errors.join('\n') : 'Konsol: hata/uyarı yok ✓');
    await ctx.close();
  }
}
await browser.close();
