// Rota haritaları (derleme anında SVG). Veri: scripts/build-map.mjs → src/content/map.generated.json
import map from '../content/map.generated.json' with { type: 'json' };
import { boatTopDown } from './icons.ts';
import type { Content, RouteItem } from './page.ts';

// page.ts ile döngüsel bağımlılık olmasın diye kaçış burada da tanımlı
const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (ch) => ESC[ch]);
const attr = esc;

type Place = { x: number; y: number; r?: number };
const places = map.places as Record<string, Place>;
const routes = map.routes as unknown as Record<string, { d: string; viewBox: [number, number, number, number] }>;

const fill = (tpl: string, c: Content, r: RouteItem) =>
  tpl
    .replace('{rota}', r.title)
    .replace('{from}', c.routesPage.places[r.from as keyof Content['routesPage']['places']].name)
    .replace('{to}', c.routesPage.places[r.to as keyof Content['routesPage']['places']].name);
export const fillRoute = fill;

/** Kara yolu bir kez tanımlanır, haritalar <use> ile kullanır (sayfa boyutu için). */
export function landSymbol() {
  return `<svg class="sr-only" aria-hidden="true" focusable="false"><defs><path id="map-land" d="${map.land}" fill-rule="evenodd"/></defs></svg>`;
}

function regionCircle(p: Place, cls: string) {
  return p.r ? `<circle class="${cls}" cx="${p.x}" cy="${p.y}" r="${p.r}"/>` : '';
}

type VB = [number, number, number, number];

/** Konum → harita kutusunda yüzde (HTML etiketleri için). */
function pct(vb: VB, x: number, y: number) {
  return { left: ((x - vb[0]) / vb[2]) * 100, top: ((y - vb[1]) / vb[3]) * 100 };
}

/**
 * Yer etiketi (HTML, harita üstünde). Limanda noktanın üstünde, bölgede çemberin üst kenarında.
 * Kenara yakınsa kutunun içine çekilir; üst kenara yakınsa noktanın altına yazılır.
 */
function placeLabel(vb: VB, p: Place, name: string, cls: string, kind?: string, forceBelow = false) {
  const pos = pct(vb, p.x, p.r ? p.y - p.r : p.y);
  const below = forceBelow || pos.top < 18;
  const anchorTop = below && p.r ? pct(vb, p.x, p.y + p.r).top : pos.top;
  const left = Math.min(Math.max(pos.left, 14), 86);
  const top = Math.min(Math.max(anchorTop, 2), 98);
  return `<span class="${cls}${below ? ' is-below' : ''}${p.r ? ' is-region' : ''}" style="left:${left.toFixed(2)}%;top:${top.toFixed(2)}%">${kind ? `<span class="${cls.split(' ')[0]}-kind">${esc(kind)}</span>` : ''}${esc(name)}</span>`;
}

/** Bölge etiketi (çember üstü) diğer etiketle çakışıyorsa çemberin altına alınır. */
function clashes(vb: VB, region: Place, other: Place) {
  if (!region.r) return false;
  const a = pct(vb, region.x, region.y - region.r), b = pct(vb, other.x, other.y);
  return Math.abs(a.left - b.left) < 24 && Math.abs(a.top - b.top) < 16;
}

const placeName = (c: Content, id: string) => (c.routesPage.places as Record<string, { name: string }>)[id].name;

/** Kart görseli: rotanın küçük, statik haritası + kalkış/varış adları. */
export function miniMap(c: Content, r: RouteItem) {
  const rt = routes[r.id];
  const vb = rt.viewBox;
  const a = places[r.from], b = places[r.to];
  const dot = (p: Place, cls: string) => (p.r ? '' : `<circle class="${cls}" cx="${p.x}" cy="${p.y}" r="${(vb[2] * 0.014).toFixed(1)}"/>`);
  return `<div class="minimap" role="img" aria-label="${attr(fill(c.routesPage.tour.mapLabel, c, r))}">
  <svg class="minimap__svg" viewBox="${vb.join(' ')}" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
    <rect class="minimap__sea" x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}"/>
    <use href="#map-land" class="minimap__land"/>
    ${regionCircle(a, 'minimap__region')}${regionCircle(b, 'minimap__region')}
    <path class="minimap__route" d="${rt.d}" vector-effect="non-scaling-stroke"/>
    ${dot(a, 'minimap__dot minimap__dot--from')}${dot(b, 'minimap__dot minimap__dot--to')}
  </svg>
  ${placeLabel(vb, a, placeName(c, r.from), 'mlabel mlabel--from', c.routesPage.tour.fromLabel, clashes(vb, a, b))}${placeLabel(vb, b, placeName(c, r.to), 'mlabel mlabel--to', undefined, clashes(vb, b, a))}
</div>`;
}

/** Tur sayfası: kaydırdıkça teknenin kalkıştan varışa ilerlediği küçük harita (fiyatların yanında). */
export function voyage(c: Content, r: RouteItem) {
  const t = c.routesPage.tour;
  const rt = routes[r.id];
  const vb = rt.viewBox;
  const a = places[r.from], b = places[r.to];
  const dot = (p: Place, kind: string) => {
    if (p.r) return '';
    const pos = pct(vb, p.x, p.y);
    return `<span class="voyage__dot voyage__dot--${kind}" style="left:${pos.left.toFixed(2)}%;top:${pos.top.toFixed(2)}%" aria-hidden="true"></span>`;
  };
  return `<figure class="voyage" data-voyage>
  <div class="voyage__map" style="aspect-ratio:${vb[2]} / ${vb[3]}" role="img" aria-label="${attr(fill(t.mapLabel, c, r))}">
    <svg class="voyage__svg" viewBox="${vb.join(' ')}" aria-hidden="true" focusable="false">
      <use href="#map-land" class="voyage__land"/>
      ${regionCircle(a, 'voyage__region')}${regionCircle(b, 'voyage__region')}
      <path class="voyage__ghost" d="${rt.d}" vector-effect="non-scaling-stroke"/>
      <path class="voyage__trail" d="${rt.d}" pathLength="1" vector-effect="non-scaling-stroke" data-voyage-path/>
    </svg>
    ${dot(a, 'from')}${dot(b, 'to')}
    ${placeLabel(vb, a, placeName(c, r.from), 'vlabel vlabel--from', t.fromLabel, clashes(vb, a, b))}${placeLabel(vb, b, placeName(c, r.to), 'vlabel vlabel--to', t.toLabel, clashes(vb, b, a))}
    <div class="voyage__boat" data-voyage-boat data-vb="${vb.join(' ')}" aria-label="${attr(t.boatLabel)}" role="img">${boatTopDown.replace('class="route-boat"', 'class="voyage__boat-svg"')}</div>
  </div>
  <figcaption class="voyage__note">${esc(t.mapNote)}</figcaption>
</figure>`;
}
