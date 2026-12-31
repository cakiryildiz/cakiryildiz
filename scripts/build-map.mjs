// Rota haritası: kıyı verisi → SVG yolları + denizden geçen rota çizgileri.
// Kara verisi: Natural Earth 1:10m Land (kamu malı, https://www.naturalearthdata.com).
//
// Kullanım:
//   npm run assets:map                         → assets/geo/land-sw-tr.json'dan rotaları üretir
//   npm run assets:map -- <ne_10m_land.geojson> → önce kaynağı bölgeye kırpıp assets/geo'ya yazar
//
// Rota çizgisi elle çizilmez: harita ~1 km'lik ızgaraya bölünür, kalkıştan varışa yalnızca
// deniz hücrelerinden geçen en kısa yol (A*) bulunur, sonra yumuşatılır. Ara durak gösterilmez.
// Çıktı: src/content/map.generated.json (page render'ı okur; elle düzenlenmez).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const CONTENT = 'src/content/content.tr.json';
const LAND = 'assets/geo/land-sw-tr.json';
const OUT = 'src/content/map.generated.json';

// Harita sınırları (derece). Antalya'dan Onikiadalar'a.
const BBOX = { lonMin: 26.2, lonMax: 31.3, latMin: 35.7, latMax: 37.6 };
const LAT0 = (BBOX.latMin + BBOX.latMax) / 2;
const K = 1000; // 1° enlem = 1000 birim
const KX = K * Math.cos((LAT0 * Math.PI) / 180);
const proj = ([lon, lat]) => [(lon - BBOX.lonMin) * KX, (BBOX.latMax - lat) * K];
const WIDTH = (BBOX.lonMax - BBOX.lonMin) * KX;
const HEIGHT = (BBOX.latMax - BBOX.latMin) * K;

/* ---------- Geometri yardımcıları ---------- */

/** Sutherland–Hodgman: halkayı dikdörtgene kırp. */
function clipRing(ring, b) {
  const edges = [
    [(p) => p[0] >= b.lonMin, (p, q) => isect(p, q, 0, b.lonMin)],
    [(p) => p[0] <= b.lonMax, (p, q) => isect(p, q, 0, b.lonMax)],
    [(p) => p[1] >= b.latMin, (p, q) => isect(p, q, 1, b.latMin)],
    [(p) => p[1] <= b.latMax, (p, q) => isect(p, q, 1, b.latMax)],
  ];
  let out = ring;
  for (const [inside, cut] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) return out;
  }
  return out;
}
function isect(p, q, axis, v) {
  const t = (v - p[axis]) / (q[axis] - p[axis]);
  return axis === 0 ? [v, p[1] + t * (q[1] - p[1])] : [p[0] + t * (q[0] - p[0]), v];
}

/** Douglas–Peucker (yinelemeli). */
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let max = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      // kapalı halkada uçlar aynı nokta olabilir: o zaman noktaya uzaklık
      const d = len < 1e-9 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const ringArea = (r) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);

/* ---------- 1) Kaynağı kırp (isteğe bağlı) ---------- */

const source = process.argv[2];
if (source) {
  const gj = JSON.parse(readFileSync(source, 'utf8'));
  const pad = 0.05;
  const b = { lonMin: BBOX.lonMin - pad, lonMax: BBOX.lonMax + pad, latMin: BBOX.latMin - pad, latMax: BBOX.latMax + pad };
  const rings = [];
  for (const f of gj.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) for (const ring of poly) {
      // hızlı ön eleme
      if (!ring.some(([x, y]) => x > b.lonMin - 1 && x < b.lonMax + 1 && y > b.latMin - 1 && y < b.latMax + 1)) continue;
      const c = clipRing(ring.slice(0, -1), b);
      if (c.length < 3) continue;
      const s = simplify([...c, c[0]], 0.0015).slice(0, -1);
      if (s.length >= 3 && ringArea(s) > 0.00002) rings.push(s.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]));
    }
  }
  mkdirSync('assets/geo', { recursive: true });
  writeFileSync(LAND, JSON.stringify({ source: 'Natural Earth 1:10m Land (public domain)', bbox: b, rings }));
  console.log(`Kırpıldı: ${rings.length} halka → ${LAND}`);
}

if (!existsSync(LAND)) throw new Error(`${LAND} yok. Önce: npm run assets:map -- <ne_10m_land.geojson>`);
const { rings } = JSON.parse(readFileSync(LAND, 'utf8'));
const content = JSON.parse(readFileSync(CONTENT, 'utf8'));
const { places, items } = content.routesPage;

/* ---------- 2) Izgara: kara maskesi (çift-tek kuralı, satır taraması) ---------- */

const DLAT = 0.01, DLON = 0.0125; // ~1,1 km
const COLS = Math.round((BBOX.lonMax - BBOX.lonMin) / DLON);
const ROWS = Math.round((BBOX.latMax - BBOX.latMin) / DLAT);
const land = new Uint8Array(COLS * ROWS);
const cellLon = (c) => BBOX.lonMin + (c + 0.5) * DLON;
const cellLat = (r) => BBOX.latMax - (r + 0.5) * DLAT;
for (let r = 0; r < ROWS; r++) {
  const y = cellLat(r);
  const xs = [];
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length];
    if ((y1 > y) !== (y2 > y)) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
  }
  xs.sort((a, b) => a - b);
  for (let k = 0; k + 1 < xs.length; k += 2) {
    const c0 = Math.max(0, Math.ceil((xs[k] - BBOX.lonMin) / DLON - 0.5));
    const c1 = Math.min(COLS - 1, Math.floor((xs[k + 1] - BBOX.lonMin) / DLON - 0.5));
    for (let c = c0; c <= c1; c++) land[r * COLS + c] = 1;
  }
}

// Karaya uzaklık (hücre, BFS) → kıyıdan biraz açıkta kalmayı tercih et
const dist = new Int16Array(COLS * ROWS).fill(-1);
let q = [];
for (let i = 0; i < land.length; i++) if (land[i]) { dist[i] = 0; q.push(i); }
for (let h = 0; h < q.length; h++) {
  const i = q[h], r = (i / COLS) | 0, c = i % COLS;
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const rr = r + dr, cc = c + dc;
    if (rr < 0 || cc < 0 || rr >= ROWS || cc >= COLS) continue;
    const j = rr * COLS + cc;
    if (dist[j] < 0) { dist[j] = dist[i] + 1; q.push(j); }
  }
}
const SAFE = 3; // ~3 km
const stepCost = (i) => 1 + (dist[i] < SAFE ? (SAFE - dist[i]) * 1.5 : 0);

/** Koordinata en yakın deniz hücresi. */
function nearestWater(lat, lon) {
  const r0 = Math.round((BBOX.latMax - lat) / DLAT - 0.5), c0 = Math.round((lon - BBOX.lonMin) / DLON - 0.5);
  for (let rad = 0; rad < 40; rad++) {
    let best = -1, bd = Infinity;
    for (let r = r0 - rad; r <= r0 + rad; r++) for (let c = c0 - rad; c <= c0 + rad; c++) {
      if (r < 0 || c < 0 || r >= ROWS || c >= COLS || land[r * COLS + c]) continue;
      const d = (r - r0) ** 2 + (c - c0) ** 2;
      if (d < bd) { bd = d; best = r * COLS + c; }
    }
    if (best >= 0) return best;
  }
  throw new Error(`Deniz hücresi bulunamadı: ${lat}, ${lon}`);
}

/** A* (8 komşu). */
function astar(start, goal) {
  const g = new Float64Array(COLS * ROWS).fill(Infinity);
  const from = new Int32Array(COLS * ROWS).fill(-1);
  const gr = (goal / COLS) | 0, gc = goal % COLS;
  const hfn = (i) => Math.hypot(((i / COLS) | 0) - gr, (i % COLS) - gc);
  // ikili yığın
  const heap = [];
  const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  g[start] = 0; push(start, hfn(start));
  while (heap.length) {
    const [, i] = pop();
    if (i === goal) break;
    const r = (i / COLS) | 0, c = i % COLS;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || cc < 0 || rr >= ROWS || cc >= COLS) continue;
      const j = rr * COLS + cc;
      if (land[j]) continue;
      if (dr && dc && (land[r * COLS + cc] || land[rr * COLS + c])) continue; // köşeden kara geçme
      const ng = g[i] + stepCost(j) * (dr && dc ? Math.SQRT2 : 1);
      if (ng < g[j]) { g[j] = ng; from[j] = i; push(j, ng + hfn(j)); }
    }
  }
  if (from[goal] < 0 && start !== goal) throw new Error('Rota bulunamadı');
  const path = [];
  for (let i = goal; i >= 0; i = from[i]) { path.push(i); if (i === start) break; }
  return path.reverse().map((i) => [cellLon(i % COLS), cellLat((i / COLS) | 0)]);
}

/** Chaikin yumuşatma (uç noktalar korunur). */
function chaikin(pts, n = 3) {
  for (let k = 0; k < n; k++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      out.push([0.75 * x1 + 0.25 * x2, 0.75 * y1 + 0.25 * y2], [0.25 * x1 + 0.75 * x2, 0.25 * y1 + 0.75 * y2]);
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

/* ---------- 3) Çıktı ---------- */

const r1 = (v) => Math.round(v);
function landPath() {
  return rings
    .map((ring) => {
      const pts = ring.map(proj).map(([x, y]) => [r1(x), r1(y)]);
      let d = `M${pts[0][0]} ${pts[0][1]}`;
      for (let i = 1; i < pts.length; i++) {
        const dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
        if (dx || dy) d += `l${dx} ${dy}`;
      }
      return d + 'z';
    })
    .join('');
}

const kmToUnits = (km) => (km / 111.32) * K;
const placeOut = Object.fromEntries(
  Object.entries(places).map(([id, p]) => {
    const [x, y] = proj([p.lon, p.lat]);
    return [id, { x: r1(x), y: r1(y), ...(p.radiusKm ? { r: r1(kmToUnits(p.radiusKm)) } : {}) }];
  }),
);

const ASPECT = 4 / 3;
const routes = {};
for (const it of items) {
  const a = places[it.from], b = places[it.to];
  if (!a || !b) throw new Error(`Bilinmeyen yer: ${it.from} / ${it.to}`);
  const raw = astar(nearestWater(a.lat, a.lon), nearestWater(b.lat, b.lon));
  // Uçları gerçek konuma bağla (liman kıyıda; bölgede merkez)
  const ll = [[a.lon, a.lat], ...raw, [b.lon, b.lat]];
  const pts = simplify(chaikin(simplify(ll.map(proj), 1.5), 3), 0.8).map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)]);
  const d = 'M' + pts.map((p) => p.join(' ')).join('L');

  // Görüş alanı: yol + uçlar (+ bölge çemberi), %22 pay, 4:3, harita sınırına kıstır
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  for (const id of [it.from, it.to]) {
    const p = placeOut[id], rr = p.r ?? 0;
    xs.push(p.x - rr, p.x + rr); ys.push(p.y - rr, p.y + rr);
  }
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let w = Math.max(x1 - x0, 500), h = Math.max(y1 - y0, 300);
  w *= 1.44; h *= 1.44;
  if (w / h > ASPECT) h = w / ASPECT; else w = h * ASPECT;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let vx = cx - w / 2, vy = cy - h / 2;
  vx = Math.min(Math.max(vx, 0), Math.max(0, WIDTH - w));
  vy = Math.min(Math.max(vy, 0), Math.max(0, HEIGHT - h));
  routes[it.id] = { d, viewBox: [r1(vx), r1(vy), r1(w), r1(h)], km: Math.round(raw.length * 1.1) };
  console.log(`${it.id}: ${pts.length} nokta, ~${routes[it.id].km} km ızgara yolu`);
}

writeFileSync(OUT, JSON.stringify({ _generated: 'scripts/build-map.mjs — elle düzenlemeyin', width: r1(WIDTH), height: r1(HEIGHT), land: landPath(), places: placeOut, routes }));
console.log(`Yazıldı: ${OUT}`);
