# Lacivert: tek sayfalık yat turu sitesi (şablon)

Vite + vanilla TypeScript, GSAP (ScrollTrigger, MotionPathPlugin), su efekti için OGL. Fontlar @fontsource ile yerelden yüklenir.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # dist/
npm run preview    # http://localhost:4173
```

## Başka bir müşteriye uyarlama

| Değişecek | Dosya |
|---|---|
| Tüm metinler, menü, bölüm çapaları, iletişim bilgileri, nokta (hotspot) konumları, tur kartları | `src/content/content.en.json` (varsayılan) ve `src/content/content.tr.json` — yapıları aynı |
| Renkler, fontlar, tip ölçeği, boşluklar, hareket süreleri | `src/styles/tokens.css` |
| Form gönderim adresi, su efekti ızgara/DPR ayarları, medya yolları | `src/config.ts` |
| Görseller ve videolar | `assets/` + `npm run assets:images` / `assets:videos` (bkz. `ASSETS.md`) |

Kodda müşteri metni yoktur. HTML, derleme anında `src/render/page.ts` şablonlarıyla JSON'dan üretilir; böylece ilk ekran (LCP) ve SEO için içerik statik HTML'de hazır gelir.

### Form gönderimi (Formspree / Resend)
`src/config.ts → formConfig.endpoint` değeri `null` iken form doğrulanır, veri `console.log` ile yazılır ve başarı mesajı gösterilir. Örnekler:
```ts
export const formConfig = { endpoint: 'https://formspree.io/f/XXXX', mode: 'json' };
// Resend: e-postayı kendi sunucu fonksiyonunuz gönderir → { endpoint: '/api/contact', mode: 'json' }
```
Gönderilen veri: `name, phone (E.164), email?, date?, guests?, tour?, message?, kvkk, source, submittedAt`.

### Müşteriyle doğrulanacaklar
- Telefon ve WhatsApp numarası (`contactInfo`), Instagram adresi, KVKK aydınlatma metni bağlantısı
- Tur kartlarındaki kişi sayısı ve süre (`tours.items[].details`; şu an sitede gösterilmiyor)
- `meta.siteUrl` (canonical, hreflang, OG; sitemap.xml ve robots.txt derlemede bundan üretilir). Derlemede `SITE_URL=https://... npm run build` ile ezilebilir; Vercel'de derleniyorsa `VERCEL_PROJECT_PRODUCTION_URL` kendiliğinden kullanılır.

## QA betikleri
Dev ya da preview sunucusu açıkken çalıştırın (URL argümanı isteğe bağlıdır):
```bash
npm run shoot -- <klasör> [url] --sections=deneyim,tekne,rota,turlar,iletisim   # 1440x900 + 390x844 görüntü + konsol kontrolü
node scripts/qa/hero.mjs     [url]   # video değiştirici
node scripts/qa/boat.mjs     [url]   # gündüz/gece + noktalar
node scripts/qa/route.mjs    [url]   # rota + MotionPath (+ reduced motion)
node scripts/qa/water.mjs    [url]   # OGL su (+ WebGL yok, reduced motion)
node scripts/qa/contact.mjs  [url]   # form + WhatsApp
node scripts/qa/menu.mjs     [url]   # mobil menü + reduced motion
```
