// Görsel hattı: assets/photos/gulet → public/media/img (AVIF + WebP, srcset genişlikleri; tek boy JPEG yedeği).
// Gece görseli gündüz görselinden türetilir → iki görsel piksel olarak hizalıdır.
// Kullanım: npm run assets:images            (hepsi)
//           npm run assets:images -- gal-07 ob-salon og   (yalnızca adı verilenler; manifest yine tam yazılır)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

// sharp'ın ESM girişi "import ... with { type: 'json' }" kullanıyor; Node 18 bunu ayrıştıramadığı için CJS girişi yüklenir.
const sharp = createRequire(import.meta.url)('sharp');

sharp.cache(false);

const G = 'assets/photos/gulet/';
const OUT = 'public/media/img';
mkdirSync(OUT, { recursive: true });

// Kaynaklar: 2560 px uzun kenar (iki direkli gulet). Ham dosyalar asla public/ altına konmaz.
const SRC = {
  hero1: G + 'hero1.jpg',         // demirli gulet, kıçtan 3/4, Türk bayrağı
  hero2: G + 'hero2.jpg',         // kuşbakışı, tender köpüklü yay çiziyor
  hero3: G + 'hero3.jpg',         // gün batımı, tenderle birlikte seyir
  anchored: G + 'img_7996.jpg',   // kuşbakışı demirli, turkuaz su → tekne bölümü (gündüz/gece)
  sailing: G + 'img_7998.jpg',    // yelkenler açık, lacivert deniz
  bow: G + 'img_8001.jpg',        // pruva, ağ ve figür, durgun su
  sunbeds: G + 'img_8006.jpg',    // güverte minderleri, tente
  foredeck: G + 'img_8008.jpg',   // baş güverte, tik ve küpeşte
  deckLounge: G + 'img_8013.jpg', // U koltuklu güverte, kano (16:9)
  sideDeck: G + 'img_8022.jpg',   // yan güverte, ahşap pencere
  saloon: G + 'img_8029.jpg',     // salon: koltuklar + yemek masası (16:9)
  galley: G + 'img_8030.jpg',     // salon servis tezgâhı (16:9)
  dining: G + 'img_8031.jpg',     // yemek masası (16:9)
  master: G + 'img_8035.jpg',     // ana kamara, ortada yatak (16:9)
  cabin: G + 'img_8036.jpg',      // VIP kamara, TV, lumbozlar
  bath: G + 'img_8041.jpg',       // banyo, duşakabin
  guest: G + 'img_8042.jpg',      // misafir kamarası
  nook: G + 'img_8051.jpg',       // kırmızı U oturma köşesi, merdiven
  helm: G + 'img_8053.jpg',       // kaptan köşkü, dümen
  bay: G + 'img_8068.jpg',        // koyda demirli, güvertede misafirler (1500 px)
};
const manifest = {};
const ONLY = process.argv.slice(2);
const wanted = (name) => !ONLY.length || ONLY.includes(name);

// AVIF 4:2:0 (AV1 "Main" profili). sharp'ın varsayılanı 4:4:4 ("High" profili); bazı iPhone'lar bunu çözemeyip
// kırık görsel ("?") gösteriyordu: <picture> türü desteklenen kaynağı seçer, çözülemezse WebP'ye geri dönmez.
const AVIF = { effort: 5, chromaSubsampling: '4:2:0' };

async function variants(name, input, widths, { avifQ = 48, webpQ = 70, jpgQ = 80 } = {}) {
  const meta = await sharp(input).metadata();
  // JPEG yedeği yalnızca bir boyutta (render: <img src>; imgFallback.ts çözülemeyen AVIF/WebP'de buna geçer)
  const jpg = widths[Math.min(1, widths.length - 1)];
  manifest[name] = { widths, ratio: +(meta.width / meta.height).toFixed(4), jpg };
  if (!wanted(name)) return;
  for (const w of widths) {
    const img = sharp(input).resize({ width: w, withoutEnlargement: true });
    await img.clone().avif({ quality: avifQ, ...AVIF }).toFile(`${OUT}/${name}-${w}.avif`);
    await img.clone().webp({ quality: webpQ }).toFile(`${OUT}/${name}-${w}.webp`);
    if (w === jpg) await img.clone().jpeg({ quality: jpgQ, mozjpeg: true }).toFile(`${OUT}/${name}-${w}.jpg`);
  }
  console.log(name, widths.join(','));
}

/**
 * Kaynaktan 4:5 (ya da verilen oranda) kırpım.
 * x, y, w: 640 px genişliğindeki önizlemeye göre piksel (kaynak boyutuna ölçeklenir).
 */
async function crop(src, x, y, w, { ratio = 1.25, outW = 1200 } = {}) {
  const m = await sharp(src).metadata();
  const k = m.width / 640;
  const left = Math.round(x * k), top = Math.round(y * k);
  const width = Math.min(Math.round(w * k), m.width - left);
  const height = Math.min(Math.round(w * ratio * k), m.height - top);
  return sharp(src).extract({ left, top, width, height })
    .resize(outW, Math.round(outW * ratio), { fit: 'cover' }).toBuffer();
}

/* ---------------- Hero (3:2, Ken Burns için tam kare) ---------------- */
for (const [i, key] of ['hero1', 'hero2', 'hero3'].entries()) {
  const buf = await sharp(SRC[key]).resize(2560).toBuffer();
  await variants(`hero-${i + 1}`, buf, [828, 1280, 1920, 2560], { avifQ: 46, webpQ: 68 });
}

/* ---------------- Tekne kuşbakışı (3:2) — Bodrum–Yunan adaları rota görseli ---------------- */
// Kuşbakışı demirli gulet. 800 genişlikli referansta kırpılır: direk tepeleri ve gövde içeride kalır.
const REF = { x: 110, y: 20, w: 660, h: 440 };
const am = await sharp(SRC.anchored).metadata();
const ks = am.width / 800;
const BW = 2560, BH = Math.round(BW * REF.h / REF.w);
const day = await sharp(SRC.anchored)
  .extract({ left: Math.round(REF.x * ks), top: Math.round(REF.y * ks), width: Math.round(REF.w * ks), height: Math.round(REF.h * ks) })
  .resize(BW, BH)
  .modulate({ saturation: 1.06, brightness: 1.02 })
  .toBuffer();
await variants('boat-day', day, [828, 1280, 1920, 2560]);

/* ---------------- Tur kartları (4:5) ---------------- */
await variants('tour-cove', await crop(SRC.bay, 0, 0, 310), [480, 800, 1200]);
await variants('tour-sunset', await crop(SRC.hero3, 240, 0, 340), [480, 800, 1200]);
await variants('tour-special', await crop(SRC.deckLounge, 300, 0, 288), [480, 800, 1200]);

/* ---------------- Teknede: dönen halka kartları (4:5, küçük) ---------------- */
// Ad → [kaynak, x, y, w] (640 genişlikli önizlemeye göre; 3:2'de w ≤ 341, 16:9'da w ≤ 288).
// Etiket/alt metinler content.tr.json → onboard.items
const ORBIT = {
  'ob-yelken': [SRC.sailing, 190, 20, 300],
  'ob-kamara': [SRC.cabin, 40, 40, 300],
  'ob-salon': [SRC.saloon, 300, 20, 270],
  'ob-guverte': [SRC.foredeck, 120, 40, 300],
  'ob-kaptan': [SRC.helm, 220, 40, 300],
  'ob-sezlong': [SRC.sunbeds, 220, 80, 270],
  'ob-ana-kamara': [SRC.master, 190, 20, 270],
  'ob-yemek': [SRC.dining, 260, 20, 270],
  'ob-pruva': [SRC.bow, 160, 40, 300],
  'ob-banyo': [SRC.bath, 300, 40, 300],
  'ob-kano': [SRC.deckLounge, 80, 115, 135],
  'ob-misafir': [SRC.guest, 340, 50, 290],
  'ob-tik': [SRC.sideDeck, 300, 40, 300],
  'ob-servis': [SRC.galley, 180, 20, 270],
  'ob-kose': [SRC.nook, 0, 50, 300],
};
for (const [name, [src, x, y, w]] of Object.entries(ORBIT)) {
  const buf = await crop(src, x, y, w, { outW: 1200 });
  await variants(name, buf, [240, 480, 1200], { avifQ: 52, webpQ: 72 });
}

/* ---------------- Görseller galerisi (3:2, tam kare) ---------------- */
// Alt metinler ve galerideki sıra content.<dil>.json → gallery.items
const GALLERY = ['sailing', 'bay', 'foredeck', 'sunbeds', 'deckLounge', 'bow', 'saloon', 'dining', 'master', 'cabin', 'helm', 'bath'];
for (const [i, key] of GALLERY.entries()) {
  const buf = await sharp(SRC[key]).resize(1600, Math.round(1600 / 1.5), { fit: 'cover', position: 'attention' }).toBuffer();
  await variants(`gal-${String(i + 1).padStart(2, '0')}`, buf, [640, 1024, 1600], { avifQ: 50, webpQ: 72 });
}

// İç mekân (2026-12-28): assets/photos/ic-mekan/img_<no>.jpg → gal-13, gal-14 … (dizideki sıra).
// Galerideki sıra buradan değil, content.<dil>.json → gallery.items sırasından gelir.
const INTERIOR = [8025, 8026, 8027, 8028, 8032, 8033, 8034, 8037, 8038, 8039, 8040, 8043, 8044, 8045, 8046, 8047, 8048, 8049, 8050, 8052, 8062, 8063, 8064];
for (const [i, no] of INTERIOR.entries()) {
  const src = `assets/photos/ic-mekan/img_${no}.jpg`;
  const m = await sharp(src).metadata();
  // Dikey kare (8044, duş): duş başlığı ve raf içeride kalacak yatay şerit
  const input = m.height > m.width
    ? sharp(src).extract({ left: 0, top: Math.round(m.height * 0.16), width: m.width, height: Math.round(m.width / 1.5) })
    : sharp(src);
  const buf = await input.resize(1600, Math.round(1600 / 1.5), { fit: 'cover', position: 'centre' }).toBuffer();
  await variants(`gal-${GALLERY.length + 1 + i}`, buf, [640, 1024, 1600], { avifQ: 50, webpQ: 72 });
}

/* ---------------- Su dokusu (rota arka planı + statik yedek) ---------------- */
// Kuşbakışı hero2'nin yalnızca su olan sağ alt bölgesi; zaten lacivert, hafifçe turkuaza çekilir.
if (wanted('water')) {
  const water = await sharp(SRC.hero2).extract({ left: 1890, top: 1030, width: 660, height: 660 })
    .resize(1024, 1024)
    .recomb([[0.9, 0.05, 0.05], [0.05, 1.0, 0.1], [0.05, 0.1, 1.0]])
    .modulate({ brightness: 1.08 })
    .toBuffer();
  await sharp(water).webp({ quality: 74 }).toFile(`${OUT}/water-1024.webp`);
  await sharp(water).avif({ quality: 50, ...AVIF }).toFile(`${OUT}/water-1024.avif`);
  await sharp(water).resize(512).jpeg({ quality: 78 }).toFile(`${OUT}/water-512.jpg`); // WebGL dokusu
  console.log('water');
}

/* ---------------- Open Graph ---------------- */
if (wanted('og')) {
  await sharp(SRC.hero1).resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 82, mozjpeg: true })
    .toFile('public/og.jpg');
  console.log('og');
}

writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 2));
