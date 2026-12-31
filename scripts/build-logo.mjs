// Logo hattı: assets/brand/*.psd → public/media/brand (palet PNG; WebP'den küçük çıkıyor) ve favicon/apple-touch-icon.
// PSD katmanları: "Arka Plan (Lacivert)" (atlanır), "Dalga (Mavi)", "Logo ve Yazi (Altin)".
// Arka plan atlanır; logo şeffaf zemin üzerinde üretilir.
// Kullanım: npm run assets:logo
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { readPsd, initializeCanvas } from 'ag-psd';

const sharp = createRequire(import.meta.url)('sharp');
sharp.cache(false);

const SRC = 'assets/brand/cakiryildiz_logo.psd';
const OUT = 'public/media/brand';
mkdirSync(OUT, { recursive: true });

// ag-psd yalnızca ImageData'ya ihtiyaç duyar; node-canvas gerekmesin diye basit bir taklit verilir.
initializeCanvas(
  () => { throw new Error('canvas gerekmiyor'); },
  (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
);

const psd = readPsd(readFileSync(SRC), { useImageData: true, skipThumbnail: true });
const layers = psd.children.filter((l) => !/arka plan/i.test(l.name) && l.imageData);

// Arka plansız birleşik görüntü (katmanlar tam tuval boyutunda)
const raw = (l) => sharp(Buffer.from(l.imageData.data.buffer), {
  raw: { width: l.imageData.width, height: l.imageData.height, channels: 4 },
}).png().toBuffer();
const [base, ...rest] = await Promise.all(layers.map(raw));
const merged = await sharp(base).composite(rest.map((input) => ({ input }))).png().toBuffer();

// Kırpımlar (PSD piksel koordinatları, 3126x2012 tuval)
const CROPS = {
  mark: { left: 540, top: 50, width: 1910, height: 1270 },        // C + yelken + yıldız + dalga
  wordmark: { left: 140, top: 1420, width: 2920, height: 335 },   // "ÇAKIRYILDIZ"
  full: { left: 80, top: 50, width: 2966, height: 1900 },         // tüm logo
};
// Çıktı genişlikleri (1x / 2x / 3x ekranlar için)
const WIDTHS = { mark: [160, 320], wordmark: [480, 960], full: [400, 800] };

for (const [name, box] of Object.entries(CROPS)) {
  const crop = await sharp(merged).extract(box).png().toBuffer();
  for (const w of WIDTHS[name]) {
    await sharp(crop).resize({ width: w }).png({ compressionLevel: 9, palette: true, quality: 95 }).toFile(`${OUT}/logo-${name}-${w}.png`);
  }
  console.log(`logo-${name}: ${WIDTHS[name].join(', ')} px`);
}

// Favicon ve apple-touch-icon: lacivert zemin üzerinde amblem
const mark = await sharp(merged).extract(CROPS.mark).png().toBuffer();
async function icon(size, file, radius) {
  const pad = Math.round(size * 0.08);
  const inner = await sharp(mark).resize({ width: size - pad * 2, height: size - pad * 2, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="#0B1F33"/></svg>`);
  await sharp(bg).composite([{ input: inner, gravity: 'center' }]).png({ compressionLevel: 9 }).toFile(file);
}
await icon(64, 'public/favicon.png', 14);
await icon(180, 'public/apple-touch-icon.png', 0); // iOS köşeleri kendisi yuvarlar
console.log('favicon.png, apple-touch-icon.png');
