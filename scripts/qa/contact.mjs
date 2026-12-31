import { readFileSync } from 'node:fs';
// Faz 6 QA: form doğrulama, gönderim, WhatsApp bağlantıları.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/tr/';
const out = 'shots/phase-6';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ok = (c, m) => console.log(`${c ? '✓' : '✗'} ${m}`);
// Beklenen bağlantı içerikten okunur (numara/mesaj değişince test güncel kalır)
const { contactInfo: CI } = JSON.parse(readFileSync(new URL('../../src/content/content.tr.json', import.meta.url), 'utf8'));
const WA = `https://wa.me/${CI.whatsappNumber}?text=` + encodeURIComponent(CI.whatsappMessage);

for (const vp of [
  { tag: 'desktop', width: 1440, height: 900 },
  { tag: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
]) {
  console.log(`\n== ${vp.tag} ==`);
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1, locale: 'tr-TR' });
  // Form servisi (Web3Forms) taklit edilir: QA hiçbir zaman gerçek e-posta göndermez
  const sent = [];
  await ctx.route('https://api.web3forms.com/**', (r) => {
    sent.push(r.request().postDataJSON());
    r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true}' });
  });
  const page = await ctx.newPage();
  const errors = [];
  const logs = [];
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) errors.push(m.text());
    if (m.type() === 'log' && m.text().includes('İletişim formu')) logs.push(m);
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });

  // WhatsApp bağlantıları
  const wa = await page.$$eval('a[href^="https://wa.me"]', (as) => as.map((a) => a.getAttribute('href')));
  ok(wa.length >= 3 && wa.every((h) => h === WA), `WhatsApp bağlantıları (${wa.length}) doğru ve URL-encoded`);
  const fabTop = await page.$eval('[data-wa-fab]', (e) => getComputedStyle(e).visibility);
  await page.evaluate(() => window.scrollTo(0, innerHeight * 1.5));
  await page.waitForTimeout(700);
  const fabLater = await page.$eval('[data-wa-fab]', (e) => getComputedStyle(e).visibility);
  ok(fabTop === 'hidden' && fabLater === 'visible', `Sabit WhatsApp butonu hero sonrası belirdi (${fabTop} → ${fabLater})`);

  // Fiyat kartındaki "Müsaitlik sorun" forma götürür
  await page.click('.tcard .link-cta--muted');
  await page.waitForTimeout(600);
  const fy = await page.$eval('#iletisim', (e) => Math.round(e.getBoundingClientRect().top));
  ok(Math.abs(fy) < 120, `Fiyat kartı bağlantısı forma götürdü (${fy}px)`);
  await page.selectOption('#f-tour', '');

  // Boş gönderim
  await page.evaluate(() => document.getElementById('iletisim').scrollIntoView({ block: 'start' }));
  await page.click('[data-submit]');
  await page.waitForTimeout(200);
  let st = await page.evaluate(() => ({
    invalid: [...document.querySelectorAll('[aria-invalid="true"]')].map((e) => e.name),
    summary: !document.querySelector('[data-form-summary]').hidden,
    focus: document.activeElement?.name,
  }));
  ok(JSON.stringify(st.invalid) === JSON.stringify(['name', 'phone', 'kvkk']), `Zorunlu alan hataları: ${st.invalid.join(', ')}`);
  ok(st.summary && st.focus === 'name', 'Özet uyarısı + odak ilk hatalı alanda');
  await page.$eval('#f-name', (e) => e.closest('.contact__formwrap').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: `${out}/${vp.tag}-01-errors.png` });

  // Telefon biçimleri
  const cases = [['0532 123 45 67', true], ['+90 532 123 45 67', true], ['5321234567', true], ['(0212) 555 12 34', true], ['0850 222 11 00', true], ['905321234567', true], ['123', false], ['0132 123 45 67', false], ['0532 123 45', false], ['+1 202 555 0101', false]];
  for (const [v, expect] of cases) {
    await page.fill('#f-phone', v);
    await page.$eval('#f-phone', (e) => e.dispatchEvent(new Event('input')));
    const valid = (await page.$eval('#f-phone', (e) => e.getAttribute('aria-invalid'))) !== 'true';
    ok(valid === expect, `Telefon "${v}" → ${valid ? 'geçerli' : 'geçersiz'}`);
  }
  await page.fill('#f-email', 'yanlis@');
  await page.$eval('#f-email', (e) => e.dispatchEvent(new Event('input')));
  ok((await page.$eval('#f-email', (e) => e.getAttribute('aria-invalid'))) === 'true', 'Geçersiz e-posta yakalandı');

  // Geçerli gönderim
  await page.fill('#f-name', 'Ayşe Çağlayan');
  await page.fill('#f-phone', '0532 123 45 67');
  await page.$eval('#f-phone', (e) => e.dispatchEvent(new Event('blur')));
  await page.fill('#f-email', 'ayse@ornek.com.tr');
  const d = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  await page.fill('#f-date', d);
  await page.fill('#f-guests', '6');
  await page.selectOption('#f-tour', 'gunluk');
  await page.selectOption('#f-route', 'bodrum-gokova');
  await page.fill('#f-message', 'Yıl dönümümüz için gün batımında sürpriz bir akşam yemeği hayal ediyoruz. Şık ama sade olsun.');
  await page.check('#f-kvkk');
  ok((await page.$eval('#f-phone', (e) => e.value)) === '0532 123 45 67', 'Telefon blur ile biçimlendi');
  await page.$eval('#f-message', (e) => e.closest('.contact__formwrap').scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: `${out}/${vp.tag}-02-filled.png` });
  await page.click('[data-submit]');
  await page.waitForSelector('[data-form-success]:not([hidden])', { timeout: 4000 });
  const payload = sent[0] ?? (logs[0] ? await logs[0].args()[1].jsonValue() : null);
  const okPayload = sent[0]
    ? payload.Telefon === '+905321234567' && payload['Misafir sayısı'] === 6 && !!payload.Tur && /Gökova/.test(payload.Rota) && payload.botcheck === false && !!payload.access_key
    : !!payload && payload.phone === '+905321234567' && payload.guests === 6 && payload.tour === 'gunluk' && payload.route === 'bodrum-gokova' && payload.kvkk === true;
  ok(okPayload, `Gönderilen veri: ${JSON.stringify(payload)}`);
  st = await page.evaluate(() => ({ focus: document.activeElement?.hasAttribute('data-form-success'), text: document.querySelector('[data-form-success]').innerText.replace(/\s+/g, ' ') }));
  ok(st.focus && st.text.includes('Mesajınız yola çıktı'), `Başarı mesajı odakta: "${st.text.slice(0, 70)}"`);
  await page.$eval('[data-form-success]', (e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: `${out}/${vp.tag}-03-success.png` });

  console.log(errors.length ? 'Konsol:\n' + errors.join('\n') : 'Konsol: hata/uyarı yok ✓');
  await ctx.close();
}
await browser.close();
