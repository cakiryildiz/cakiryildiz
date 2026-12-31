// Derleme anında (Vite eklentisi, Node) çalışır: content.json → statik HTML.
// Bu dosyada müşteriye özel metin YOKTUR; tüm metinler içerikten gelir.
import type content from '../content/content.tr.json';
import { mediaConfig, heroConfig } from '../config.ts';
import { icons, boatTopDown } from './icons.ts';
import { landSymbol, miniMap, fillRoute } from './map.ts';

export type Content = typeof content;
/** jpg: JPEG yedeğinin genişliği (yoksa yedek WebP olur). */
export type ImageManifest = Record<string, { widths: number[]; ratio: number; jpg?: number }>;
/** Üretilen sayfalar: index.html → home, rotalar/index.html → rotalar, hakkimizda/index.html → hakkimizda. */
export type PageId = 'home' | 'rotalar' | 'hakkimizda' | 'tour' | 'gorseller' | 'iletisim';
export type RouteItem = Content['routesPage']['items'][number];

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (ch) => ESC[ch]);
export const attr = esc;

export function waLink(c: Content, message = c.contactInfo.whatsappMessage) {
  return `https://wa.me/${c.contactInfo.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

/** Ana sayfa bölüm bağlantıları ('#x') alt sayfalarda '<ana sayfa>#x' olur; sayfada aynı bölüm varsa ('local') yerinde kalır. */
export const navHref = (c: Content, href: string, page: PageId, local: string[] = []) =>
  page !== 'home' && href.startsWith('#') && !local.includes(href.slice(1)) ? `${c.paths.home}${href}` : href;
/** Bağlantı bu sayfanın (ya da üst sayfasının) kendisi mi? Tur sayfaları 'Rotalar' altındadır. */
export const pagePath = (c: Content, page: PageId) =>
  ({ home: c.paths.home, rotalar: c.paths.routes, tour: c.paths.routes, hakkimizda: c.paths.about, gorseller: c.paths.gallery, iletisim: c.paths.contact })[page];
const isCurrent = (c: Content, href: string, page: PageId) => page !== 'home' && href === pagePath(c, page);

/** Dil seçimi: bu sayfanın diğer dildeki karşılığı (vite.config.ts → altHref içeriğe eklenir). */
const altHref = (c: Content) => (c.i18n as { altHref?: string }).altHref ?? c.paths.home;
function langSwitch(c: Content, cls: string) {
  const i = c.i18n;
  return `<nav class="${cls}" aria-label="${attr(i.groupLabel)}"><span class="lang__cur" aria-current="true" lang="${attr(c.meta.lang)}">${esc(i.label)}</span><a class="lang__alt" href="${attr(altHref(c))}" hreflang="${attr(i.switchLang)}" lang="${attr(i.switchLang)}" aria-label="${attr(i.switchAria)}">${esc(i.switchLabel)}</a></nav>`;
}

// Logo görselleri (scripts/build-logo.mjs çıktıları): 1x genişlik ve en-boy oranı (PSD kırpımından).
const LOGO = {
  mark: { w: 160, ratio: 1910 / 1270 },
  wordmark: { w: 480, ratio: 2920 / 335 },
  full: { w: 400, ratio: 2966 / 1900 },
} as const;
type LogoPart = keyof typeof LOGO;
type BrandLogo = Partial<Record<LogoPart, string>>;

function logoImg(base: string, part: LogoPart, cls: string, alt = '') {
  const { w, ratio } = LOGO[part];
  return `<img class="${cls}" src="${attr(`${base}-${w}.png`)}" srcset="${attr(`${base}-${w}.png 1x, ${base}-${w * 2}.png 2x`)}" width="${w}" height="${Math.round(w / ratio)}" alt="${attr(alt)}" decoding="async">`;
}

/** İçerikte logo varsa görsel, yoksa marka adı (yazı). */
function brandMark(c: Content, variant: 'header' | 'footer') {
  const lg = (c.brand as { logo?: BrandLogo }).logo;
  if (variant === 'header' && lg?.mark && lg.wordmark) {
    return logoImg(lg.mark, 'mark', 'logo__mark') + logoImg(lg.wordmark, 'wordmark', 'logo__word');
  }
  if (variant === 'footer' && lg?.full) return logoImg(lg.full, 'full', 'logo__full', c.brand.name);
  return esc(c.brand.name);
}

interface PictureOpts {
  sizes: string;
  alt: string;
  cls?: string;
  imgCls?: string;
  eager?: boolean;
  fetchpriority?: 'high' | 'low';
  attrs?: string;
}

export function picture(m: ImageManifest, name: string, o: PictureOpts) {
  const entry = m[name];
  if (!entry) throw new Error(`Görsel manifestte yok: ${name} — "npm run assets:images" çalıştırın.`);
  const base = mediaConfig.imgBase;
  const set = (ext: string) => entry.widths.map((w) => `${base}/${name}-${w}.${ext} ${w}w`).join(', ');
  const fallbackW = entry.widths[Math.min(1, entry.widths.length - 1)];
  const maxW = entry.widths[entry.widths.length - 1];
  const h = Math.round(maxW / entry.ratio);
  return `<picture${o.cls ? ` class="${o.cls}"` : ''}${o.attrs ? ' ' + o.attrs : ''}>
  <source type="image/avif" srcset="${set('avif')}" sizes="${attr(o.sizes)}">
  <source type="image/webp" srcset="${set('webp')}" sizes="${attr(o.sizes)}">
  <img src="${base}/${name}-${entry.jpg ? `${entry.jpg}.jpg` : `${fallbackW}.webp`}" width="${maxW}" height="${h}" alt="${attr(o.alt)}"${o.imgCls ? ` class="${o.imgCls}"` : ''} ${o.eager ? 'loading="eager"' : 'loading="lazy"'} decoding="async"${o.fetchpriority ? ` fetchpriority="${o.fetchpriority}"` : ''}>
</picture>`;
}

/**
 * Hero görseli mobilde ekranı yükseklikten doldurur (Ken Burns için yanlardan taşar).
 * Not (2026-12-12): telefonda 1920'ye sınırlamak denendi; Ken Burns yakınlaşmasında görsel yumuşadı → 3x iPhone 2560 alır.
 */
export const HERO_SIZES = '(max-aspect-ratio: 1/1) 100vh, 100vw';

/** İçerikte olmayabilen (isteğe bağlı) metin alanı. */
const opt = (o: object, k: string) => (o as Record<string, unknown>)[k] as string | undefined;
/** İsteğe bağlı üst başlık: içerikte yoksa çizilmez. */
const optEyebrow = (o: object, extra = '') => (opt(o, 'eyebrow') ? eyebrow(opt(o, 'eyebrow')!, extra) : '');
/** İsteğe bağlı giriş metni. */
const optLead = (o: object, k = 'intro') => (opt(o, k) ? `<p class="lead" data-reveal>${esc(opt(o, k)!)}</p>` : '');

export const eyebrow = (t: string, extra = '') => `<p class="eyebrow${extra}">${esc(t)}</p>`;

/* ---------------- Bölümler ---------------- */

export function header(c: Content, page: PageId = 'home', local: string[] = []) {
  const cur = (href: string) => (isCurrent(c, href, page) ? ' aria-current="page"' : '');
  const links = c.nav.map((n) => `<li><a class="nav__link" href="${attr(navHref(c, n.href, page, local))}"${cur(n.href)}>${esc(n.label)}</a></li>`).join('');
  const mLinks = c.nav
    .map((n, i) => `<li><a class="mmenu__link" href="${attr(navHref(c, n.href, page, local))}"${cur(n.href)}><span class="mmenu__num">${String(i + 1).padStart(2, '0')}</span>${esc(n.label)}</a></li>`)
    .join('');
  return `<a class="skip-link" href="#main">${esc(c.a11y.skipLink)}</a>
<header class="site-header" data-header>
  <div class="site-header__inner">
    <a class="logo" href="${page === 'home' ? '#top' : attr(c.paths.home)}" aria-label="${attr(c.brand.homeLabel)}">${brandMark(c, 'header')}</a>
    <nav class="nav" aria-label="${attr(c.a11y.mainNav)}"><ul class="nav__list">${links}</ul></nav>
    <div class="site-header__actions">
      ${langSwitch(c, 'lang')}
      <button class="icon-btn menu-toggle" type="button" aria-expanded="false" aria-controls="mobile-menu" data-menu-toggle
        data-label-open="${attr(c.a11y.menuOpen)}" data-label-close="${attr(c.a11y.menuClose)}" aria-label="${attr(c.a11y.menuOpen)}">
        <span class="menu-toggle__bars" aria-hidden="true"><span></span><span></span></span>
      </button>
    </div>
  </div>
</header>
<div class="mmenu" id="mobile-menu" data-mobile-menu hidden>
  <nav aria-label="${attr(c.a11y.mainNav)}"><ul class="mmenu__list">${mLinks}</ul></nav>
  <div class="mmenu__foot">
    ${langSwitch(c, 'lang lang--menu')}
    <a class="mmenu__phone" href="${attr(c.contactInfo.phoneHref)}">${icons.phone}<span>${esc(c.contactInfo.phoneDisplay)}</span></a>
    <a class="btn btn--wa" href="${attr(waLink(c))}" target="_blank" rel="noopener">${icons.whatsapp}<span>${esc(c.contact.whatsappCta)}</span><span class="sr-only"> ${esc(c.a11y.newTab)}</span></a>
  </div>
</div>`;
}

function hero(c: Content, m: ImageManifest) {
  const h = c.hero;
  const slides = h.slides
    .map(
      (s, i) => {
        const video = (s as { video?: string }).video;
        return `<div class="hero__slide${i === 0 ? ' is-active' : ''}" data-slide="${i}" data-zoom="${attr(s.zoom)}" data-pan="${attr(s.pan)}"${video ? ` data-video="${attr(video)}"` : ''}>
  ${picture(m, s.image, { sizes: HERO_SIZES, alt: s.alt, cls: 'hero__poster', eager: i === 0, fetchpriority: i === 0 ? 'high' : undefined })}
</div>`;
      },
    )
    .join('');
  const texts = h.slides
    .map((s, i) => {
      const tag = i === 0 ? 'h1' : 'p';
      return `<div class="hero__text${i === 0 ? ' is-active' : ''}" data-text="${i}"${i === 0 ? '' : ' aria-hidden="true"'}>
  <${tag} class="hero__title" data-split>${esc(s.title)}</${tag}>
  <p class="hero__subtitle" data-split>${esc(s.subtitle)}</p>
</div>`;
    })
    .join('');
  const dots = h.slides
    .map(
      (_, i) => `<li><button class="hero__dot" type="button" data-goto="${i}"${i === 0 ? ' aria-current="true"' : ''}><span class="hero__num">${String(i + 1).padStart(2, '0')}</span><span class="sr-only"> ${esc(h.slideButtonLabel)}</span><span class="hero__bar" aria-hidden="true"><span class="hero__bar-fill"></span></span></button></li>`,
    )
    .join('');
  return `<section class="hero" id="top" aria-label="${attr(h.regionLabel)}" data-hero data-interval="${h.intervalMs}">
  <div class="hero__media">${slides}<div class="hero__shade" aria-hidden="true"></div></div>
  <div class="hero__content">
    ${heroConfig.showText ? `<div class="hero__texts">${texts}</div>` : `<h1 class="sr-only">${esc(h.slides[0].title)}</h1>`}
    <div class="hero__ctas">
      <a class="btn btn--primary" href="${attr(h.ctaPrimary.href)}"><span>${esc(h.ctaPrimary.label)}</span>${icons.arrowRight}</a>
      <a class="btn btn--ghost" href="${attr(h.ctaSecondary.href)}"><span>${esc(h.ctaSecondary.label)}</span>${h.ctaSecondary.href.startsWith('#') ? icons.arrowDown : icons.arrowRight}</a>
    </div>
  </div>
  <div class="hero__foot">
    <div class="hero__controls">
      <ol class="hero__dots" aria-label="${attr(h.slideNavLabel)}">${dots}</ol>
      <button class="hero__pause icon-btn" type="button" data-hero-pause aria-pressed="false" aria-label="${attr(h.pauseLabel)}" data-label-pause="${attr(h.pauseLabel)}" data-label-play="${attr(h.playLabel)}">${icons.pause}${icons.play}</button>
    </div>
    <a class="hero__scroll" href="#${attr(c.route.id)}"><span>${esc(h.scrollHint)}</span><span class="hero__scroll-line" aria-hidden="true"></span></a>
  </div>
</section>`;
}

function route(c: Content) {
  const r = c.route;
  // Teknik özellikler ilk kartta (başlığın altında) küçük etiketler hâlinde
  const specs = r.specs?.items.length
    ? `<dl class="stop__specs" aria-label="${attr(r.specs.label)}">${r.specs.items
        .map((x) => `<div class="spec"><dt class="spec__label">${esc(x.label)}</dt><dd class="spec__value">${esc(x.value)}</dd></div>`)
        .join('')}</dl>`
    : '';
  const stops = r.stops
    .map(
      (s, i) => `<li class="stop stop--${i % 2 ? 'left' : 'right'}${i === 0 && specs ? ' stop--specs' : ''}" data-stop="${i}" style="--i:${i}">
  ${opt(s, 'time') ? `<time class="stop__time">${esc(opt(s, 'time')!)}</time>` : ''}
  <h3 class="stop__title">${esc(s.title)}</h3>
  ${opt(s, 'text') ? `<p class="stop__text">${esc(opt(s, 'text')!)}</p>` : ''}
  ${i === 0 ? specs : ''}
</li>`,
    )
    .join('');
  return `<section class="route" id="${attr(r.id)}" aria-label="${attr(r.label)}" data-route style="--stops:${r.stops.length}">
  <div class="route__water" data-water aria-hidden="true">
    <picture class="route__water-static">
      <source type="image/avif" srcset="${mediaConfig.imgBase}/water-1024.avif">
      <source type="image/webp" srcset="${mediaConfig.imgBase}/water-1024.webp">
      <img src="${mediaConfig.imgBase}/water-512.jpg" alt="" width="1024" height="1024" loading="lazy" decoding="async">
    </picture>
  </div>
  <div class="route__track" data-route-track>
    <svg class="route__svg" aria-hidden="true" focusable="false"><path class="route__path route__path--ghost" data-route-ghost/><path class="route__path route__path--trail" data-route-trail/></svg>
    <div class="route__boat" data-route-boat role="img" aria-label="${attr(r.boatLabel)}">${boatTopDown}</div>
    <ol class="route__stops">${stops}</ol>
  </div>
  ${opt(r, 'closing') ? `<p class="route__closing container container--narrow" data-reveal-lines>${esc(opt(r, 'closing')!)}</p>` : ''}
</section>`;
}

function onboard(c: Content, m: ImageManifest) {
  const o = c.onboard;
  const items = o.items
    .map(
      (it, i) => `<li class="ob-item" data-ob-item style="--i:${i}">
  <button class="ob-item__btn" type="button" data-ob-open data-label="${attr(it.label)}" aria-haspopup="dialog" aria-label="${attr(`${o.openLabel}: ${it.label}`)}">
    <figure class="ob-item__fig">
      ${picture(m, it.image, { sizes: '(max-width: 760px) 168px, 200px', alt: it.alt, cls: 'ob-item__media' })}
    </figure>
  </button>
</li>`,
    )
    .join('');
  return `<section class="onboard" id="${attr(o.id)}" aria-labelledby="onboard-title" data-onboard>
  <div class="onboard__stage" data-ob-stage>
    <ul class="onboard__ring" aria-label="${attr(o.listLabel)}">${items}</ul>
  </div>
  <div class="onboard__center">
    ${optEyebrow(o)}
    <h2 class="h2 onboard__title" id="onboard-title" data-reveal-lines>${esc(o.title)}</h2>
    <p class="lead onboard__text" data-reveal>${esc(o.text)}</p>
    <a class="btn btn--dark onboard__cta" href="${attr(o.cta.href)}" data-reveal><span>${esc(o.cta.label)}</span>${icons.arrowRight}</a>
  </div>
  <dialog class="lightbox" data-ob-lightbox aria-label="${attr(o.listLabel)}">
    <figure class="lightbox__fig">
      <div class="lightbox__media" data-lb-media></div>
      <figcaption class="lightbox__cap" data-lb-cap></figcaption>
    </figure>
    <button class="lightbox__close icon-btn" type="button" data-lb-close aria-label="${attr(o.closeLabel)}">${icons.close}</button>
  </dialog>
  <button class="onboard__pause icon-btn" type="button" data-ob-pause aria-pressed="false" aria-label="${attr(o.pauseLabel)}" data-label-pause="${attr(o.pauseLabel)}" data-label-play="${attr(o.playLabel)}">${icons.pause}${icons.play}</button>
</section>`;
}

function tours(c: Content, m: ImageManifest) {
  const t = c.tours;
  const k = t.card;
  const prices = k.prices
    .map((p) => `<div class="tcard__price"><dt class="tcard__plabel">${esc(p.label)}</dt><dd><span class="tour__amount">${esc(p.price)}</span> <span class="tour__unit">${esc(p.unit)}</span></dd></div>`)
    .join('');
  // Bölüm başlığı isteğe bağlı; yoksa bölüm adı kartın başlığından gelir
  const head = opt(t, 'title');
  return `<section class="tours section" id="${attr(t.id)}" aria-labelledby="${head ? 'tours-title' : 'tcard-title'}">
  <div class="container">
    ${head ? `<div class="section-head">
      ${optEyebrow(t)}
      <h2 class="h2" id="tours-title" data-reveal-lines>${esc(head)}</h2>
      ${optLead(t)}
    </div>` : ''}
    <article class="tcard" data-reveal>
      <div class="tcard__media">${picture(m, k.image, { sizes: '(max-width: 900px) 92vw, 46vw', alt: k.alt })}</div>
      <div class="tcard__body">
        <p class="tour__tag">${esc(k.tag)}</p>
        <h3 class="tour__title" id="tcard-title">${esc(k.title)}</h3>
        <p class="tour__from">${esc(k.priceFrom)}</p>
        <dl class="tcard__prices">${prices}</dl>
        <p class="tour__text">${esc(k.text)}</p>
        <div class="tour__links">
          <a class="link-cta" href="${attr(k.secondary.href)}"><span>${esc(k.secondary.label)}</span>${icons.arrowRight}</a>
          <a class="link-cta link-cta--muted" href="${attr(t.ctaHref)}"><span>${esc(t.cta)}</span>${icons.arrowRight}</a>
        </div>
      </div>
    </article>
    ${priceTable(c)}
  </div>
</section>`;
}

export function priceTable(c: Content) {
  const p = c.pricing;
  const rows = p.rows
    .map((r) => {
      const closed = (r as { closed?: boolean }).closed;
      const cells = closed
        ? `<td class="prices__closed" colspan="2">${esc(p.closedLabel)}</td>`
        : `<td>${esc((r as { daily: string }).daily)}</td><td>${esc((r as { weekly: string }).weekly)}</td>`;
      return `<tr${closed ? ' class="is-closed"' : ''}><th scope="row">${esc(r.month)}</th>${cells}</tr>`;
    })
    .join('');
  return `<div class="prices" data-reveal>
  <div class="prices__head">
    <h3 class="prices__title">${esc(p.title)}</h3>
    <ul class="prices__notes">${p.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    <div class="prices__apa">
      <p class="prices__apa-title">${esc(p.apa.title)}</p>
      <p>${esc(p.apa.text)}</p>
    </div>
    <a class="link-cta" href="${attr(p.detailsLink.href)}"><span>${esc(p.detailsLink.label)}</span>${icons.arrowRight}</a>
  </div>
  <table class="prices__table">
    <caption class="sr-only">${esc(p.caption)}</caption>
    <thead><tr><th scope="col">${esc(p.monthLabel)}</th><th scope="col">${esc(p.dailyLabel)}</th><th scope="col">${esc(p.weeklyLabel)}</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</div>`;
}

/** Rota kartı (ana sayfa özeti + rotalar sayfası): mini harita, bölge, ad → tur sayfası. */
export function routeCard(c: Content, r: RouteItem, i: number) {
  const rp = c.routesPage;
  return `<li class="rcard" data-region="${attr(r.region)}" data-reveal style="--i:${i % 4}">
  <a class="rcard__link" href="${attr(c.paths.routes)}${attr(r.id)}/">
    <div class="rcard__media">${miniMap(c, r)}</div>
    <p class="rcard__meta">${esc(rp.regionLabels[r.region as 'tr' | 'gr'])}</p>
    <h3 class="rcard__title">${esc(r.title)}</h3>
    <p class="rcard__sub">${esc(fillRoute(rp.tour.lead, c, r))}</p>
    <span class="rcard__cta">${esc(rp.cardCta)}${icons.arrowRight}</span>
  </a>
</li>`;
}

function routesTeaser(c: Content) {
  const t = c.routesTeaser;
  const cards = t.featured
    .map((id) => c.routesPage.items.find((r) => r.id === id))
    .filter((r): r is RouteItem => !!r)
    .map((r, i) => routeCard(c, r, i))
    .join('');
  return `<section class="rteaser section" id="${attr(t.id)}" aria-labelledby="rteaser-title">
  ${landSymbol()}
  <div class="container">
    <div class="section-head">
      ${optEyebrow(t, ' eyebrow--light')}
      <h2 class="h2" id="rteaser-title" data-reveal-lines>${esc(t.title)}</h2>
      ${optLead(t)}
    </div>
    <ul class="rgrid">${cards}</ul>
    <a class="btn btn--primary rteaser__all" href="${attr(t.cta.href)}" data-reveal><span>${esc(t.cta.label)}</span>${icons.arrowRight}</a>
  </div>
</section>`;
}

/** Görseller: ortada büyük, yanlarda küçük ve açılı (3B his) kaydırılabilir galeri. JS yoksa yatay kaydırma listesi. */
export function gallery(c: Content, m: ImageManifest, withHead = true) {
  const g = c.gallery;
  const n = g.items.length;
  const slides = g.items
    .map(
      (it, i) => `<li class="gallery__slide" data-gallery-slide="${i}" aria-roledescription="slide" aria-label="${attr(g.slideLabel.replace('{n}', String(i + 1)).replace('{total}', String(n)))}">
  ${picture(m, it.image, { sizes: '(max-width: 760px) 80vw, 56vw', alt: it.alt, cls: 'gallery__pic' })}
</li>`,
    )
    .join('');
  return `<section class="gallery section" id="${attr(g.id)}" ${withHead ? 'aria-labelledby="gallery-title"' : `aria-label="${attr(g.label)}"`}>
  ${withHead ? `<div class="container gallery__head">
    ${optEyebrow(g)}
    <h2 class="h2" id="gallery-title" data-reveal-lines>${esc(g.title)}</h2>
  </div>` : ''}
  <div class="gallery__carousel" data-gallery role="region" aria-roledescription="carousel" aria-label="${attr(g.label)}" tabindex="0">
    <ul class="gallery__track" data-gallery-track>${slides}</ul>
    <div class="gallery__controls container">
      <button class="gallery__btn icon-btn" type="button" data-gallery-prev aria-label="${attr(g.prevLabel)}">${icons.arrowRight}</button>
      <p class="gallery__count" aria-live="polite" data-gallery-count>1 / ${n}</p>
      <button class="gallery__btn icon-btn" type="button" data-gallery-next aria-label="${attr(g.nextLabel)}">${icons.arrowRight}</button>
    </div>
  </div>
</section>`;
}

export function contact(c: Content, routeId?: string) {
  const k = c.contact;
  const f = k.form.fields;
  const err = (id: string) => `<p class="field__error" id="${id}-error" data-error-for="${id}" hidden></p>`;
  const req = '<span class="field__req" aria-hidden="true">*</span>';
  const options = f.tour.options.map((o) => `<option value="${attr(o.value)}">${esc(o.label)}</option>`).join('');
  const routeOptions = c.routesPage.items.map((r) => `<option value="${attr(r.id)}"${r.id === routeId ? ' selected' : ''}>${esc(r.title)}</option>`).join('');
  return `<section class="contact section" id="${attr(k.id)}" aria-labelledby="contact-title">
  <div class="container contact__grid">
    <div class="contact__intro">
      ${eyebrow(k.eyebrow, ' eyebrow--light')}
      <h2 class="h2" id="contact-title" data-reveal-lines>${esc(k.title)}</h2>
      <p class="lead" data-reveal>${esc(k.subtitle)}</p>
      <div class="contact__direct">
        <p class="mono-label">${esc(k.phoneLabel)}</p>
        <a class="contact__phone" href="${attr(c.contactInfo.phoneHref)}">${esc(c.contactInfo.phoneDisplay)}</a>
        <a class="btn btn--wa" href="${attr(waLink(c))}" target="_blank" rel="noopener">${icons.whatsapp}<span>${esc(k.whatsappCta)}</span><span class="sr-only"> ${esc(c.a11y.newTab)}</span></a>
      </div>
      <dl class="contact__meta">
        <div><dt class="mono-label">${esc(k.addressLabel)}</dt><dd>${esc(c.contactInfo.address)}</dd></div>
        <div><dt class="mono-label">${esc(k.emailLabel)}</dt><dd><a href="mailto:${attr(c.contactInfo.email)}">${esc(c.contactInfo.email)}</a></dd></div>
        <div><dt class="mono-label">${esc(k.instagramLabel)}</dt><dd><a href="${attr(c.contactInfo.instagramUrl)}" target="_blank" rel="noopener">${esc(c.contactInfo.instagramLabel)}<span class="sr-only"> ${esc(c.a11y.newTab)}</span></a></dd></div>
      </dl>
    </div>
    <div class="contact__formwrap">
      <script type="application/json" id="form-messages">${JSON.stringify(k.form.errors).replace(/</g, '\\u003c')}</script>
      <form class="form" novalidate data-contact-form data-brand="${attr(c.brand.name)}" data-phone-mode="${attr(k.form.phoneMode)}" aria-label="${attr(k.form.label)}">
        <p class="form__note">${esc(k.form.requiredNote)}</p>
        <div class="form__summary" role="alert" data-form-summary hidden></div>
        <div class="form__grid">
          <div class="field">
            <label class="field__label" for="f-name">${esc(f.name.label)} ${req}</label>
            <input class="field__input" id="f-name" name="name" type="text" required autocomplete="${attr(f.name.autocomplete)}" aria-describedby="f-name-error">
            ${err('f-name')}
          </div>
          <div class="field">
            <label class="field__label" for="f-phone">${esc(f.phone.label)} ${req}</label>
            <input class="field__input" id="f-phone" name="phone" type="tel" inputmode="tel" required autocomplete="${attr(f.phone.autocomplete)}" placeholder="${attr(f.phone.placeholder)}" aria-describedby="f-phone-error">
            ${err('f-phone')}
          </div>
          <div class="field">
            <label class="field__label" for="f-email">${esc(f.email.label)}</label>
            <input class="field__input" id="f-email" name="email" type="email" autocomplete="${attr(f.email.autocomplete)}" placeholder="${attr(f.email.placeholder)}" aria-describedby="f-email-error">
            ${err('f-email')}
          </div>
          <div class="field">
            <label class="field__label" for="f-date">${esc(f.date.label)}</label>
            <input class="field__input" id="f-date" name="date" type="date" aria-describedby="f-date-error">
            ${err('f-date')}
          </div>
          <div class="field">
            <label class="field__label" for="f-guests">${esc(f.guests.label)}</label>
            <input class="field__input" id="f-guests" name="guests" type="number" inputmode="numeric" min="1" max="50" placeholder="${attr(f.guests.placeholder)}" aria-describedby="f-guests-error">
            ${err('f-guests')}
          </div>
          <div class="field">
            <label class="field__label" for="f-tour">${esc(f.tour.label)}</label>
            <select class="field__input field__select" id="f-tour" name="tour"><option value="">${esc(f.tour.placeholder)}</option>${options}</select>
          </div>
          <div class="field field--full">
            <label class="field__label" for="f-route">${esc(f.route.label)}</label>
            <select class="field__input field__select" id="f-route" name="route"><option value="">${esc(f.route.placeholder)}</option>${routeOptions}</select>
          </div>
          <div class="field field--full">
            <label class="field__label" for="f-message">${esc(f.message.label)}</label>
            <textarea class="field__input field__textarea" id="f-message" name="message" rows="4" placeholder="${attr(f.message.placeholder)}"></textarea>
          </div>
          <div class="field field--full field--check">
            <input class="check" id="f-kvkk" name="kvkk" type="checkbox" required aria-describedby="f-kvkk-error">
            <label for="f-kvkk">${esc(f.kvkk.label)} ${req} <a href="${attr(f.kvkk.linkHref)}">${esc(f.kvkk.linkLabel)}</a></label>
            ${err('f-kvkk')}
          </div>
        </div>
        <!-- Bot tuzağı (Web3Forms botcheck): görünmez; doldurulursa gönderim reddedilir -->
        <input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">
        <button class="btn btn--primary btn--block" type="submit" data-submit data-label-sending="${attr(k.form.sending)}"><span>${esc(k.form.submit)}</span>${icons.arrowRight}</button>
      </form>
      <div class="form-success" data-form-success tabindex="-1" hidden>
        <p class="form-success__title">${esc(k.form.success.title)}</p>
        <p class="form-success__text">${esc(k.form.success.text)}</p>
        <button class="link-cta" type="button" data-form-reset><span>${esc(k.form.success.again)}</span>${icons.arrowRight}</button>
      </div>
    </div>
  </div>
</section>`;
}

export function fab(c: Content) {
  return `<a class="wa-fab" href="${attr(waLink(c))}" target="_blank" rel="noopener" data-wa-fab aria-label="${attr(`${c.whatsappFab.label} ${c.a11y.newTab}`)}">${icons.whatsapp}</a>`;
}

export function footer(c: Content) {
  const ci = c.contactInfo;
  return `<footer class="site-footer">
  <div class="container site-footer__inner">
    <p class="site-footer__brand"><span class="logo logo--footer">${brandMark(c, 'footer')}</span><span class="site-footer__tagline">${esc(c.brand.tagline)}</span></p>
    <ul class="site-footer__list">
      <li>${esc(ci.region)}</li>
      <li><a href="${attr(ci.phoneHref)}">${esc(ci.phoneDisplay)}</a></li>
      <li><a href="mailto:${attr(ci.email)}">${esc(ci.email)}</a></li>
      <li><a href="${attr(ci.instagramUrl)}" target="_blank" rel="noopener">${esc(ci.instagramLabel)}<span class="sr-only"> ${esc(c.a11y.newTab)}</span></a></li>
      <li><a href="${attr(ci.kvkkUrl)}">${esc(ci.kvkkLabel)}</a></li>
      <li>© <span data-year>${new Date().getFullYear()}</span> ${esc(c.brand.name)}. ${esc(c.footer.rights)}</li>
    </ul>
    <a class="site-footer__top" href="#top">${icons.arrowUp}<span>${esc(c.footer.backToTop)}</span></a>
  </div>
</footer>
${privacyDialog(c)}`;
}

/** KVKK aydınlatma metni: açılır pencere. "#kvkk" bağlantıları (footer, form onayı) bunu açar (src/sections/privacy.ts). */
function privacyDialog(c: Content) {
  const p = c.privacy;
  const email = c.contactInfo.email;
  // Metindeki e-posta adresi bağlantı olur
  const linkify = (t: string) => esc(t).replace(esc(email), `<a href="mailto:${attr(email)}">${esc(email)}</a>`);
  const sections = p.sections.map((x) => `<h3 class="privacy__h">${esc(x.title)}</h3><p>${linkify(x.text)}</p>`).join('');
  return `<dialog class="privacy" id="kvkk" aria-labelledby="privacy-title" data-privacy>
  <div class="privacy__panel">
    <div class="privacy__head">
      <h2 class="privacy__title" id="privacy-title">${esc(p.title)}</h2>
      <button class="privacy__close icon-btn" type="button" data-privacy-close aria-label="${attr(p.closeLabel)}">${icons.close}</button>
    </div>
    <div class="privacy__body">
      <p>${linkify(p.intro)}</p>
      ${sections}
    </div>
  </div>
</dialog>`;
}

/* ---------------- Sayfa ---------------- */

export function renderHead(c: Content, im: ImageManifest, page: PageId = 'home', routeId?: string) {
  const route = page === 'tour' ? c.routesPage.items.find((r) => r.id === routeId) : undefined;
  if (page === 'tour' && !route) throw new Error(`Bilinmeyen rota: ${routeId}`);
  const sub = page === 'rotalar' ? c.routesPage : page === 'hakkimizda' ? c.about : page === 'gorseller' ? c.galleryPage : page === 'iletisim' ? c.contactPage : null;
  const tourMeta = route ? { title: `${route.title} · ${c.brand.name}`, description: fillRoute(c.routesPage.tour.metaDescription, c, route) } : {};
  const m = { ...c.meta, ...(sub ? sub.meta : {}), ...tourMeta };
  const url = c.meta.siteUrl.replace(/\/$/, '');
  const path = route ? `${c.paths.routes}${route.id}/` : pagePath(c, page);
  const first = route ? route.image : sub ? sub.hero.image : c.hero.slides[0].image;
  const firstSet = (im[first]?.widths ?? []).map((w) => `${mediaConfig.imgBase}/${first}-${w}.avif ${w}w`).join(', ');
  return `<title>${esc(m.title)}</title>
<meta name="description" content="${attr(m.description)}">
<meta name="theme-color" content="${attr(m.themeColor)}">
<link rel="canonical" href="${attr(url + path)}">
<link rel="alternate" hreflang="${attr(c.meta.lang)}" href="${attr(url + path)}">
<link rel="alternate" hreflang="${attr(c.i18n.switchLang)}" href="${attr(url + altHref(c))}">
<link rel="alternate" hreflang="x-default" href="${attr(url + (c.meta.lang === 'en' ? path : altHref(c)))}">
<meta property="og:type" content="website">
<meta property="og:locale" content="${attr(m.locale)}">
<meta property="og:site_name" content="${attr(c.brand.name)}">
<meta property="og:title" content="${attr(m.title)}">
<meta property="og:description" content="${attr(m.description)}">
<meta property="og:url" content="${attr(url + path)}">
<meta property="og:image" content="${attr(url + m.ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${attr(m.ogImageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" as="image" type="image/avif" imagesrcset="${firstSet}" imagesizes="${HERO_SIZES}" fetchpriority="high">`;
}

export function renderBody(c: Content, m: ImageManifest) {
  return `${header(c)}
<main id="main" tabindex="-1">
${hero(c, m)}
${route(c)}
${onboard(c, m)}
${tours(c, m)}
${routesTeaser(c)}
${gallery(c, m)}
${contact(c)}
</main>
${footer(c)}
${fab(c)}
<noscript><p class="noscript">${esc(c.noscript)}</p></noscript>`;
}
