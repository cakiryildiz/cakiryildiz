// GLSL ES 1.0 (WebGL1 ve WebGL2'de çalışır)

export const fullscreenVert = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

/**
 * Dalga simülasyonu (ping-pong). r = yükseklik, g = hız.
 * uOffset: kaydırma kadar alanı kaydırır (halkalar içerikle birlikte hareket eder).
 */
export const simFrag = /* glsl */ `
precision highp float;
uniform sampler2D tPrev;
uniform vec2 uTexel;
uniform vec2 uOffset;
uniform float uDamping;
uniform vec4 uDrops[8];
varying vec2 vUv;

float inside(vec2 uv) {
  return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
}
float h(vec2 uv) { return texture2D(tPrev, uv).r * inside(uv); }

void main() {
  vec2 uv = vUv + uOffset;
  vec4 s = texture2D(tPrev, uv) * inside(uv);
  float avg = (
    h(uv + vec2(uTexel.x, 0.0)) + h(uv - vec2(uTexel.x, 0.0)) +
    h(uv + vec2(0.0, uTexel.y)) + h(uv - vec2(0.0, uTexel.y))
  ) * 0.25;
  s.g += (avg - s.r) * 2.0;
  s.g *= uDamping;
  s.r += s.g;
  s.r *= 0.997;

  for (int i = 0; i < 8; i++) {
    vec4 d = uDrops[i];
    if (d.w == 0.0) continue;
    float dist = length(vUv - d.xy) / d.z;
    if (dist < 1.0) s.r += d.w * (0.5 + 0.5 * cos(dist * 3.14159265));
  }
  gl_FragColor = s;
}`;

/** Görüntü: yükseklik haritası + ortam dalgası → kırılma (refraction) + parlama (specular). */
export const renderFrag = /* glsl */ `
precision highp float;
uniform sampler2D tState;
uniform sampler2D tWater;
uniform vec2 uRes;        // css px
uniform float uSimSize;   // simülasyon karesinin kenarı (css px)
uniform vec2 uSimTexel;
uniform float uScroll;    // canvas'ın bölüm içindeki konumu (px)
uniform float uTime;
uniform float uTile;      // doku karosu (px)
uniform vec3 uTint;
uniform vec3 uCrest;
varying vec2 vUv;

float ambient(vec2 w) {
  return 0.0030 * sin(w.x * 0.010 + uTime * 0.80)
       + 0.0024 * sin(w.y * 0.016 - uTime * 1.05 + w.x * 0.004)
       + 0.0016 * sin((w.x + w.y) * 0.024 + uTime * 1.60)
       + 0.0010 * sin((w.x - w.y * 0.6) * 0.041 - uTime * 2.10);
}

void main() {
  vec2 pxUp = vUv * uRes;                                   // y yukarı
  vec2 simUv = (pxUp + (uSimSize - uRes) * 0.5) / uSimSize;
  vec2 world = vec2(pxUp.x, uRes.y - pxUp.y + uScroll);      // y aşağı, bölüm koordinatı

  float hc = texture2D(tState, simUv).r;
  float hx = texture2D(tState, simUv + vec2(uSimTexel.x, 0.0)).r;
  float hy = texture2D(tState, simUv + vec2(0.0, uSimTexel.y)).r;

  float texelPx = uSimTexel.x * uSimSize;
  float a = ambient(world);
  float ax = ambient(world + vec2(1.0, 0.0));
  float ay = ambient(world - vec2(0.0, 1.0));
  // Simülasyon (halkalar, iz) ortam dalgasından daha güçlü kırılır
  vec2 grad = vec2(hx - hc, hy - hc) * 3.2 + vec2(ax - a, ay - a) * texelPx;

  vec3 n = normalize(vec3(-grad * 48.0, 1.0));
  vec2 refr = vec2(n.x, -n.y) * 0.06;
  // İki ölçek + döndürülmüş ikinci katman: aynalı karo simetrisini gizler
  const mat2 rot = mat2(0.8253, 0.5646, -0.5646, 0.8253);
  vec3 t1 = texture2D(tWater, world / uTile + refr).rgb;
  vec3 t2 = texture2D(tWater, rot * world / (uTile * 0.71) + vec2(0.37, 0.11) + refr * 1.3).rgb;
  vec3 col = mix(t1, t2, 0.5);
  col = mix(col, uTint, 0.28);

  vec3 L = normalize(vec3(-0.35, 0.55, 0.75));
  float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 80.0);
  col += spec * vec3(1.0, 0.94, 0.84) * 0.6;
  col += clamp(hc * 9.0, -0.12, 0.35) * uCrest;

  gl_FragColor = vec4(col, 1.0);
}`;
