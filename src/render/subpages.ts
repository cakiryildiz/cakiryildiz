// Alt sayfalar (rotalar, tur sayfaları, hakkımızda): derleme anında statik HTML. Müşteri metni yok; hepsi içerikten gelir.
import { icons } from './icons.ts';
import { landSymbol, voyage, fillRoute } from './map.ts';
import {
  type Content,
  type ImageManifest,
  type PageId,
  type RouteItem,
  attr,
  contact,
  gallery,
  priceTable,
  esc,
  eyebrow,
  fab,
  footer,
  header,
  picture,
  routeCard,
  waLink,
  HERO_SIZES,
} from './page.ts';

interface PageHero {
  eyebrow: string;
  title: string;
  lead: string;
  image: string;
  alt: string;
}

/** Alt sayfa başlığı: tam genişlik görsel + başlık. id="top" footer'daki "Başa dön" için. */
function pageHero(h: PageHero, m: ImageManifest) {
  return `<section class="phero" id="top" data-hero aria-labelledby="phero-title">
  ${picture(m, h.image, { sizes: HERO_SIZES, alt: h.alt, cls: 'phero__img', eager: true, fetchpriority: 'high' })}
  <div class="phero__shade" aria-hidden="true"></div>
  <div class="container phero__content">
    ${eyebrow(h.eyebrow, ' eyebrow--light')}
    <h1 class="phero__title" id="phero-title">${esc(h.title)}</h1>
    <p class="phero__lead">${esc(h.lead)}</p>
  </div>
</section>`;
}

/** 'local': sayfada bulunan ana sayfa bölümleri (ör. iletişim) — menü onları yerinde bağlar. */
function shell(c: Content, page: PageId, main: string, local: string[] = []) {
  return `${header(c, page, local)}
<main id="main" tabindex="-1">
${main}
</main>
${footer(c)}
${fab(c)}
<noscript><p class="noscript">${esc(c.noscript)}</p></noscript>`;
}

/* ---------------- Rotalar ---------------- */

const noteList = (c: Content, region?: string) =>
  c.routesPage.notes.items
    .filter((n) => !(n as { region?: string }).region || !region || (n as { region?: string }).region === region)
    .map((n) => `<li>${esc(n.text)}</li>`)
    .join('');

function notesBox(c: Content, region?: string) {
  const rp = c.routesPage;
  return `<aside class="note-box" aria-labelledby="route-notes-title">
  <h2 class="note-box__title" id="route-notes-title">${esc(rp.notes.title)}</h2>
  <ul class="note-box__list">${noteList(c, region)}</ul>
</aside>`;
}

export function renderRoutesBody(c: Content, m: ImageManifest) {
  const rp = c.routesPage;
  const filters = rp.filters
    .map((f, i) => `<button class="chip" type="button" data-filter="${attr(f.value)}" aria-pressed="${i === 0}">${esc(f.label)}</button>`)
    .join('');
  const cards = rp.items.map((r, i) => routeCard(c, r, i)).join('');
  return shell(
    c,
    'rotalar',
    `${pageHero(rp.hero, m)}
${landSymbol()}
<section class="routes-page section" data-routes>
  <div class="container">
    <div class="chips" role="group" aria-label="${attr(rp.filterLabel)}">${filters}</div>
    <ul class="rgrid rgrid--light" aria-label="${attr(rp.listLabel)}">${cards}</ul>
    ${notesBox(c)}
  </div>
</section>
${contact(c)}`,
    [c.contact.id],
  );
}

/* ---------------- Tur sayfası ---------------- */

export function renderTourBody(c: Content, m: ImageManifest, id: string) {
  const rp = c.routesPage;
  const r = rp.items.find((x) => x.id === id) as RouteItem | undefined;
  if (!r) throw new Error(`Bilinmeyen rota: ${id}`);
  const t = rp.tour;
  const others = rp.items
    .filter((x) => x.id !== r.id)
    .map((x) => `<li><a class="others__link" href="${attr(c.paths.routes)}${attr(x.id)}/">${esc(x.title)}${icons.arrowRight}</a></li>`)
    .join('');
  return shell(
    c,
    'tour',
    `${pageHero({ eyebrow: rp.regionLabels[r.region as 'tr' | 'gr'], title: r.title, lead: fillRoute(t.lead, c, r), image: r.image, alt: r.alt }, m)}
${landSymbol()}
<section class="tour-main section" aria-labelledby="tour-prices-title">
  <div class="container tour-main__grid">
    <div class="tour-main__map">${voyage(c, r)}</div>
    <div class="tour-main__info">
      ${eyebrow(t.pricesEyebrow)}
      <h2 class="sr-only" id="tour-prices-title">${esc(c.pricing.title)}</h2>
      ${priceTable(c)}
      ${notesBox(c, r.region)}
    </div>
  </div>
</section>
${contact(c, r.id)}
${charterSection(c)}
<nav class="others section" aria-labelledby="others-title">
  <div class="container">
    <h2 class="others__title" id="others-title">${esc(t.otherRoutes)}</h2>
    <ul class="others__list">${others}</ul>
    <a class="link-cta" href="${attr(c.paths.routes)}"><span>${esc(t.backLabel)}</span>${icons.arrowRight}</a>
  </div>
</nav>`,
    [c.contact.id],
  );
}

/* ---------------- Hakkımızda ---------------- */

export function renderAboutBody(c: Content, m: ImageManifest) {
  const a = c.about;
  const ci = c.contactInfo;
  const specs = a.specs.items.map((s) => `<div class="specs__item"><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join('');
  const gallery = a.gallery
    .map((g, i) => `<li class="agallery__item" data-reveal style="--i:${i}">${picture(m, g.image, { sizes: '(max-width: 760px) 46vw, 22vw', alt: g.alt })}</li>`)
    .join('');
  const groups = a.features.groups
    .map((g) => `<div class="fgroup" data-reveal><h3 class="fgroup__title">${esc(g.title)}</h3><ul class="dot-list">${g.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`)
    .join('');
  const tech = a.features.tech.map((t) => `<div><dt>${esc(t.label)}</dt><dd>${esc(t.value)}</dd></div>`).join('');

  return shell(
    c,
    'hakkimizda',
    `${pageHero(a.hero, m)}
<section class="about-story section" aria-labelledby="story-title">
  <div class="container about-story__grid">
    <div>
      ${eyebrow(a.story.eyebrow)}
      <h2 class="h2" id="story-title" data-reveal-lines>${esc(a.story.title)}</h2>
    </div>
    <div class="about-story__body">${a.story.body.map((p) => `<p data-reveal>${esc(p)}</p>`).join('')}</div>
  </div>
  <div class="container">
    <dl class="specs" aria-label="${attr(a.specs.label)}">${specs}</dl>
    <ul class="agallery">${gallery}</ul>
    ${brochure(c)}
  </div>
</section>
<section class="features section" aria-labelledby="features-title">
  <div class="container">
    ${eyebrow(a.features.eyebrow)}
    <h2 class="h2" id="features-title" data-reveal-lines>${esc(a.features.title)}</h2>
    <div class="features__grid">
      ${groups}
      <div class="fgroup fgroup--tech" data-reveal>
        <h3 class="fgroup__title">${esc(a.features.techTitle)}</h3>
        <dl class="tech">${tech}</dl>
      </div>
    </div>
  </div>
</section>
${charterSection(c)}
<section class="about-cta section" aria-labelledby="about-cta-title">
  <div class="container container--narrow about-cta__inner">
    <h2 class="h2" id="about-cta-title" data-reveal-lines>${esc(a.cta.title)}</h2>
    <p class="lead" data-reveal>${esc(a.cta.text)}</p>
    <div class="about-cta__actions" data-reveal>
      <a class="btn btn--wa" href="${attr(waLink(c))}" target="_blank" rel="noopener">${icons.whatsapp}<span>${esc(c.contact.whatsappCta)}</span><span class="sr-only"> ${esc(c.a11y.newTab)}</span></a>
      <a class="btn btn--dark" href="${attr(ci.phoneHref)}">${icons.phone}<span>${esc(ci.phoneDisplay)}</span></a>
      <a class="link-cta" href="${attr(a.cta.formCta.href)}"><span>${esc(a.cta.formCta.label)}</span>${icons.arrowRight}</a>
    </div>
    <p class="about-cta__mail"><a href="mailto:${attr(ci.email)}">${esc(ci.email)}</a> · <a href="${attr(ci.instagramUrl)}" target="_blank" rel="noopener">${esc(ci.instagramLabel)}<span class="sr-only"> ${esc(c.a11y.newTab)}</span></a></p>
  </div>
</section>`,
  );
}

/** Tekne broşürü (PDF) indirme kutusu: her dilde iki dosya, sayfanın dili önde. */
function brochure(c: Content) {
  const b = c.about.brochure;
  const links = b.items
    .map(
      (x, i) => `<a class="btn ${i === 0 ? 'btn--dark' : 'btn--outline'} brochure__btn" href="${attr(x.href)}" download="${attr(x.file)}" hreflang="${attr(x.lang)}" type="application/pdf">${icons.download}<span class="brochure__label">${esc(x.label)}<span class="brochure__meta">${esc(x.meta)}</span></span></a>`,
    )
    .join('');
  return `<div class="brochure" id="brochure" data-reveal>
  <div class="brochure__text">
    <h2 class="brochure__title">${esc(b.title)}</h2>
  </div>
  <div class="brochure__actions">${links}</div>
</div>`;
}

/** Kiralama bilgileri (fiyata dahil / değil, süreler, iptal) — PDF kaynaklı, hakkımızda ve tur sayfalarında. */
function charterSection(c: Content) {
  const ch = c.about.charter;
  const list = (items: string[], cls: string) => `<ul class="dot-list ${cls}">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const cancel = ch.cancel.map((x) => `<li><strong>${esc(x.when)}</strong> ${esc(x.text)}</li>`).join('');
  return `<section class="charter section" id="${attr(ch.id)}" aria-labelledby="charter-title">
  <div class="container">
    ${eyebrow(ch.eyebrow, ' eyebrow--light')}
    <h2 class="h2" id="charter-title" data-reveal-lines>${esc(ch.title)}</h2>
    <div class="charter__grid">
      <div class="charter__block" data-reveal>
        <h3 class="charter__title">${esc(ch.includedTitle)}</h3>
        ${list(ch.included, 'dot-list--yes')}
        <p class="charter__note">${esc(ch.insuranceNote)}</p>
      </div>
      <div class="charter__block" data-reveal>
        <h3 class="charter__title">${esc(ch.excludedTitle)}</h3>
        ${list(ch.excluded, 'dot-list--no')}
      </div>
      <div class="charter__block" data-reveal>
        <h3 class="charter__title">${esc(ch.durationTitle)}</h3>
        <p>${esc(ch.duration)}</p>
        <a class="link-cta" href="${attr(ch.pricesLink.href)}"><span>${esc(ch.pricesLink.label)}</span>${icons.arrowRight}</a>
      </div>
      <div class="charter__block" data-reveal>
        <h3 class="charter__title">${esc(ch.cancelTitle)}</h3>
        <p>${esc(ch.cancelIntro)}</p>
        <ul class="dot-list">${cancel}</ul>
      </div>
    </div>
  </div>
</section>`;
}

/* ---------------- Görseller ve İletişim sayfaları ---------------- */

export function renderGalleryBody(c: Content, m: ImageManifest) {
  return shell(c, 'gorseller', `${pageHero(c.galleryPage.hero, m)}
${gallery(c, m, false)}`);
}

export function renderContactBody(c: Content, m: ImageManifest) {
  return shell(c, 'iletisim', `${pageHero(c.contactPage.hero, m)}
${contact(c)}`, [c.contact.id]);
}
