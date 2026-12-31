# Varlıklar (görsel ve video)

Kaynak dosyalar `assets/` altında durur. Web'e hazır çıktılar `public/media/` altına **betiklerle üretilir**; elle düzenlenmez.

```bash
npm run assets:videos   # ffmpeg-static → hero videoları + posterler + tur kartı karesi
npm run assets:images   # sharp → AVIF + WebP srcset, gece görseli, su dokusu, OG görseli
```

> **Lisans:** Mevcut kaynaklar Pexels'ten alındı (Pexels Lisansı, ticari kullanım serbest, atıf gerekmez). Yayından önce müşterinin kendi çekimleriyle değiştirilmesi önerilir; gün batımı, Göcek koyları ve tekne içi görüntüler henüz yok.

## Şu anki kaynak → çıktı eşleşmesi

Ham dosyalar `assets/photos/gulet/` altında (müşteri çekimleri, iki direkli ahşap gulet, 2026-11-23; 2560 px uzun kenar). **Video şu an kullanılmıyor**; hero fotoğrafları Ken Burns hareketiyle oynatılır.

| Kaynak (`assets/photos/gulet/`) | Kullanım | Not |
|---|---|---|
| `hero1.jpg`, `hero2.jpg`, `hero3.jpg` | Hero 01 / 02 / 03 → `hero-{1,2,3}-{828,1280,1920,2560}` | 3:2 tam kare. `hero1` aynı zamanda OG görseli |
| `img_7996.jpg` (kuşbakışı, demirli) | Tekne: Gündüz | 800 px referansta x 110–770, y 20–460 kırpımı |
| (aynı dosyadan türetildi) | Tekne: Gece | Renk matrisi + ay pırıltısı, güverte/küpeşte, direk fenerleri ve sualtı ışıkları. **Aynı piksel ızgarası.** |
| `img_8068.jpg` (1500 px) | Tur: Koy Günü | |
| `hero3.jpg` | Tur: Gün Batımı | |
| `img_8013.jpg` | Tur: Özel Günler, halka: Kano | |
| `img_7998.jpg` (yelkenler açık) | Kapanış bandı (`band-*`), halka: Yelkenle seyir | |
| `img_8001`, `img_8006`, `img_8008`, `img_8022`, `img_8029`–`img_8053` | "Teknede" halkası → `ob-*-{240,480}` (15 kart, 4:5) | Kırpımlar `build-images.mjs → ORBIT` (640 px önizleme koordinatları) |
| `hero2.jpg` (sağ alt, yalnızca su) | Rota su dokusu (`water-*`) | Hafif turkuaz kaydırma |
| (çizim) `src/render/icons.ts → boatTopDown` | Rota üzerindeki kuşbakışı tekne | Inline SVG |

## Gereken dosyalar ve bütçeler

| Dosya | Çözünürlük | Süre | Biçim | Azami boyut |
|---|---|---|---|---|
| `media/video/hero-{1,2,3}-1080.{mp4,webm}` | 1920×1080 | 5–8 sn, kesintisiz döngü, ses yok, 25 fps | H.264 High (faststart) + VP9 | **≤ 4 MB** (ilk video). Şu an: 3,46 / 2,73 / 2,35 MB |
| `media/video/hero-{1,2,3}-720.{mp4,webm}` | 1280×720 | aynı | aynı | ≤ 2 MB. Şu an: 1,68 / 1,33 / 1,10 MB |
| `media/video/hero-{n}-poster-{828,1920}.{avif,webp}` + `.jpg` | 828 ve 1920 genişlik | | AVIF q50 / WebP q72 | ≤ 140 KB (1920) |
| `media/img/boat-{day,night}-{828,1280,1920,2560}` | 3:2 (2560×1714) | | AVIF + WebP | ≤ 400 KB (2560) |
| `media/img/sunset-{828…2560}` | ~2,13:1 (3200×1500 kırpım) | | AVIF + WebP | ≤ 350 KB |
| `media/img/tour-*-{480,800,1200}` | 4:5 (1200×1500) | | AVIF + WebP | ≤ 180 KB (1200) |
| `media/img/water-1024.{avif,webp}`, `water-512.jpg` | 1024² (statik yedek), 512² (WebGL dokusu, 2'nin kuvveti) | | | ≤ 150 KB |
| `public/og.jpg` | 1200×630 | | JPEG (mozjpeg) | ≤ 200 KB |
| Kuşbakışı tekne (isteğe bağlı fotoğraf) | 512×190, şeffaf | | WebP (alfa) | ≤ 40 KB |

Ekranın altında kalan tüm görseller `loading="lazy"` ile yüklenir. Videolar sayfa `load` olayından sonra devreye girer; yalnızca aktif ve sıradaki video indirilir.

## Üretim promptları

Higgsfield MCP bu oturumda bağlı değildi, bu yüzden aşağıdaki promptlar yalnızca listelendi. Üretilen dosyaları `assets/` altına koyup betikleri yeniden çalıştırın; gerekirse `scripts/*.mjs` içindeki kaynak yollarını güncelleyin.

- **Hero 1:** "Cinematic slow aerial drone glide over a white 30m motor yacht anchored in a turquoise cove near Göcek, Turkey, pine-covered hills, soft morning light, calm water, seamless loop, 8 seconds"
- **Hero 2:** "Slow-motion close shot of a hand trailing through crystal-clear turquoise water from a yacht deck, sun glints, shallow depth of field, 8 seconds"
- **Hero 3:** "Golden hour at sea, yacht silhouette against orange and violet sky, gentle swell, slow dolly, 8 seconds"
- **Gündüz:** "Wide shot of a white motor yacht anchored in a quiet turquoise Aegean cove, pine trees, midday sun, sun deck and swim platform clearly visible, photorealistic, 3:2"
- **Gece (gündüz görselinden düzenleme):** "Same image, identical composition and camera angle; turn it into blue-hour night: warm deck lights on, turquoise underwater lights, stars, moon reflection. Do not move or change any objects."
- **Tekne kuşbakışı:** "Top-down orthographic view of a white motor yacht, bow pointing up, isolated on plain flat background, sharp detail". Ardından `rembg` ile arka planı kaldırıp şeffaf WebP kaydedin. Rota bileşeni burnun **+x** yönüne bakmasını bekler; 90° döndürün ya da `route.ts` içinde `autoRotate: 90` kullanın.
- **Su dokusu:** "Seamless tileable top-down sea water texture, turquoise shallows to deep blue, subtle caustics, no objects"

## Gündüz/gece görseli değiştirildiğinde

`content.tr.json → boat.hotspots[].x / y` değerleri görselin genişlik ve yüksekliğine göre **yüzde** cinsindendir. Yeni görselde güneş güvertesi, yüzme platformu, sofra ve kabin konumlarına göre güncelleyin.

## Logo
- Kaynak: `assets/brand/cakiryildiz_logo.psd` (3126x2012; katmanlar: lacivert arka plan, mavi dalga, altın logo ve yazı).
- `npm run assets:logo` → `public/media/brand/logo-mark|wordmark|full-*.png` (1x/2x), `public/favicon.png`, `public/apple-touch-icon.png`.
- Logo değişirse kırpım kutuları `scripts/build-logo.mjs → CROPS` içinde, en-boy oranları `src/render/page.ts → LOGO` içinde güncellenmeli.
