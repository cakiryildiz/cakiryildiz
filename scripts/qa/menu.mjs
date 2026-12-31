// Faz 7 QA: mobil tam ekran menü (odak tuzağı, Esc), header geçişi, metinlerin koddan bağımsızlığı.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';

// Menünün ilk bağlantısı içerikten okunur (bölüm sırası değişebilir)
const firstNav = JSON.parse(readFileSync('src/content/content.tr.json', 'utf8')).nav[0].label;

const url = process.argv[2] ?? 'http://localhost:5173/tr/';
const out = 'shots/phase-7';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ok = (c, m) => console.log(`${c ? '✓' : '✗'} ${m}`);

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'tr-TR' });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url, { waitUntil: 'networkidle' });
await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });

ok(!(await page.$eval('[data-header]', (h) => h.classList.contains('is-solid'))), 'Header hero üzerinde şeffaf');
await page.evaluate(() => scrollTo(0, 300));
await page.waitForTimeout(300);
ok(await page.$eval('[data-header]', (h) => h.classList.contains('is-solid')), 'Kaydırınca lacivert zemin');
await page.evaluate(() => scrollTo(0, 0));

await page.click('[data-menu-toggle]');
await page.waitForTimeout(300);
let st = await page.evaluate(() => ({ open: !document.querySelector('[data-mobile-menu]').hidden, exp: document.querySelector('[data-menu-toggle]').getAttribute('aria-expanded'), focus: document.activeElement?.textContent?.trim() }));
ok(st.open && st.exp === 'true', 'Menü açıldı (aria-expanded=true)');
ok((st.focus ?? '').includes(firstNav), `Odak ilk bağlantıda: "${st.focus}"`);
await page.screenshot({ path: `${out}/mobile-menu-open.png` });
for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
const inside = await page.evaluate(() => !!document.activeElement?.closest('[data-mobile-menu], [data-menu-toggle]'));
ok(inside, 'Odak tuzağı: Tab menü dışına çıkmıyor');
await page.keyboard.press('Escape');
st = await page.evaluate(() => ({ open: !document.querySelector('[data-mobile-menu]').hidden, focus: document.activeElement?.hasAttribute('data-menu-toggle') }));
ok(!st.open && st.focus, 'Esc menüyü kapattı, odak menü düğmesine döndü');

await page.click('[data-menu-toggle]');
const firstHref = await page.getAttribute('.mmenu__link', 'href');
await page.click('.mmenu__link');
await page.waitForLoadState('networkidle');
ok(new URL(page.url()).pathname === firstHref, `Menü bağlantısı sayfaya götürdü (${new URL(page.url()).pathname})`);
await page.goto(url, { waitUntil: 'networkidle' });

// Reduced-motion: hero geçişi kapalı, poster gösteriliyor
const rctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'tr-TR' });
const rp = await rctx.newPage();
rp.on('pageerror', (e) => errors.push(e.message));
await rp.goto(url, { waitUntil: 'networkidle' });
await rp.waitForTimeout(1500);
const r = await rp.evaluate(() => ({ videos: document.querySelectorAll('.hero__video').length, pauseHidden: document.querySelector('[data-hero-pause]').hidden, revealHidden: [...document.querySelectorAll('[data-reveal]')].some((e) => getComputedStyle(e).opacity === '0') }));
ok(r.videos === 0 && r.pauseHidden, 'Hareket azaltma: video yok, yalnızca poster; otomatik geçiş kapalı');
ok(!r.revealHidden, 'Hareket azaltma: tüm metinler doğrudan görünür');
await rp.screenshot({ path: `${out}/desktop-reduced-hero.png` });

console.log(errors.length ? 'Konsol:\n' + errors.join('\n') : 'Konsol: hata/uyarı yok ✓');
await browser.close();
