// Draws the part at any moment of the cut, straight on the graphics chip. The lathe part is a half section turned round its centre line;
// the milled part is a block of cubes. A square or cube is there as long as its cutting time lies ahead.
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D; precision highp usampler3D; precision highp sampler2D;
uniform vec2 uRes; uniform float uPx, uTau, uOp; uniform vec3 uO, uR, uU, uD, uL; uniform vec3 uH[30], uG[6], uJ[6]; uniform int uNH, uNG, uNJ, uNC, uNT, uUp; uniform float uTH, uTG; uniform vec4 uC[7]; uniform float uCy[7];
out vec4 col; const float PI = 3.14159265;
void plates(vec3 K[30], int n, float w, vec3 o, vec3 d, int id, inout float bt, inout vec3 bn, inout int bk) {
  if (n == 0) return; float a = 0., b = 1e9; vec3 nn = vec3(0); for (int i = 0; i < n + 2; i++) { vec3 m; float k; if (i < n) { m = vec3(K[i].x, 0., K[i].y); k = K[i].z; } else { m = vec3(0., i == n ? 1. : -1., 0.); k = w; }
    float q = dot(m, d), t = k - dot(m, o); if (abs(q) < 1e-9) { if (t < 0.) return; } else { t /= q; if (q < 0.) { if (t > a) { a = t; nn = m; } } else b = min(b, t); if (a > b) return; } } if (a > 0. && a < bt) { bt = a; bn = nn; bk = id; } }
float tool(vec3 o, vec3 d, out vec3 n, out int kind) {
  float bt = 1e9; n = vec3(0); kind = 0; plates(uH, uNH, uTH, o, d, 1, bt, n, kind); vec3 G[30]; for (int i = 0; i < 6; i++) G[i] = uG[i]; plates(G, uNG, uTG, o, d, 2, bt, n, kind); for (int i = 0; i < 6; i++) G[i] = uJ[i]; plates(G, uNJ, uTG, o, d, 2, bt, n, kind);
  for (int i = 0; i < uNC; i++) { vec4 c = uC[i]; vec3 p, v; if (uUp == 1) { p = vec3(o.z, o.x - c.z, o.y - uCy[i]); v = d.zxy; } else { p = vec3(o.x, o.z - c.z, o.y - uCy[i]); v = d.xzy; } // axis first
    float A = dot(v.yz, v.yz), B = dot(p.yz, v.yz), D = B * B - A * (dot(p.yz, p.yz) - c.w * c.w); vec3 m = vec3(0); float t = 1e9;
    if (D > 0.) { float q = (-B - sqrt(D)) / A, s = p.x + q * v.x; if (q > 0. && s >= c.x && s <= c.y) { t = q; m = vec3(0., (p.yz + q * v.yz) / c.w); } }
    float e = v.x > 0. ? c.x : c.y, q = (e - p.x) / v.x; vec2 h = p.yz + q * v.yz; if (q > 0. && q < t && dot(h, h) <= c.w * c.w) { t = q; m = vec3(v.x > 0. ? -1. : 1., 0., 0.); }
    if (t < bt) { bt = t; n = uUp == 1 ? vec3(m.y, m.z, m.x) : vec3(m.x, m.z, m.y); kind = i < uNT ? 1 : 2; } }
  return bt; }
uniform vec4 uK, uK2; uniform vec3 uK3; uniform float uKA;
// uK: jaws from, to, inner and outer radius. uK2: body from, to, radius, hole. uK3: jaw count, half width, 1 when hit
void slab(float o, float d, float a, float b, vec3 ax, inout float t0, inout float t1, inout vec3 n) { float u = (a - o) / d, v = (b - o) / d; float s = -sign(d); if (u > v) { float w = u; u = v; v = w; } if (u > t0) { t0 = u; n = ax * s; } t1 = min(t1, v); }
float chuck(vec3 o, vec3 d, out vec3 n, out int kind) { float bt = 1e9; n = vec3(0); kind = 0; if (uK3.x < .5) return bt;
  for (int i = 0; i < 4; i++) { if (float(i) >= uK3.x) break; float a = uKA + float(i) * 2. * PI / uK3.x, C = cos(a), S = sin(a); vec3 r = vec3(0., -S, C), w = vec3(0., C, S); float t0 = 0., t1 = 1e9; vec3 m = vec3(0); slab(o.x, d.x, uK.x, uK.y, vec3(1, 0, 0), t0, t1, m); slab(dot(o, w), dot(d, w), -uK3.y, uK3.y, w, t0, t1, m); slab(dot(o, r), dot(d, r), uK.z, uK.w, r, t0, t1, m); if (t0 < t1 && t0 > 0. && t0 < bt) { bt = t0; n = m; kind = 1; } }
  float A = dot(d.yz, d.yz), B = dot(o.yz, d.yz), D = B * B - A * (dot(o.yz, o.yz) - uK2.z * uK2.z); if (D > 0.) { float t = (-B - sqrt(D)) / A, x = o.x + t * d.x; if (t > 0. && t < bt && x >= uK2.x && x <= uK2.y) { bt = t; n = vec3(0., (o.yz + t * d.yz) / uK2.z); kind = 2; } }
  for (int i = 0; i < 2; i++) { float e = i == 0 ? uK2.x : uK2.y, t = (e - o.x) / d.x; vec2 h = o.yz + t * d.yz; float l = length(h); if (t > 0. && t < bt && l < uK2.z && l > uK2.w) { bt = t; n = vec3(i == 0 ? -1. : 1., 0., 0.); kind = 2; } }
  return bt; }
vec3 chuckColor(int k) { return k == 1 ? (uK3.z > .5 ? vec3(.86, .30, .22) : vec3(.40, .45, .455)) : vec3(.255, .30, .30); }
vec3 light(vec3 c, vec3 n, float gloss) { if (dot(n, uD) > 0.) n = -n; float l = max(0., dot(n, uL)), f = max(0., dot(n, normalize(vec3(0.75, -0.5, 0.15)))), s = pow(max(0., dot(n, normalize(uL - uD))), 34.); return c * (0.33 + 0.66 * l + 0.14 * f) + gloss * s; }
vec3 steel(uint t, bool any) { if (!any || t == 0u) return vec3(.43, .36, .325); return float(t) >= uOp ? vec3(.93, .56, .22) : vec3(.70, .745, .755); }
vec3 hatch(float s) { return fract(s) > .14 ? vec3(.60, .64, .66) : vec3(.40, .44, .46); }
// the 3D model: distance outside (+) or inside (-) at a point of the part, and the colours of a comparison
uniform highp sampler3D uS; uniform mat3 uSQ; uniform vec3 uSt, uSo, uSn; uniform float uSh, uSb, uTol; uniform int uShow, uNS; uniform vec2 uSkip[6];
float model(vec3 p) { vec3 u = (uSQ * p + uSt - uSo) / uSh / uSn; if (any(lessThan(u, vec3(0))) || any(greaterThan(u, vec3(1)))) return uSb; return texture(uS, u.zyx).r * uSb; }
vec3 judge(vec3 c, vec3 p, float when) { if (uShow != 1) return c; for (int i = 0; i < uNS; i++) if (when >= uSkip[i].x && when <= uSkip[i].y) return vec3(.62, .66, .67); float d = model(p), a = smoothstep(uTol, uTol * 1.6, abs(d)); return mix(vec3(.66, .70, .71), d > 0. ? mix(vec3(.45, .66, .88), vec3(.16, .40, .74), min(1., d / 2.)) : mix(vec3(.93, .47, .38), vec3(.80, .16, .12), min(1., -d / 1.)), a); }
void ray(out vec3 o) { vec2 p = (gl_FragCoord.xy - .5 * uRes) * uPx; o = uO + p.x * uR + p.y * uU; }
`;
const LATHE = COMMON + `
uniform usampler2D uT, uM; uniform sampler2D uP; uniform int uNP; uniform ivec2 uN; uniform float uCell, uZ, uRad, uW, uAng, uHatch;
uint T(int i, int j) { j = max(j, 0); if (i < 0 || i >= uN.x || j >= uN.y) return 0u; return texelFetch(uT, ivec2(j, i), 0).r; }
float is(int i, int j) { return float(T(i, j)) > uTau ? 1. : 0.; }
float occ(float z, float r) { float a = (z - uZ) / uCell - .5, b = r / uCell - .5; int i = int(floor(a)), j = int(floor(b)); a -= float(i); b -= float(j); return mix(mix(is(i, j), is(i, j + 1), b), mix(is(i + 1, j), is(i + 1, j + 1), b), a); }
bool prim(int k, vec3 q) { vec4 t = texelFetch(uP, ivec2(2, k), 0); if (uTau < t.x) return false; vec4 a = texelFetch(uP, ivec2(0, k), 0), b = texelFetch(uP, ivec2(1, k), 0); vec3 e = mix(a.xyz, b.xyz, clamp((uTau - t.x) / max(1., t.y - t.x), 0., 1.)); vec2 u, s, v;
  if (b.w > .5) { float C = cos(t.w), S = sin(t.w); vec3 w = vec3(q.x * C - q.y * S, q.x * S + q.y * C, q.z); if (w.x < min(a.x, e.x)) return false; u = w.yz; s = a.yz; v = e.yz; } else { float m = t.z > 0. ? max(a.z, e.z) : min(a.z, e.z); if (t.z * (q.z - m) > 0.) return false; u = q.xy; s = a.xy; v = e.xy; }
  vec2 d = v - s; float L = dot(d, d), f = L > 0. ? clamp(dot(u - s, d) / L, 0., 1.) : 0.; return distance(u, s + f * d) < a.w; }
// in the part's own frame: across at C0, toward the person at C0, along the spindle
vec3 own(vec3 p) { float C = cos(uAng), S = sin(uAng); return vec3(p.z * C - p.y * S, -p.z * S - p.y * C, p.x); }
int inP(vec3 p) { vec3 q = own(p); for (int k = 0; k < uNP; k++) if (prim(k, q)) return k; return -1; }
bool wedge(vec3 p) { float a = atan(-p.y, p.z); if (a < 0.) a += 2. * PI; return a < uW; }
bool solid(vec3 p) { float r = length(p.yz); if (occ(p.x, r) < .5) return false; if (uW > 0. && wedge(p)) return false; return inP(p) < 0; }
void main() {
  vec3 o; ray(o); vec3 d = uD, tn; int tk; float tt = tool(o, d, tn, tk); vec3 kn; int kk; float kt = chuck(o, d, kn, kk); if (kt < tt) { tt = kt; tn = kn; tk = 2 + kk; } col = vec4(0);
  float A = dot(d.yz, d.yz), B = dot(o.yz, d.yz), R = uRad + uCell * 2., Q = B * B - A * (dot(o.yz, o.yz) - R * R); bool hit = false; float t = 0., lo = 0.;
  if (Q > 0.) { float s = sqrt(Q), a = (-B - s) / A, b = (-B + s) / A, x0 = (uZ - o.x) / d.x, x1 = (uZ + float(uN.x) * uCell - o.x) / d.x; if (x0 > x1) { float w = x0; x0 = x1; x1 = w; } t = max(max(a, x0), 0.); float e = min(min(b, x1), tt); lo = t - uCell; vec2 bs = vec2(8. * uCell);
    for (int i = 0; i < 900 && t < e; i++) { vec3 p = o + t * d; float r = length(p.yz); vec2 g = vec2((p.x - uZ), r) / bs, f = fract(g); ivec2 c = ivec2(floor(g)); uint m = 0u; if (c.x >= 0 && c.x * 8 < uN.x && c.y * 8 < uN.y) m = texelFetch(uM, ivec2(c.y, c.x), 0).r; float st = uCell * .9;
      if (float(m) <= uTau) st = max(st, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * bs.x + uCell * .3); else { if (solid(p)) { hit = true; break; } if (uW > 0. && wedge(p)) { float a = atan(-p.y, p.z); if (a < 0.) a += 2. * PI; st = max(st, r * min(sin(min(a, 1.57)), sin(min(uW - a, 1.57))) - uCell * .5); } } lo = t; t += st; } }
  if (hit) { if (t - lo > uCell * 2.) lo = t - uCell * 2.; float hi = t; for (int i = 0; i < 7; i++) { float m = .5 * (lo + hi); if (solid(o + m * d)) hi = m; else lo = m; } vec3 p = o + hi * d, q = o + lo * d; float r = length(p.yz); vec3 n, c; float gl = .16;
    if (uW > 0. && wedge(q) && occ(q.x, length(q.yz)) >= .5 && inP(q) < 0) { float a = atan(-p.y, p.z); if (a < 0.) a += 2. * PI; n = abs(a) < .5 * uW || a > uW + 1. ? vec3(0., -1., 0.) : vec3(0., -cos(uW), -sin(uW)); if (dot(n, d) > 0.) n = -n; c = hatch((p.x + r) * uHatch); gl = .03; }
    else { int k = inP(q); if (k >= 0) { float e = uCell * 2.5; n = vec3(float(solid(p - vec3(e, 0, 0))) - float(solid(p + vec3(e, 0, 0))), float(solid(p - vec3(0, e, 0))) - float(solid(p + vec3(0, e, 0))), float(solid(p - vec3(0, 0, e))) - float(solid(p + vec3(0, 0, e)))); n = dot(n, n) > 0. ? normalize(n) : -d; c = texelFetch(uP, ivec2(2, k), 0).x >= uOp ? vec3(.93, .56, .22) : vec3(.70, .745, .755); c = judge(c, own(p), texelFetch(uP, ivec2(2, k), 0).x); }
      else { int i = int(floor((p.x - uZ) / uCell)), j = int(floor(r / uCell)); vec2 g = vec2(0); for (int a = -4; a <= 4; a++) for (int b = -4; b <= 4; b++) { float w = exp(-float(a * a + b * b) * .11); g -= vec2(a, b) * w * is(i + a, abs(j + b)); } g = dot(g, g) > 1e-9 ? normalize(g) : vec2(0., 1.); n = vec3(g.x, g.y * p.yz / max(r, 1e-6)); uint m = 0u; bool any = false; for (int a = 1; a < 5; a++) { m = T(i + int(round(g.x * float(a))), j + int(round(g.y * float(a)))); if (float(m) <= uTau) { any = true; break; } } c = judge(steel(m, any), own(p), any ? float(m) : -1.); } }
    col = vec4(light(c, n, gl), 1.); }
  else if (tt < 1e8) { if (tk == 4 && abs(tn.x) > .5) { float l = length((o + tt * d).yz); tn = normalize(tn + vec3(0., (o + tt * d).yz / max(l, 1.) * (fract(l / 9.) < .07 ? .55 : 0.))); } col = vec4(light(tk == 1 ? vec3(.86, .70, .30) : tk == 2 ? vec3(.37, .49, .55) : chuckColor(tk - 2), tn, tk > 2 ? .10 : .22), 1.); }
}`;
const MILL = COMMON + `
uniform usampler3D uV, uM; uniform ivec3 uN; uniform float uCell, uAng, uCut, uHatch; uniform vec3 uG0;
uint T(ivec3 i) { if (any(lessThan(i, ivec3(0))) || any(greaterThanEqual(i, uN))) return 0u; return texelFetch(uV, i.zyx, 0).r; }
float is(ivec3 i) { return float(T(i)) > uTau ? 1. : 0.; }
float occ(vec3 p) { vec3 a = (p - uG0) / uCell - .5, f = fract(a); ivec3 i = ivec3(floor(a)); vec4 u = vec4(is(i), is(i + ivec3(1, 0, 0)), is(i + ivec3(0, 1, 0)), is(i + ivec3(1, 1, 0))), v = vec4(is(i + ivec3(0, 0, 1)), is(i + ivec3(1, 0, 1)), is(i + ivec3(0, 1, 1)), is(i + ivec3(1, 1, 1))); u = mix(u, v, f.z); vec2 w = mix(u.xy, u.zw, f.y); return mix(w.x, w.y, f.x); }
vec3 into(vec3 p) { float C = cos(uAng), S = sin(uAng); return vec3(p.x, p.y * C - p.z * S, p.y * S + p.z * C); }
vec3 back(vec3 p) { float C = cos(uAng), S = sin(uAng); return vec3(p.x, p.y * C + p.z * S, -p.y * S + p.z * C); }
void main() {
  vec3 o; ray(o); vec3 d = uD, tn; int tk; float tt = tool(o, d, tn, tk); vec3 kn; int kk; float kt = chuck(o, d, kn, kk); if (kt < tt) { tt = kt; tn = kn; tk = 2 + kk; } col = vec4(0); vec3 P = into(o), V = into(d), I = 1. / V, a = (uG0 - P) * I, b = (uG0 + vec3(uN) * uCell - P) * I, mn = min(a, b), mx = max(a, b); float t = max(max(mn.x, max(mn.y, mn.z)), 0.) + 1e-3, e = min(min(mx.x, min(mx.y, mx.z)), tt), t0 = -1.; bool hit = false; float lo = t;
  if (uCut > -9e3 && d.y > 1e-6) { float q = (uCut - o.y) / d.y; if (q > t) { t = q; t0 = q; } }
  float bs = 8. * uCell; lo = t; for (int i = 0; i < 1100 && t < e; i++) { vec3 p = P + t * V, g = (p - uG0) / uCell; ivec3 c = ivec3(floor(g)); uint m = texelFetch(uM, clamp(c / 8, ivec3(0), (uN - 1) / 8).zyx, 0).r;
    if (float(m) <= uTau) { vec3 f = (floor(g / 8.) + step(0., V)) * bs + uG0; vec3 q = (f - p) * I; lo = t; t += max(min(q.x, min(q.y, q.z)), 0.) + uCell * .06; continue; } if (is(c) > .5) { hit = true; break; } lo = t; t += uCell * .55; }
  if (hit) { vec3 n = vec3(0), c; float gl = .16; bool face = t0 >= 0. && t - t0 < uCell * .3;
    if (!face) { float hi = t + uCell * .5; lo = max(lo, t - uCell); for (int i = 0; i < 5; i++) { float m = .5 * (lo + hi); if (occ(P + m * V) > .5) hi = m; else lo = m; } t = hi; }
    vec3 p = P + t * V; ivec3 i = ivec3(floor((p - uG0) / uCell)); if (face) { vec3 w = o + t * d; n = vec3(0., -1., 0.); c = hatch((w.x + w.z) * uHatch); gl = .03; }
    else { for (int x = -3; x <= 3; x++) for (int y = -3; y <= 3; y++) for (int z = -3; z <= 3; z++) { float r = float(x * x + y * y + z * z); if (r > 11. || r < .5) continue; n -= vec3(x, y, z) * exp(-r * .16) * is(i + ivec3(x, y, z)); } n = dot(n, n) > 1e-9 ? normalize(n) : -V; uint m = 0u; bool any = false; for (int k = 1; k < 5; k++) { m = T(i + ivec3(round(n * float(k)))); if (float(m) <= uTau) { any = true; break; } } c = judge(steel(m, any), p, any ? float(m) : -1.); n = back(n); }
    col = vec4(light(c, n, gl), 1.); }
  else if (tt < 1e8) { if (tk == 4 && abs(tn.x) > .5) { float l = length((o + tt * d).yz); tn = normalize(tn + vec3(0., (o + tt * d).yz / max(l, 1.) * (fract(l / 9.) < .07 ? .55 : 0.))); } col = vec4(light(tk == 1 ? vec3(.86, .70, .30) : tk == 2 ? vec3(.37, .49, .55) : chuckColor(tk - 2), tn, tk > 2 ? .10 : .22), 1.); }
}`;
// the model alone, found by stepping through its distances
const SOLID = COMMON + `
uniform int uKind; uniform float uAng, uHatch; uniform vec3 uB0, uB1; uniform float uW, uCut;
vec3 part(vec3 p) { float C = cos(uAng), S = sin(uAng); return uKind == 0 ? vec3(p.z * C - p.y * S, -p.z * S - p.y * C, p.x) : vec3(p.x, p.y * C - p.z * S, p.y * S + p.z * C); }
float gone(vec3 p) { return uKind == 0 ? (uW > 45. ? min(p.z, -p.y) : -1e3) : (uCut > -9e3 ? uCut - p.y : -1e3); }
float dist(vec3 p) { return max(model(part(p)), gone(p)); }
void main() {
  vec3 o; ray(o); vec3 d = uD, n; int k; float kt = chuck(o, d, n, k); col = vec4(0); vec3 I = 1. / d, a = (uB0 - o) * I, b = (uB1 - o) * I, mn = min(a, b), mx = max(a, b); float t = max(max(mn.x, max(mn.y, mn.z)), 0.), e = min(min(mx.x, min(mx.y, mx.z)), kt); bool hit = false; float last = t;
  for (int i = 0; i < 400 && t < e; i++) { float q = dist(o + t * d); if (q < uSh * .02) { hit = true; break; } last = t; t += max(q * .92, uSh * .12); }
  if (hit) { vec3 p = o + t * d, c = vec3(.55, .66, .74); float g = gone(p), gl = .14; if (g > model(part(p)) && g > -uSh) { n = uKind == 0 ? (p.z < -p.y ? vec3(0., 0., 1.) : vec3(0., -1., 0.)) : vec3(0., -1., 0.); c = hatch((p.x + p.z + p.y) * uHatch) * vec3(.9, 1., 1.1); gl = .03; } else { float h = uSh * .7; n = vec3(dist(p + vec3(h, 0, 0)) - dist(p - vec3(h, 0, 0)), dist(p + vec3(0, h, 0)) - dist(p - vec3(0, h, 0)), dist(p + vec3(0, 0, h)) - dist(p - vec3(0, 0, h))); n = dot(n, n) > 0. ? normalize(n) : -d; } col = vec4(light(c, n, gl), 1.); }
  else if (kt < 1e8) col = vec4(light(chuckColor(k), n, .10), 1.);
}`;
const VERT = `#version 300 es
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const ease = s => s * s * (3 - 2 * s), RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function planes(P) { const H = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], nx = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nx, ny); if (l > 1e-6) H.push([nx / l, ny / l, (nx * a[0] + ny * a[1]) / l]); } return H; }
// fewer corners: the chip takes 30 planes at most
const thin = P => { while (P.length > 28) P = P.filter((_, i) => i % 2 === 0 || P.length <= 28); return P; };

export function makeView(host) {
  const cv = document.createElement('canvas'); host.prepend(cv); const gl = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) { cv.remove(); return null; }
  let R = null, tex = {}, prog = {}, now = null, frame = 0, yaw = 0, pitch = 0.42, zoom = 1, open = 'auto', grip = true, mod = null, modTex = null, blank3 = null, showing = 'cut', scale = 1, slow = 0, lastDraw = 0, wedge = 90, cut = -1e3, busy = false; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const F = new Map(); const build = src => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, src]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const near = d => { for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(d, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(d, k, gl.CLAMP_TO_EDGE); };
  const t2 = (w, h, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16UI, w, h, 0, gl.RED_INTEGER, gl.UNSIGNED_SHORT, data); near(gl.TEXTURE_2D); return t; }, t3 = (w, h, d, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, t); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16UI, w, h, d, 0, gl.RED_INTEGER, gl.UNSIGNED_SHORT, data); near(gl.TEXTURE_3D); return t; };
  function upload() { for (const t of Object.values(tex)) gl.deleteTexture(t); tex = {}; prog[R.kind] ||= build(R.kind === 'lathe' ? LATHE : MILL);
    if (R.kind === 'lathe') { tex.T = t2(R.nr, R.nz, R.T); tex.M = t2(R.coarse.h, R.coarse.w, R.coarse.M); const n = Math.max(1, R.prims.length), D = new Float32Array(n * 12); R.prims.forEach((p, i) => D.set([...p.a, p.R, ...p.b, p.ax, p.t0, p.t1, p.side, p.c], i * 12)); const t = tex.P = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 3, n, 0, gl.RGBA, gl.FLOAT, D); near(gl.TEXTURE_2D); }
    else { tex.T = t3(R.nk, R.ny, R.nx, R.T); tex.M = t3(R.coarse.c, R.coarse.b, R.coarse.a, R.coarse.M); } }
  // distances of the 3D model, smoothed by the chip itself
  const t3s = (F) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, t); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8_SNORM, F.nz, F.ny, F.nx, 0, gl.RED, gl.BYTE, F.S); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0); return t; };
  const modelUp = () => { if (modTex) gl.deleteTexture(modTex); modTex = mod ? t3s(mod.F) : null; blank3 ||= t3s({ S: new Int8Array([127]), nx: 1, ny: 1, nz: 1 }); };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); prog = {}; tex = {}; modTex = blank3 = null; }); cv.addEventListener('webglcontextrestored', () => { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); if (R) upload(); modelUp(); ask(); });

  // where everything stands at a moment
  function state(t) {
    const L = R.items; let a = 0, b = L.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (L[c][0] <= t) a = c; else b = c - 1; } const m = L[a], op = R.ops.find(o => t >= o.t0 && t < o.t1) || null, done = t >= R.ops.at(-1).t1, f = m ? clamp((t - m[0]) / Math.max(1e-6, m[1] - m[0]), 0, 1) : 0; let ang = 0; for (let i = a; i >= 0; i--) if (R.kind === 'mill' || L[i][4] === 2 || R.ops[L[i][2]].live) { ang = i === a ? L[i][11] + (L[i][12] - L[i][11]) * (L[i][4] === 2 ? ease(f) : 1) : L[i][12]; break; }
    const own = m && op && R.ops[m[2]] === op, p = own ? [0, 1, 2].map(k => m[5 + k] + (m[8 + k] - m[5 + k]) * f) : null; return { m, op, p, ang, done, cutting: own && m[4] === 1, turn: own && m[4] === 2, t };
  }
  function toolShape(s) {
    const H = [], G = [], J = [], C = [], out = { H, G, J, C, cuts: 0, th: 2.4, tg: 9 }; if (!s.op || !s.p || s.op.turnOnly) return out; const t = s.op.tool, [z, r, y] = s.p;
    if (R.kind === 'mill') { const [x, Y, h] = s.p; if (h > 390) return out; for (const [a, b, rad, cuts] of t.body || []) if (C.length < 7) { C.push([h + a, h + b, x, rad, Y]); if (cuts) out.cuts++; } return out; }
    const sd = s.op.side; if (s.op.live) { const e = t.d / 2; if (r > 140) return out; const y0 = -y; if (t.axis === 'x') return out; const w = (a, b) => sd > 0 ? [z - b, z - a] : [z + a, z + b]; for (const [a, b, q, cuts] of s.op.holder?.pieces || [[0, 28, e, true]]) { C.push([...w(a, b), r, q, y0]); if (cuts) out.cuts++; } return out; }
    if (r > 145 || !s.op.poly.length) return out; if (t.kind === 'drill') { const w = [z, z - sd * 170].sort((a, b) => a - b), c = r + (s.op.axis || 0); C.push([...w, c, t.d / 2, 0]); out.cuts = 1; return out; }
    H.push(...planes(thin(s.op.poly.map(p => [p[0] + z, p[1] + r])))); const h = s.op.holder || {}; if (h.bar) C.push([h.bar.z0 + z, h.bar.z1 + z, r + h.bar.mid, h.bar.R, 0]); if (h.flat) G.push(...planes(h.flat.map(p => [p[0] + z, p[1] + r]))); if (h.shank) J.push(...planes(h.shank.map(p => [p[0] + z, p[1] + r]))); return out;
  }
  // the chuck in use; during the hand-over one leaves while the other comes in
  function chuckAt(t) { if (!grip || !R.rings) return null; const s = R.kind === 'lathe' ? sideAt(t) : 1; let k = 0; for (const [a, b] of R.turnover) if (t >= (a + b) / 2) k++; const run = R.kind === 'lathe' ? (R.ops.find(o => o.side === (s < 0 ? -1 : 1) && o.run >= k) || R.ops.at(-1)).run : 0, g = R.rings[run]; if (!g) return null; const q = R.turnover.find(q => t > q[0] && t < q[1]); if (!q) return g; const m = (q[0] + q[1]) / 2, h = (q[1] - q[0]) / 2, away = g.side * 190 * ease(t < m ? (t - q[0]) / h : (q[1] - t) / h); return { ...g, z0: g.z0 + away, z1: g.z1 + away, back: g.back + away }; }
  const sideAt = t => { if (R.kind !== 'lathe') return -1; let s = R.ops[0].side; for (const [a, b] of R.turnover) { const to = -s; if (t >= b) s = to; else if (t > a) return s + (to - s) * ease((t - a) / (b - a)); } return s; };
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return false; const k = Math.min(2, devicePixelRatio || 1) * (busy || F.size ? scale : 1), W = Math.round(w * k), H = Math.round(h * k); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } return true; };
  function draw() {
    frame = 0; if (!R || now === null || !size() || gl.isContextLost()) return; const s = state(now.t), what = mod?.Q && showing !== 'cut' ? showing : 'cut'; if (what === 'model') prog.solid ||= build(SOLID); const P = prog[what === 'model' ? 'solid' : R.kind]; if (!P) return; if (!blank3) modelUp(); const { u } = P, lathe = R.kind === 'lathe', sd = lathe ? sideAt(now.t) : -1, kOn = grip && (R.rings || []).some(Boolean), mid = lathe ? [(R.z0 + R.z1) / 2 + (kOn ? sd * R.R * 0.12 : 0), 0, R.R * 0.07] : [(R.X0 + R.X1) / 2 + (kOn ? R.rings[0].side * R.reach * 0.35 : 0), 0, R.reach * 0.10];
    const y0 = (lathe ? sd * 0.62 : kOn && R.rings[0].side > 0 ? 0.55 : -0.5) + yaw, p0 = pitch, D = [Math.sin(y0) * Math.cos(p0), Math.cos(y0) * Math.cos(p0), -Math.sin(p0)], Rt = [Math.cos(y0), -Math.sin(y0), 0], Up = [Rt[1] * D[2], -Rt[0] * D[2], Rt[0] * D[1] - Rt[1] * D[0]], half = lathe ? Math.hypot((R.z1 - R.z0) / 2, R.R) * (kOn ? 1.3 : 1.16) : Math.hypot((R.X1 - R.X0) / 2, R.reach) * (kOn ? 1.12 : 1.05), W = cv.width, H = cv.height, px = 2 * half * Math.max(1 / H, (lathe ? 1.02 : 1.0) / W) / zoom, far = 900;
    const live = lathe && s.op?.live, goalW = open === 'auto' ? (live || (s.done && R.prims.length) ? 0 : 90) : open === 'whole' ? 0 : 90, shut = R.reach ? -R.reach - 2 : 0, goalC = open === 'cut' || (open === 'auto' && s.done) ? 0 : shut; const dt = Math.min(0.1, (performance.now() - lastDraw) / 1000); const jump = now.jump || dt > 0.09; wedge = jump ? goalW : wedge + clamp(goalW - wedge, -260 * dt, 260 * dt); cut = jump ? goalC : cut + clamp(goalC - cut, -90 * dt, 90 * dt); if (Math.abs(wedge - goalW) > 0.1 || Math.abs(cut - goalC) > 0.01) ask();
    const Ks = chuckAt(now.t), hitNow = (R.crash || []).some(c => Math.abs(c.t - now.t) < 0.5);
    const O = mid.map((v, i) => v - far * D[i]), lx = -0.1, L = [Rt[0] * lx + Up[0] * 0.5 - D[0] * 0.8, Rt[1] * lx + Up[1] * 0.5 - D[1] * 0.8, Up[2] * 0.5 - D[2] * 0.8], l = Math.hypot(...L), ix = t => 1 + t / R.total * 63999, T = toolShape(s);
    gl.viewport(0, 0, W, H); gl.useProgram(P.p); const f = (n, ...v) => u[n] && gl['uniform' + v.length + 'f'](u[n], ...v), n = (k, v) => u[k] && gl.uniform1i(u[k], v); f('uRes', W, H); f('uPx', px); f('uTau', ix(now.t)); f('uOp', s.op ? ix(s.op.t0) : 1e8); f('uO', ...O); f('uR', ...Rt); f('uU', ...Up); f('uD', ...D); f('uL', ...L.map(v => v / l)); f('uAng', (R.flip ? -1 : 1) * s.ang * RAD); f('uCell', R.c); f('uHatch', 13 / half);
    if (Ks) { f('uK', Math.min(Ks.z0, Ks.z1), Math.max(Ks.z0, Ks.z1), Ks.r0, Ks.r1); f('uK2', Math.min(Ks.z1, Ks.back), Math.max(Ks.z1, Ks.back), Ks.R, lathe ? Ks.hole : 0); f('uK3', Ks.jaws, Ks.w, hitNow ? 1 : 0); f('uKA', (lathe ? 105 * RAD + s.ang * RAD : -(R.flip ? -1 : 1) * s.ang * RAD)); } else f('uK3', 0, 0, 0); n('uNH', T.H.length); n('uNG', T.G.length); n('uNJ', T.J.length); n('uNT', T.cuts); if (T.J.length && u.uJ) gl.uniform3fv(u.uJ, T.J.flat()); n('uNC', T.C.length); n('uUp', lathe ? 0 : 1); f('uTH', T.th); f('uTG', T.tg); if (T.H.length && u.uH) gl.uniform3fv(u.uH, T.H.flat()); if (T.G.length && u.uG) gl.uniform3fv(u.uG, T.G.flat()); if (T.C.length) { gl.uniform4fv(u.uC, T.C.flatMap(c => c.slice(0, 4))); gl.uniform1fv(u.uCy, T.C.map(c => c[4])); }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D, modTex || blank3); n('uS', 3); n('uShow', what === 'compare' ? 1 : what === 'model' ? 2 : 0); if (mod?.Q) { const { F, Q } = mod; if (u.uSQ) gl.uniformMatrix3fv(u.uSQ, true, Q.m); f('uSt', ...Q.t); f('uSo', ...F.o); f('uSn', F.nx, F.ny, F.nz); f('uSh', F.h); f('uSb', F.band); f('uTol', mod.tol || 0.3); const K = R.ops.filter(o => o.tool.kind === 'thread').slice(0, 6); n('uNS', K.length); if (K.length && u.uSkip) gl.uniform2fv(u.uSkip, K.flatMap(o => [ix(o.t0), ix(o.t1)])); }
    if (what === 'model') { const m = lathe ? R.R + 4 : R.reach + 4, x0 = lathe ? R.z0 - 6 : R.X0 - 6, x1 = lathe ? R.z1 + 6 : R.X1 + 6; f('uB0', x0, -m, -m); f('uB1', x1, m, m); n('uKind', lathe ? 0 : 1); f('uW', open === 'whole' || (open === 'auto' && lathe && R.prims.length && s.done) ? 0 : wedge); f('uCut', !lathe && cut > shut + 0.5 ? cut : -1e4); }
    const d = lathe ? gl.TEXTURE_2D : gl.TEXTURE_3D; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(d, tex.T); n(lathe ? 'uT' : 'uV', 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(d, tex.M); n('uM', 1);
    if (what === 'model') { /* nothing more to hand over */ } else if (lathe) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.P); n('uP', 2); n('uNP', R.prims.length); gl.uniform2i(u.uN, R.nz, R.nr); f('uZ', R.gz); f('uRad', R.R); f('uW', wedge * RAD); } else { gl.uniform3i(u.uN, R.nx, R.ny, R.nk); f('uG0', R.gx, R.gy, R.gz); f('uCut', cut > shut + 0.5 ? cut : -1e4); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); const t = performance.now(), gap = t - lastDraw; lastDraw = t; // keep it smooth on a small chip: draw fewer dots while it moves
    if ((busy || F.size) && gap < 2500) { if (gap > 50) { slow += gap > 200 ? 4 : 1; if (slow > 6 && scale > 0.3) { scale *= gap > 200 ? 0.6 : 0.8; slow = 0; } } else slow = 0; }
  }
  const ask = () => { frame ||= requestAnimationFrame(draw); }; new ResizeObserver(ask).observe(host);
  let gap = 0; cv.style.touchAction = 'none'; cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); F.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; });
  cv.addEventListener('pointermove', e => { const p = F.get(e.pointerId); if (!p) return; if (F.size === 1) { yaw += (e.clientX - p[0]) * 0.008; pitch = clamp(pitch + (e.clientY - p[1]) * 0.008, -1.4, 1.5); } F.set(e.pointerId, [e.clientX, e.clientY]); if (F.size === 2) { const [a, b] = [...F.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom = clamp(zoom * d / gap, 0.5, 9); gap = d; } ask(); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { F.delete(e.pointerId); gap = 0; ask(); }); cv.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.5, 9); ask(); }, { passive: false });
  return { el: cv, state, ask, load(r) { R = r; upload(); now = null; cut = -(r.reach || 0) - 2; }, at(t, x = {}) { now = { t, ...x }; ask(); }, open(v) { open = v; ask(); }, chuck(v) { grip = v; ask(); }, model(m) { const same = m && mod && m.F === mod.F; mod = m; if (!same) modelUp(); ask(); }, show(v) { showing = v; ask(); }, front() { yaw = 0; pitch = 0.42; zoom = 1; ask(); }, moving(v) { busy = v; ask(); }, info: () => ({ scale, w: cv.width, h: cv.height }) };
}
