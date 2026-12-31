import { defineConfig, type Plugin } from 'vite';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const LANGS = ['en', 'tr'] as const;   // ilk dil varsayılandır (kök: /)
type Lang = (typeof LANGS)[number];
const CONTENT_OF = (lang: Lang) => resolve(import.meta.dirname, `src/content/content.${lang}.json`);
const MANIFEST = resolve(import.meta.dirname, 'public/media/img/manifest.json');
const readContent = (lang: Lang) => JSON.parse(readFileSync(CONTENT_OF(lang), 'utf8'));

/**
 * Sitenin mutlak adresi (canonical, hreflang, og:url/og:image, sitemap, robots).
 * Öncelik: SITE_URL ortam değişkeni → Vercel'de derleniyorsa VERCEL_PROJECT_PRODUCTION_URL (alan adı bağlanınca
 * kendiliğinden o olur) → içerikteki meta.siteUrl. Örnek: SITE_URL=https://ornek.vercel.app npm run build
 */
function siteUrl(): string {
  const env = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const raw = env ? (/^https?:\/\//.test(env) ? env : `https://${env}`) : readContent(LANGS[0]).meta.siteUrl;
  return String(raw).replace(/\/$/, '');
}

/** Sayfa türleri: home, rotalar (liste), hakkimizda, tour (rota sayfası). Yollar içerikten gelir (content.paths). */
type PageKey = { lang: Lang; kind: 'home' | 'rotalar' | 'hakkimizda' | 'gorseller' | 'iletisim' | 'tour'; routeId?: string };
type Paths = { home: string; routes: string; about: string; gallery: string; contact: string };
function urlOf(c: { paths: Paths }, k: PageKey) {
  if (k.kind === 'tour') return `${c.paths.routes}${k.routeId}/`;
  return { home: c.paths.home, rotalar: c.paths.routes, hakkimizda: c.paths.about, gorseller: c.paths.gallery, iletisim: c.paths.contact }[k.kind];
}

/**
 * Her dil × her sayfa için klasör/index.html üretilir (kök index.html hariç; o şablondur ve İngilizce ana sayfadır).
 * Üretilen dosyalar git'e eklenmez. Ana sayfa src/main.ts, diğerleri src/sub.ts ile yüklenir.
 */
function writePages() {
  const tpl = readFileSync(resolve(import.meta.dirname, 'index.html'), 'utf8');
  const pages = new Map<string, PageKey>();   // dosya → sayfa
  for (const lang of LANGS) {
    const c = readContent(lang);
    const keys: PageKey[] = [{ lang, kind: 'home' }, { lang, kind: 'rotalar' }, { lang, kind: 'hakkimizda' }, { lang, kind: 'gorseller' }, { lang, kind: 'iletisim' },
      ...c.routesPage.items.map((r: { id: string }) => ({ lang, kind: 'tour' as const, routeId: r.id }))];
    for (const k of keys) {
      const file = urlOf(c, k).replace(/^\//, '') + 'index.html';
      pages.set(file, k);
      if (file === 'index.html') continue;
      const html = k.kind === 'home' ? tpl : tpl.replace('/src/main.ts', '/src/sub.ts');
      const abs = resolve(import.meta.dirname, file);
      mkdirSync(dirname(abs), { recursive: true });
      if (!existsSync(abs) || readFileSync(abs, 'utf8') !== html) writeFileSync(abs, html);
    }
  }
  return pages;
}
const PAGES = writePages();
const inputName = (f: string) => f.replace(/\/?index\.html$/, '').replace(/\//g, '_') || 'home';

/** content.<dil>.json → *.html (derleme anında statik HTML; LCP ve SEO için). */
function contentHtml(): Plugin {
  return {
    name: 'content-html',
    async transformIndexHtml(html, ctx) {
      // Her istekte taze içerik: dev modunda JSON değişikliği yenilemede görünür.
      const load = (p: string) => (ctx.server ? ctx.server.ssrLoadModule(p) : import(/* @vite-ignore */ pathToFileURL(resolve(import.meta.dirname, '.' + p)).href));
      const page = await load('/src/render/page.ts');
      const sub = await load('/src/render/subpages.ts');
      const key = PAGES.get(ctx.path.replace(/^\//, '')) ?? { lang: LANGS[0], kind: 'home' };
      const content = readContent(key.lang);
      content.meta.siteUrl = siteUrl();
      // Dil seçici: aynı sayfanın diğer dildeki adresi
      const other = LANGS.find((l) => l !== key.lang)!;
      content.i18n.altHref = urlOf(readContent(other), { ...key, lang: other });
      const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
      const body =
        key.kind === 'tour' ? sub.renderTourBody(content, manifest, key.routeId)
        : key.kind === 'rotalar' ? sub.renderRoutesBody(content, manifest)
        : key.kind === 'hakkimizda' ? sub.renderAboutBody(content, manifest)
        : key.kind === 'gorseller' ? sub.renderGalleryBody(content, manifest)
        : key.kind === 'iletisim' ? sub.renderContactBody(content, manifest)
        : page.renderBody(content, manifest);
      return html
        .replace('<html>', `<html lang="${content.meta.lang}">`)
        .replace('<!--head-->', page.renderHead(content, manifest, key.kind, key.routeId))
        .replace('<!--body-->', body);
    },
    handleHotUpdate({ file, server }) {
      if (file.endsWith('.json') || file.includes('/src/render/')) server.ws.send({ type: 'full-reload' });
    },
  };
}

/** sitemap.xml + robots.txt derlemede üretilir: sayfa listesi PAGES'ten, adres siteUrl()'den (elle güncellenmez). */
function seoFiles(): Plugin {
  return {
    name: 'seo-files',
    apply: 'build',
    generateBundle() {
      const url = siteUrl();
      const locs = [...PAGES.keys()].map((f) => `${url}/${f.replace(/index\.html$/, '')}`);
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${locs.map((l) => `  <url><loc>${l}</loc></url>`).join('\n')}
</urlset>
`;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${url}/sitemap.xml\n` });
    },
  };
}

/**
 * Hero başlığı (LCP adayı) için kritik font dosyalarını önceden yükle.
 * Türkçe karakterler (ş, ı, ğ, İ) latin-ext alt kümesinde olduğundan ikisi de gerekir.
 */
function preloadCriticalFonts(patterns: RegExp[]): Plugin {
  return {
    name: 'preload-critical-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const files = Object.keys(ctx.bundle ?? {}).filter((f) => patterns.some((p) => p.test(f)));
        const tags = files.map((f) => `<link rel="preload" href="/${f}" as="font" type="font/woff2" crossorigin>`).join('');
        return html.replace('</title>', `</title>${tags}`);
      },
    },
  };
}

export default defineConfig({
  plugins: [contentHtml(), seoFiles(), preloadCriticalFonts([/plus-jakarta-sans-latin-wght-normal.*\.woff2$/, /plus-jakarta-sans-latin-ext-wght-normal.*\.woff2$/])],
  build: {
    target: 'es2020',
    cssCodeSplit: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: Object.fromEntries([...PAGES.keys()].map((f) => [inputName(f), resolve(import.meta.dirname, f)])),
      output: {
        manualChunks: (id: string) => (id.includes('node_modules/gsap') ? 'gsap' : undefined),
      },
    },
  },
  server: { port: 5173 },
});
