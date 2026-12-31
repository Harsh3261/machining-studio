// Checker for turned parts. It gets the finished text, the tool list, the stock and the shape, and shares no code with the planner or the post.
// Distances in mm, r = radius, z along the spindle, zero at the finished front face, minus toward the chuck.
const HYP = Math.hypot, TAU = 2 * Math.PI;
const HOME = { z: 300, r: 150 }; // where the turret is taken to be after a home move, seen from the part zero

// ---------- 1. read the text the way a control does ----------
export function readTurn(text, o = {}) {
  const dialect = o.control || 'fanuc', lines = text.split(/\r?\n/), moves = [], bad = [], log = [];
  const S = { motion: null, unit: null, dia: dialect !== 'linuxcnc', abs: dialect === 'linuxcnc' ? null : true, per: null, wcs: null, tool: 0, off: 0, css: null, s: 0, clamp: null, spin: 0, f: null, cool: false, z: null, r: null, lenOn: dialect !== 'linuxcnc', next: 0, comp: false, ended: false };
  const err = (n, code, msg) => bad.push({ n: n + 1, code, msg }), U = () => S.unit === 20 ? 25.4 : 1;
  const blocks = lines.map((raw, n) => {
    const s = raw.replace(/\([^)]*\)/g, ' ').replace(/;.*/, '').trim(); if (!s || s === '%') return { n, w: [], raw };
    const w = [], rest = s.replace(/([A-Z])\s*([-+]?\d*\.?\d*)/g, (_, k, v) => { w.push({ k, t: v, v: v === '' || v === '-' ? NaN : +v }); return ''; }).trim();
    if (rest) err(n, 'text', `"${rest.slice(0, 12)}" cannot be read`); return { n, w, raw };
  });
  const has = (b, k) => b.w.find(q => q.k === k), val = (b, k) => { const q = has(b, k); return q ? q.v : undefined; }, gs = b => b.w.filter(q => q.k === 'G').map(q => q.v), ms = b => b.w.filter(q => q.k === 'M').map(q => q.v);
  const point = (b, from) => { // where the block asks the programmed point to go
    const p = { ...from }, X = val(b, 'X'), Z = val(b, 'Z'), Uw = val(b, 'U'), Ww = val(b, 'W'), h = S.dia ? 0.5 : 1;
    if (S.abs === false) { if (X !== undefined) p.r += X * h * U(); if (Z !== undefined) p.z += Z * U(); } else { if (X !== undefined) p.r = X * h * U(); if (Z !== undefined) p.z = Z * U(); }
    if (dialect !== 'linuxcnc') { if (Uw !== undefined) p.r += Uw * h * U(); if (Ww !== undefined) p.z += Ww * U(); } return p;
  };
  const push = (n, g, to, more = {}) => {
    const from = { z: S.z, r: S.r }; if (HYP(to.z - from.z, to.r - from.r) < 1e-7 && g !== 33) { S.z = to.z; S.r = to.r; return; }
    if (g > 0) {
      if (!S.spin) err(n, 'spindle', 'The tool cuts and the spindle is not running'); if (!S.f && g !== 33) err(n, 'feed', 'The tool cuts and no feed was given'); if (S.per !== 'rev') err(n, 'feedmode', 'Feed per turn (G99) is not switched on'); if (S.css && !S.clamp) err(n, 'clamp', 'Constant surface speed without a speed limit (G50 S)');
    }
    if (!S.tool) err(n, 'tool', 'Motion with no tool called'); if (!S.lenOn || S.off !== S.tool) err(n, 'offset', S.off ? `Tool ${S.tool} runs with offset ${S.off}` : `Tool ${S.tool} runs without its offset`); if (S.unit === null) err(n, 'unit', 'Motion before G20 or G21'); if (S.wcs === null) err(n, 'wcs', 'Motion before a work offset'); if (S.abs === null) err(n, 'abs', 'Motion before G90');
    moves.push({ n: n + 1, g, a: from, b: { z: to.z, r: to.r }, f: S.f, css: S.css, s: S.s, clamp: S.clamp, spin: S.spin, tool: S.tool, ...more }); S.z = to.z; S.r = to.r;
  };
  const arcOf = (n, b, from, to, g) => {
    const I = (val(b, 'I') || 0) * U(), K = (val(b, 'K') || 0) * U(), R = val(b, 'R'); if (R !== undefined && !has(b, 'I') && !has(b, 'K')) { err(n, 'arc', 'Arc written with R; use I and K'); return null; }
    const c = { z: from.z + K, r: from.r + I }, r1 = HYP(from.z - c.z, from.r - c.r), r2 = HYP(to.z - c.z, to.r - c.r); if (Math.abs(r1 - r2) > 0.004) err(n, 'arc', `The arc misses its end by ${Math.abs(r1 - r2).toFixed(3)} mm`);
    const a0 = Math.atan2(from.r - c.r, from.z - c.z); let d = Math.atan2(to.r - c.r, to.z - c.z) - a0; if (g === 3) { while (d <= 1e-9) d += TAU; } else while (d >= -1e-9) d -= TAU; if (Math.abs(d) > Math.PI + 0.01) err(n, 'arc', 'An arc over half a circle'); return { c, rad: r1, a0, d };
  };
  // the blocks between P and Q, worked out from a start point
  const shape = (n, p, q) => {
    const i = blocks.findIndex(b => val(b, 'N') === p), j = blocks.findIndex(b => val(b, 'N') === q); if (i < 0 || j < i) { err(n, 'cycle', `Blocks N${p} to N${q} are not there`); return null; }
    let at = { z: S.z, r: S.r }, g = null; const out = []; for (let k = i; k <= j; k++) { const b = blocks[k]; for (const v of gs(b)) if (v <= 3) g = v; const to = point(b, at); if (!['X', 'Z', 'U', 'W'].some(w => has(b, w))) continue; const F = val(b, 'F'), arc = g > 1 ? arcOf(b.n, b, at, to, g) : null; out.push({ g, a: at, b: to, arc, f: F !== undefined ? F * U() : null, n: b.n }); at = to; }
    if (out[0] && has(blocks[i], 'Z')) err(n, 'cycle', 'The first block of the shape may move X only'); for (const s of out.slice(1)) if (s.b.r < s.a.r - 1e-6 || s.b.z > s.a.z + 1e-6) err(s.n, 'cycle', 'The shape turns back; G71 type I cannot do that'); return { list: out, end: j };
  };
  const cutAt = (list, r) => { for (const s of list) if (s.g && r >= s.a.r - 1e-9 && r <= s.b.r + 1e-9 && s.b.r - s.a.r > 1e-9) { if (!s.arc) return s.a.z + (s.b.z - s.a.z) * (r - s.a.r) / (s.b.r - s.a.r); const h = Math.sqrt(Math.max(0, s.arc.rad ** 2 - (r - s.arc.c.r) ** 2)), m = (s.a.z + s.b.z) / 2, u = s.arc.c.z + h, v = s.arc.c.z - h; return Math.abs(u - m) < Math.abs(v - m) ? u : v; } return null; };
  const rough = (n, P, Q, uw, ww, depth, lift, f) => { // G71, outside, type I
    const sh = shape(n, P, Q); if (!sh) return; const s0 = { z: S.z, r: S.r }, lr = uw / 2, mv = p => ({ z: p.z + ww, r: p.r + lr }), L = sh.list.map(s => ({ ...s, a: mv(s.a), b: mv(s.b), arc: s.arc && { ...s.arc, c: mv(s.arc.c) } })), fin = L.at(-1).b.z, low = L[0].b.r, keep = S.f; S.f = f ?? S.f; if (!(depth > 0)) { err(n, 'cycle', 'G71 without a depth of cut'); return; }
    for (let r = s0.r - depth; r > low + 1e-6; r -= depth) { const h = cutAt(L.slice(1), r), z = h === null ? fin : h; if (z >= s0.z - 0.05) break; push(n, 0, { z: s0.z, r }, { cyc: 'G71' }); push(n, 1, { z, r }, { cyc: 'G71' }); push(n, 1, { z: z + lift, r: r + lift }, { cyc: 'G71' }); push(n, 0, { z: s0.z, r: r + lift }, { cyc: 'G71' }); }
    push(n, 0, { z: s0.z, r: low }, { cyc: 'G71' }); for (const s of L.slice(1)) push(n, s.g, s.b, { cyc: 'G71', arc: s.arc }); push(n, 1, { z: S.z, r: s0.r }, { cyc: 'G71' }); push(n, 0, s0, { cyc: 'G71' }); S.f = keep ?? S.f; return sh.end;
  };
  const thread = (n, m, to, k, d1, dmin, last, spring, f, ang) => {
    const s0 = { z: S.z, r: S.r }, major = to.r + k, half = Math.tan(ang / 2 * Math.PI / 180), D = []; if (!(k > 0 && d1 > 0 && f > 0)) { err(n, 'thread', 'G76 without height, first depth or lead'); return; }
    for (let i = 1, d = 0; i < 200; i++) { let t = d1 * Math.sqrt(i); if (t - d < dmin) t = d + dmin; if (t >= k - last - 1e-6) { D.push(k - last); break; } D.push(t); d = t; } for (let i = 0; i < Math.max(1, m); i++) D.push(k); S.f = f;
    for (const d of D) { const z = s0.z - d * half; push(n, 0, { z, r: s0.r }, { cyc: 'G76' }); push(n, 0, { z, r: major - d }, { cyc: 'G76' }); push(n, 33, { z: to.z, r: major - d }, { cyc: 'G76', lead: f }); push(n, 0, { z: to.z, r: s0.r }, { cyc: 'G76' }); } push(n, 0, s0, { cyc: 'G76' });
  };
  const pend = {}; let skip = -1;
  for (const b of blocks) {
    if (b.n <= skip || !b.w.length) continue; if (S.ended) { err(b.n, 'end', 'Text after the end of the program'); break; }
    if (b.w.length === 1 && b.w[0].k === 'O') continue; const G = gs(b), M = ms(b), n = b.n;
    for (const q of b.w) if (Number.isNaN(q.v)) err(n, 'text', `${q.k} has no number`); else if ('XZUWIKF'.includes(q.k) && !q.t.includes('.') && dialect !== 'linuxcnc') err(n, 'decimal', `${q.k}${q.t} has no decimal point; some controls read it 1000 times smaller`);
    if (dialect === 'linuxcnc') for (const q of b.w) if (q.k === 'U' || q.k === 'W') err(n, 'dialect', `${q.k} is not used on this control`);
    for (const v of G) {
      if (v === 20 || v === 21) { if (S.unit !== null && S.unit !== v) err(n, 'unit', 'The unit changes inside the program'); S.unit = v; if (o.unit && (v === 20 ? 'in' : 'mm') !== o.unit) err(n, 'unit', `The job is in ${o.unit} and the program says G${v}`); }
      else if (v === 40) S.comp = false; else if (v === 41 || v === 42) { S.comp = true; err(n, 'comp', 'Nose compensation in the control is not used by this app'); }
      else if (v >= 54 && v <= 59) { S.wcs = v; if (o.wcs && `G${v}` !== o.wcs) err(n, 'wcs', `The job uses ${o.wcs} and the program says G${v}`); }
      else if (v === 96) S.css = true; else if (v === 97) S.css = false; else if (v === 99 && dialect !== 'linuxcnc') S.per = 'rev'; else if (v === 98 && dialect !== 'linuxcnc') S.per = 'min'; else if (v === 95 && dialect === 'linuxcnc') S.per = 'rev'; else if (v === 94 && dialect === 'linuxcnc') S.per = 'min';
      else if (v === 7 && dialect === 'linuxcnc') S.dia = true; else if (v === 8 && dialect === 'linuxcnc') S.dia = false; else if (v === 90 && dialect === 'linuxcnc') S.abs = true; else if (v === 91 && dialect === 'linuxcnc') S.abs = false;
      else if (v === 43 && dialect === 'linuxcnc') { S.lenOn = true; S.off = val(b, 'H') ?? S.tool; } else if (v === 49 && dialect === 'linuxcnc') { S.lenOn = false; S.off = 0; }
      else if (v === 90 || v === 92 || v === 94) err(n, 'dialect', `G${v} is a cutting cycle on this control`);
      else if (![0, 1, 2, 3, 4, 18, 28, 32, 33, 50, 53, 64, 70, 71, 74, 76, 80, 83, 91.1].includes(v)) err(n, 'code', `G${v} is not known to the checker`);
    }
    for (const v of M) if (![0, 1, 3, 4, 5, 6, 8, 9, 30].includes(v)) err(n, 'code', `M${v} is not known to the checker. Builder codes need the machine's own manual`);
    const T = has(b, 'T'); if (T) {
      const far = S.z !== null && (S.z < 20 || S.r < (o.barR || 0) + 20); if (S.z !== null && far) err(n, 'index', 'The turret turns close to the part');
      if (dialect === 'linuxcnc') S.next = T.v; else { if (T.t.length !== 4) err(n, 'tool', `T${T.t} should have four digits`); S.tool = Math.floor(T.v / 100); S.off = T.v % 100; if (!S.off) err(n, 'offset', `T${T.t} calls no offset`); log.push({ n: n + 1, tool: S.tool }); }
    }
    if (M.includes(6)) { S.tool = S.next; S.lenOn = false; S.off = 0; log.push({ n: n + 1, tool: S.tool }); }
    const SW = val(b, 'S'); if (SW !== undefined && !G.includes(50)) { S.s = S.css ? SW * (S.unit === 20 ? 0.3048 : 1) : SW; if (S.css && dialect === 'linuxcnc') S.clamp = val(b, 'D') ?? null; }
    if (M.includes(3)) S.spin = 1; if (M.includes(4)) S.spin = -1; if (M.includes(5) || M.includes(30)) S.spin = 0; if (M.includes(8)) S.cool = true; if (M.includes(9)) S.cool = false;
    if (G.includes(50)) { if (SW === undefined) err(n, 'code', 'G50 without S would move the zero point'); else S.clamp = SW; continue; }
    if (G.includes(28) || G.includes(53)) { const toX = has(b, 'U') || has(b, 'X'), toZ = has(b, 'W') || has(b, 'Z'); if (G.includes(28) && ((has(b, 'X') || has(b, 'Z')))) err(n, 'home', 'G28 with X or Z passes through that point first'); const p = { z: toZ ? HOME.z : S.z, r: toX ? HOME.r : S.r }; if (S.z !== null && S.r !== null && p.z !== null && p.r !== null && S.tool) { moves.push({ n: n + 1, g: 0, a: { z: S.z, r: S.r }, b: p, tool: S.tool, home: true }); } S.z = p.z; S.r = p.r; continue; }
    if (M.includes(30)) { if (S.z !== null && S.z < HOME.z - 1) err(n, 'end', 'The program ends with the tool near the part'); S.ended = true; continue; }
    const F = val(b, 'F'); const cycle = G.find(v => [70, 71, 74, 76, 83].includes(v));
    if (cycle !== undefined && dialect === 'linuxcnc') { err(n, 'dialect', `G${cycle} is written differently on this control`); continue; }
    if (cycle === 71) { if (has(b, 'P')) { const D = dialect === 'haas' ? val(b, 'D') * U() : pend.d, e = dialect === 'haas' ? 0.5 : pend.e, end = rough(n, val(b, 'P'), val(b, 'Q'), (val(b, 'U') || 0) * U(), (val(b, 'W') || 0) * U(), D, e, F !== undefined ? F * U() : null); if (end) skip = end; } else { if (dialect === 'haas') err(n, 'dialect', 'A two-line G71 on a one-line control'); pend.d = val(b, 'U') * U(); pend.e = (val(b, 'R') || 0) * U(); } continue; }
    if (cycle === 70) { const sh = shape(n, val(b, 'P'), val(b, 'Q')), s0 = { z: S.z, r: S.r }; if (sh) { for (const s of sh.list) { if (s.f) S.f = s.f; push(n, s.g, s.b, { cyc: 'G70', arc: s.arc, src: s.n + 1 }); } push(n, 0, { z: S.z, r: s0.r }, { cyc: 'G70' }); push(n, 0, s0, { cyc: 'G70' }); } continue; }
    if (cycle === 74) { if (has(b, 'Z')) { if (F !== undefined) S.f = F * U(); const zb = val(b, 'Z') * U(), q = val(b, 'Q') / (S.unit === 20 ? 10000 : 1000) * U(), e = pend.r || 0, s0 = { z: S.z, r: S.r }; if (has(b, 'Q') && has(b, 'Q').t.includes('.')) err(n, 'cycle', 'Q in G74 is a whole number of thousandths'); if (!(q > 0.05)) { err(n, 'cycle', 'G74 with no usable peck'); continue; } for (let z = s0.z; z > zb + 1e-9;) { z = Math.max(zb, z - q); push(n, 1, { z, r: s0.r }, { cyc: 'G74' }); if (z > zb + 1e-9) push(n, 0, { z: z + e, r: s0.r }, { cyc: 'G74' }); } push(n, 0, s0, { cyc: 'G74' }); } else pend.r = (val(b, 'R') || 0) * U(); continue; }
    if (cycle === 83) { if (F !== undefined) S.f = F * U(); const zb = val(b, 'Z') * U(), R = (val(b, 'R') ?? S.z / U()) * U(), q = (val(b, 'Q') || 0) * U(); if (S.z !== R) push(n, 0, { z: R, r: S.r }, { cyc: 'G83' }); if (!(q > 0)) { err(n, 'cycle', 'G83 without a peck'); continue; } for (let z = R; z > zb + 1e-9;) { if (z < R) push(n, 0, { z: z + 0.5, r: S.r }, { cyc: 'G83' }); z = Math.max(zb, z - q); push(n, 1, { z, r: S.r }, { cyc: 'G83' }); push(n, 0, { z: R, r: S.r }, { cyc: 'G83' }); } continue; }
    if (cycle === 76) { if (has(b, 'X')) { if (dialect === 'haas') { err(n, 'dialect', 'G76 here follows the machine settings; not checked'); continue; } const u = (S.unit === 20 ? 10000 : 1000), to = point(b, { z: S.z, r: S.r }); if (!pend.m) { err(n, 'thread', 'The first line of G76 is missing'); continue; } thread(n, Math.floor(pend.m / 10000), to, val(b, 'P') / u * U(), val(b, 'Q') / u * U(), pend.q / u * U(), (pend.l || 0) * U(), 0, F * U(), pend.m % 100); } else { pend.m = val(b, 'P'); pend.q = val(b, 'Q'); pend.l = val(b, 'R'); } continue; }
    for (const v of G) if ([0, 1, 2, 3, 32, 33].includes(v)) S.motion = v === 32 ? 33 : v;
    if (!['X', 'Z', 'U', 'W'].some(k => has(b, k))) { if (F !== undefined) S.f = F * U(); continue; } if (S.motion === null) { err(n, 'code', 'A place with no G0 or G1 before it'); continue; }
    if (S.motion === 33) { const lead = (dialect === 'linuxcnc' ? val(b, 'K') : F) * U(); if (!(lead > 0)) err(n, 'thread', 'A thread pass without a lead'); if (S.css) err(n, 'thread', 'A thread pass at constant surface speed'); push(n, 33, point(b, { z: S.z, r: S.r }), { lead }); continue; }
    if (F !== undefined) S.f = F * U(); if (S.z === null || S.r === null) { S.z ??= HOME.z; S.r ??= HOME.r; }
    const from = { z: S.z, r: S.r }, to = point(b, from); push(n, S.motion, to, S.motion > 1 ? { arc: arcOf(n, b, from, to, S.motion) } : {});
  }
  if (!S.ended) err(lines.length - 1, 'end', 'No M30 at the end'); moves.forEach((m, i) => { m.i = i; }); return { moves, bad, log, lines: lines.length };
}

// ---------- 2. shapes of the tools, as how low they reach at each distance from the programmed point ----------
export function envelope(T) {
  if (T.kind === 'turn') { const t = T.trail * Math.PI / 180, n = T.nose, u1 = n + n * Math.sin(t), h1 = n - n * Math.cos(t), L = T.ic * 0.9; return { from: 0, to: 32, cut: L * Math.cos(t), at: u => u < 0 ? 1e9 : u <= u1 ? n - Math.sqrt(Math.max(0, n * n - (u - n) ** 2)) : u <= L * Math.cos(t) ? h1 + (u - u1) * Math.tan(t) : Math.max(h1 + (L * Math.cos(t) - u1) * Math.tan(t), 0) + 1.5 }; }
  if (T.kind === 'groove') return { from: -1, to: 30, cut: T.w, at: u => u >= 0 && u <= T.w ? 0 : T.reach };
  if (T.kind === 'thread') { const s = 1 / Math.tan(T.angle / 2 * Math.PI / 180); return { from: -T.left, to: 28, cut: T.right, at: u => u >= -T.left && u <= T.right ? Math.abs(u) * s : u < -T.left ? 1e9 : T.back }; }
  if (T.kind === 'bore') { const t = T.trail * Math.PI / 180, n = T.nose, u1 = n + n * Math.sin(t), h1 = n - n * Math.cos(t), L = T.ic * 0.9; return { inside: true, from: 0, to: T.reach, cut: L * Math.cos(t), at: u => u < 0 ? 1e9 : u <= u1 ? n - Math.sqrt(Math.max(0, n * n - (u - n) ** 2)) : u <= L * Math.cos(t) ? h1 + (u - u1) * Math.tan(t) : T.f1 - T.bar / 2 + 0.2, back: T.f1 + T.bar / 2 }; }
  return null;
}

// ---------- 3. the shape to hold against ----------
function outline(def) { // fine points along a shape
  const Q = [{ ...def.start }]; let a = def.start; for (const s of def.pieces) { const b = s.to; if (!s.c) Q.push(b); else { const R = HYP(a.z - s.c.z, a.r - s.c.r), a0 = Math.atan2(a.r - s.c.r, a.z - s.c.z); let d = Math.atan2(b.r - s.c.r, b.z - s.c.z) - a0; if (s.ccw) while (d <= 0) d += TAU; else while (d >= 0) d -= TAU; const n = Math.max(4, Math.ceil(Math.abs(d) / Math.acos(1 - Math.min(0.5, 0.0005 / R)) / 2)); for (let i = 1; i <= n; i++) Q.push({ z: s.c.z + R * Math.cos(a0 + d * i / n), r: s.c.r + R * Math.sin(a0 + d * i / n) }); } a = b; } return Q;
}
const levelOf = (Q, z, pick, none) => { let v = none; for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], lo = Math.min(a.z, b.z), hi = Math.max(a.z, b.z); if (z < lo - 1e-9 || z > hi + 1e-9) continue; v = hi - lo < 1e-9 ? pick(v, a.r, b.r) : pick(v, a.r + (b.r - a.r) * (z - a.z) / (b.z - a.z)); } return v; };
const toLine = (p, a, b) => { const dz = b.z - a.z, dr = b.r - a.r, l = dz * dz + dr * dr; let t = l ? ((p.z - a.z) * dz + (p.r - a.r) * dr) / l : 0; t = Math.max(0, Math.min(1, t)); return HYP(p.z - a.z - t * dz, p.r - a.r - t * dr); };

// ---------- 4. run it ----------
export function simTurn(R, job, o = {}) {
  const { part, stock } = job, dz = o.dz || 0.02, zMin = stock.jaw - 6, zMax = stock.z0 + 2, N = Math.ceil((zMax - zMin) / dz), outer = new Float64Array(N), inner = new Float64Array(N), zOf = i => zMin + (i + 0.5) * dz; for (let i = 0; i < N; i++) outer[i] = zOf(i) <= stock.z0 ? stock.r : 0;
  const tools = new Map(Object.values(job.tools).map(t => [t.t, t])), env = new Map([...tools].map(([k, t]) => [k, envelope(t)])), hits = [], times = new Map(), maxRpm = { v: 0 }, OD = outline(part.od), ID = outline(part.id), wall = { worst: 0, n: 0 }, ext = { z0: 1e9, z1: -1e9, r1: 0 }; let vol = 0, freed = false, path = 0;
  const hit = (n, kind, msg) => { if (!hits.some(h => h.n === n && h.kind === kind)) hits.push({ n, kind, msg }); }, M = o.machine?.lathe || {}, rap = { x: (M.rapidX || 20) * 1000, z: (M.rapidZ || 20) * 1000 };
  const at = (m, t) => m.arc ? { z: m.arc.c.z + m.arc.rad * Math.cos(m.arc.a0 + m.arc.d * t), r: m.arc.c.r + m.arc.rad * Math.sin(m.arc.a0 + m.arc.d * t) } : { z: m.a.z + (m.b.z - m.a.z) * t, r: m.a.r + (m.b.r - m.a.r) * t };
  const place = (m, T, E, p, full = true) => { // the tool stands at p. full: with its holder
    if (T.kind === 'drill') { const tl = T.d / 2 / Math.tan(T.angle / 2 * Math.PI / 180), i0 = Math.max(0, Math.floor((p.z - zMin) / dz)); for (let i = i0; i < N; i++) { const u = zOf(i) - p.z; if (u < 0) continue; const h = u < tl ? T.d / 2 * u / tl : T.d / 2; if (outer[i] > 0 && inner[i] < Math.min(h, outer[i]) - 1e-9) { if (!m.g) { if (h - inner[i] > 0.02) hit(m.n, 'rapid', 'A rapid move drives the drill into metal'); } else { vol += Math.PI * (h * h - inner[i] ** 2) * dz; inner[i] = h; } } } if (Math.abs(p.r) > 1e-6 && p.z < stock.z0) hit(m.n, 'centre', 'The drill is not on the centre line'); return; }
    const i0 = Math.max(0, Math.ceil((p.z + E.from - zMin) / dz - 0.5)), i1 = Math.min(N - 1, Math.floor((p.z + (full ? E.to : E.cut) - zMin) / dz - 0.5)); for (let i = i0; i <= i1; i++) { if (outer[i] <= inner[i]) continue; const u = zOf(i) - p.z, h = E.at(u); if (h > 1e8) continue;
      if (!E.inside) { const low = Math.max(0, p.r + h); if (low >= outer[i] - 1e-9) continue; const over = outer[i] - low; if (!m.g) { if (over > 0.02) hit(m.n, 'rapid', 'A rapid move goes through metal'); continue; } if (u > E.cut + dz || (T.kind === 'groove' && (u < -dz))) { if (over > 0.02) hit(m.n, 'holder', `The holder of tool ${T.t} touches the part`); continue; } vol += Math.PI * (outer[i] ** 2 - Math.max(low, inner[i]) ** 2) * dz; outer[i] = low <= inner[i] ? 0 : low; if (outer[i] === 0) inner[i] = 0; }
      else { const high = p.r - h; if (full && E.back - p.r > inner[i] + 0.001) hit(m.n, 'bar', 'The boring bar touches the far side of the hole'); if (high <= inner[i] + 1e-9) continue; const over = high - inner[i]; if (!m.g) { if (over > 0.02) hit(m.n, 'rapid', 'A rapid move goes through metal in the bore'); continue; } if (u > E.cut + dz) { if (over > 0.02) hit(m.n, 'holder', `The bar of tool ${T.t} touches the bore`); continue; } vol += Math.PI * (Math.min(high, outer[i]) ** 2 - inner[i] ** 2) * dz; inner[i] = Math.min(high, outer[i]); } }
    if (!E.inside && p.z + E.from < stock.jaw && p.r < stock.jawR) hit(m.n, 'jaw', 'The tool runs into the chuck jaws'); if (E.inside && p.z < zMin) hit(m.n, 'jaw', 'The bar reaches into the chuck');
  };
  const cutList = R.moves; let done = 0; for (const m of cutList) {
    const T = tools.get(m.tool); if (!T) { hit(m.n, 'tool', `Tool ${m.tool} is not in the tool list`); continue; } if (m.g === 33 ? T.kind !== 'thread' : m.g && (T.kind === 'thread' || (m.cyc === 'G74' || m.cyc === 'G83') !== (T.kind === 'drill') && T.kind === 'drill' && Math.abs(m.b.r) > 1e-6)) hit(m.n, 'tool', m.g === 33 ? `Tool ${T.t} (${T.name}) is asked to cut a thread` : `Tool ${T.t} (${T.name}) is asked to turn`); const E = env.get(m.tool), L = m.arc ? Math.abs(m.arc.d) * m.arc.rad : HYP(m.b.z - m.a.z, m.b.r - m.a.r); let t = 0;
    if (!m.g) { t = Math.max(Math.abs(m.b.r - m.a.r) / rap.x, Math.abs(m.b.z - m.a.z) / rap.z); }
    else if (m.g === 33) t = L / (m.lead * m.s); else { path += L; const k = Math.max(1, Math.ceil(L / 2)); for (let i = 0; i < k; i++) { const r = Math.max(0.05, Math.abs(at(m, (i + 0.5) / k).r)), rpm = m.css ? Math.min(1000 * m.s / (TAU * r), m.clamp || 1e9) : m.s; maxRpm.v = Math.max(maxRpm.v, rpm); t += L / k / (rpm * (m.f || 1)); } }
    if (m.g && !m.css) maxRpm.v = Math.max(maxRpm.v, m.s); const q = times.get(m.tool) || { cut: 0, rapid: 0 }; q[m.g ? 'cut' : 'rapid'] += t; times.set(m.tool, q);
    if (m.g === 33) { const s = m.b.z < m.a.z ? -1 : 1; for (let z = m.a.z; s < 0 ? z >= m.b.z - 1e-9 : z <= m.b.z + 1e-9; z += s * m.lead) { place(m, T, E, { z, r: m.a.r }); o.tick?.(m, (z - m.a.z) / (m.b.z - m.a.z), { z, r: m.a.r }, outer, inner); } place({ ...m }, T, { ...E, cut: E.cut }, { z: m.b.z, r: m.a.r }); }
    else { const n = Math.max(1, Math.ceil(L / (m.g ? dz : 0.1))), near = Math.min(m.a.z, m.b.z) < zMax + 2 && Math.min(m.a.r, m.b.r) < Math.max(stock.r + 40, stock.jawR + 1); const every = m.g ? Math.max(1, Math.round(0.2 / dz)) : 1; if (near) for (let i = 0; i <= n; i++) { const p = at(m, i / n); place(m, T, E, p, i === n || i % every === 0); o.tick?.(m, i / n, p, outer, inner); } }
    // exact wall check: the middle of the nose stays its radius away from the finished shape
    if (m.g && m.g !== 33 && T.nose && (T.kind === 'turn' || T.kind === 'bore')) { const side = T.kind === 'turn' ? 1 : -1, shp = side > 0 ? OD : ID, n = Math.max(1, Math.ceil(L / 0.05)); for (let i = 0; i <= n; i++) { const p = at(m, i / n), c = { z: p.z + T.nose, r: p.r + side * T.nose }; if (c.z > T.nose + 0.5 || c.z < -part.length) continue; let d = 1e9; for (let j = 1; j < shp.length; j++) d = Math.min(d, toLine(c, shp[j - 1], shp[j])); const lev = levelOf(shp, Math.min(0, c.z), side > 0 ? Math.max : Math.min, side > 0 ? 0 : 1e9), inside = c.z <= 0 && (side > 0 ? c.r < lev : c.r > lev), bite = inside ? T.nose + d : T.nose - d; if (bite > wall.worst) { wall.worst = bite; wall.n = m.n; } } }
    if (m.g) { ext.z0 = Math.min(ext.z0, m.b.z); ext.z1 = Math.max(ext.z1, m.b.z); ext.r1 = Math.max(ext.r1, m.b.r); } done++; o.step?.(m, done, outer, inner);
  }
  // parted?
  const sl = i => outer[i] <= inner[i]; let gap = -1; for (let i = Math.floor((-part.length - zMin) / dz); i > 0; i--) if (sl(i)) { gap = i; break; } freed = gap > 0 && zOf(gap) > stock.jaw;
  // against the drawing. One cell to either side may belong to a step
  const thr = part.thread, g = { deep: 0, at: null, rest: 0, restAt: null }, final = z => { let r = levelOf(OD, z, Math.max, 0); for (const q of part.grooves) if (z < q.z0 && z > q.z1) r = Math.min(r, q.d / 2); return r; }; const steps = [...part.od.pieces.map((q, i) => [i ? part.od.pieces[i - 1].to : part.od.start, q.to, 1]), ...part.id.pieces.map((q, i) => [i ? part.id.pieces[i - 1].to : part.id.start, q.to, -1])].filter(q => Math.abs(q[0].z - q[1].z) < 1e-9), rc = part.cornerMax || 0, may = (z, side) => { let v = 0; for (const [a, , d] of steps) { const u = z - a.z; if (d === side && u > -dz && u < rc) v = Math.max(v, rc - Math.sqrt(Math.max(0, rc * rc - (rc - Math.max(0, u - dz)) ** 2))); } return v; }; const near = (f, z, pick) => pick(f(z - dz), f(z), f(z + dz));
  for (let i = 0; i < N; i++) { const z = zOf(i); if (z > -dz || z < -part.length + dz) continue; const inThr = z < thr.z0 && z > thr.z1 - thr.pitch, lo = near(final, z, Math.min), hi = near(final, z, Math.max), il = z2 => levelOf(ID, z2, Math.min, 1e9), iLo = near(il, z, Math.min), iHi = near(il, z, Math.max); const mark = (v, k, w) => { if (v > g[k]) { g[k] = v; g[w] = z; } };
    if (!inThr) { mark(lo - outer[i], 'deep', 'at'); mark(outer[i] - hi - may(z, 1), 'rest', 'restAt'); } mark(inner[i] - iHi, 'deep', 'at'); mark(iLo - inner[i] - may(z, -1), 'rest', 'restAt'); }
  let root = 1e9; for (let i = 0; i < N; i++) { const z = zOf(i); if (z < thr.z0 - thr.pitch && z > thr.z1 + thr.pitch) root = Math.min(root, outer[i]); }
  const lead = R.moves.find(m => m.g === 33)?.lead ?? null, total = [...times.values()].reduce((s, q) => s + q.cut + q.rapid, 0);
  return { outer, inner, dz, zMin, N, hits, wall, gouge: g.deep, gougeAt: g.at, rest: g.rest, restAt: g.restAt, freed, vol, times, total, path, maxRpm: maxRpm.v, ext, thread: { root: root * 2, lead } };
}

// ---------- 5. the verdict ----------
export function judgeTurn(text, job, o = {}) {
  const R = readTurn(text, { control: o.control, unit: o.unit, wcs: 'G54', barR: job.stock.r }), S = simTurn(R, job, o), M = o.machine, out = [], add = (id, title, ok, msg, n) => out.push({ id, title, ok, msg, n }); const by = c => R.bad.filter(b => c.includes(b.code)), first = L => L.length ? `Line ${L[0].n}: ${L[0].msg}${L.length > 1 ? ` (and ${L.length - 1} more)` : ''}` : '';
  const grp = (id, title, codes, fine) => { const L = by(codes); add(id, title, !L.length, first(L) || fine, L[0]?.n); };
  grp('read', 'Every word is understood', ['text', 'code', 'dialect', 'decimal', 'cycle', 'arc', 'end', 'home', 'comp'], `${R.lines} lines read, no unknown code`); grp('modes', 'Units, zero and modes are set', ['unit', 'wcs', 'abs', 'feedmode'], 'Set before the first move'); grp('spindle', 'Spindle and speed limit', ['spindle', 'clamp', 'feed'], 'Running with a limit at every cut'); grp('tools', 'Each tool uses its own offset', ['tool', 'offset', 'index'], `${new Set(R.log.map(l => l.tool)).size} tools, turret turns only at home`);
  const called = new Set(R.log.map(l => l.tool)), idle = Object.values(job.tools).filter(t => !called.has(t.t)); if (idle.length) { const c = out.at(-1); c.ok = false; c.msg = `Tool ${idle[0].t} is on the tool list and never called`; }
  const H = k => S.hits.filter(h => k.includes(h.kind)), h1 = H(['rapid']), h2 = H(['holder', 'bar', 'jaw', 'centre', 'tool']); add('rapid', 'No rapid move through metal', !h1.length, first(h1) || 'Checked every 0.1 mm', h1[0]?.n); add('crash', 'Holder, bar and jaws stay clear', !h2.length, first(h2) || 'Checked with simple holder shapes', h2[0]?.n);
  add('wall', 'Walls: exact check', S.wall.worst <= 0.01, S.wall.worst > 0.01 ? `Line ${S.wall.n}: cuts ${S.wall.worst.toFixed(3)} mm into the shape` : `Closest ${S.wall.worst.toFixed(4)} mm inside the shape, limit 0.010`, S.wall.n); add('shape', 'Result matches the shape', S.gouge <= 0.03 && S.rest <= 0.06, S.gouge > 0.03 ? `${S.gouge.toFixed(3)} mm too deep at Z${S.gougeAt.toFixed(1)}` : S.rest > 0.06 ? `${S.rest.toFixed(3)} mm left at Z${S.restAt.toFixed(1)}` : `Within ${Math.max(S.gouge, S.rest).toFixed(3)} mm on a ${S.dz} mm grid`);
  const t = job.part.thread, want = t.d - 2 * 0.61343 * t.pitch; const td = Math.abs(S.thread.root - want), tl = S.thread.lead === null ? 9 : Math.abs(S.thread.lead - t.pitch); add('thread', `Thread ${t.name}`, td < 0.05 && tl < 1e-4, S.thread.lead === null ? 'No thread was cut' : tl >= 1e-4 ? `Lead ${S.thread.lead.toFixed(3)} instead of ${t.pitch}` : `Root ${S.thread.root.toFixed(3)} mm, wanted ${want.toFixed(3)}; lead ${t.pitch}`); add('free', 'The part is cut off', S.freed, S.freed ? 'It comes free' : 'It is still joined to the bar');
  const cuts = R.moves.filter(m => m.g && m.g !== 33), feeds = cuts.filter(m => { const T = Object.values(job.tools).find(q => q.t === m.tool), lim = T && (T.fMax || (T.kind === 'groove' ? 0.2 : T.kind === 'drill' ? 0.4 : T.nose ? 0.6 * T.nose : 0.5)); return m.f > lim + 1e-9; }); add('feed', 'Feed suits the tool', !feeds.length, feeds.length ? `Line ${feeds[0].n}: ${feeds[0].f} mm per turn is too much for tool ${feeds[0].tool}` : 'No feed over 0.6 of the nose radius', feeds[0]?.n);
  if (M?.lathe) { const l = M.lathe, no = []; if (l.rpm && S.maxRpm > l.rpm + 1) no.push(`needs ${Math.round(S.maxRpm)} rpm, the spindle stops at ${l.rpm}`); if (l.barMm && job.part.bar > l.barMm) no.push(`the ${job.part.bar} mm bar does not go through its ${l.barMm} mm spindle, so it would need a cut blank`); if (l.maxTurnDiaMm && job.part.bar > l.maxTurnDiaMm) no.push('larger than the turning diameter'); if (l.maxTurnLenMm && job.part.length > l.maxTurnLenMm) no.push('longer than the turning length'); if (l.stations && Math.max(...R.log.map(q => q.tool), 0) > l.stations) no.push(`uses station ${Math.max(...R.log.map(q => q.tool))} of ${l.stations}`); const sh = Math.max(...Object.values(job.tools).map(t => t.shank || 0)), br = Math.max(...Object.values(job.tools).map(t => t.bar || 0)); if (l.odShankMm && sh > l.odShankMm) no.push(`${sh} mm tool shanks, the turret takes ${l.odShankMm} mm`); if (l.boreBarMm && br > l.boreBarMm) no.push(`${br} mm boring bar, the turret takes ${l.boreBarMm} mm`); add('machine', `${no.length ? 'Does not fit' : 'Fits'} ${M.model}`, !no.length, no.length ? no.join('; ') : `Highest speed ${Math.round(S.maxRpm)} rpm`); }
  return { ok: out.every(c => c.ok), checks: out, read: R, sim: S };
}
