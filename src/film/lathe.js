// Reads a turning program (Fanuc type, G-code system A) into tool paths of the programmed point { z, r } in mm.
// side: -1 when the part lies toward Z minus (main spindle), +1 when it lies toward Z plus (sub-spindle).
import { offsetPath } from '../geom.js';
import { unread } from './known.js';
import { blocks, guessUnit } from './read.js';

const D2 = (a, b) => Math.hypot(a.z - b.z, a.r - b.r);
export const HOME = side => ({ z: -side * 230, r: 150 });
// points along an arc or a line
export function poly(start, pieces, step = 0.12) {
  const P = [start]; let a = start;
  for (const s of pieces) {
    if (!s.c) P.push(s.to); else {
      const R = Math.hypot(a.z - s.c.z, a.r - s.c.r), a0 = Math.atan2(a.r - s.c.r, a.z - s.c.z); let d = Math.atan2(s.to.r - s.c.r, s.to.z - s.c.z) - a0;
      if (s.ccw && d <= 1e-9) d += 2 * Math.PI; if (!s.ccw && d >= -1e-9) d -= 2 * Math.PI; const n = Math.max(2, Math.ceil(Math.abs(d) / step));
      for (let k = 1; k < n; k++) P.push({ z: s.c.z + R * Math.cos(a0 + d * k / n), r: s.c.r + R * Math.sin(a0 + d * k / n) }); P.push(s.to);
    } a = s.to;
  } return P;
}
// moves joined end to end; a corner with ,R or ,C is rounded or cut off
function blend(M) {
  const out = []; let from = M[0].a;
  for (let i = 0; i < M.length; i++) {
    const m = M[i], q = M[i + 1]; let to = m.b;
    if ((m.rnd || m.chf) && q && !m.c && !q.c) {
      const la = D2(from, m.b), lb = D2(m.b, q.b), u = { z: (from.z - m.b.z) / la, r: (from.r - m.b.r) / la }, v = { z: (q.b.z - m.b.z) / lb, r: (q.b.r - m.b.r) / lb }, th = Math.acos(Math.max(-1, Math.min(1, u.z * v.z + u.r * v.r)));
      if (la > 1e-9 && lb > 1e-9 && Math.PI - th > 1e-4 && th > 1e-4) {
        const t = Math.min(m.chf || m.rnd / Math.tan(th / 2), la, lb), p1 = { z: m.b.z + u.z * t, r: m.b.r + u.r * t }, p2 = { z: m.b.z + v.z * t, r: m.b.r + v.r * t };
        out.push({ to: p1 }); if (m.chf) out.push({ to: p2 }); else { const R = t * Math.tan(th / 2), w = { z: u.z + v.z, r: u.r + v.r }, l = Math.hypot(w.z, w.r), k = R / Math.sin(th / 2) / l; out.push({ to: p2, c: { z: m.b.z + w.z * k, r: m.b.r + w.r * k }, ccw: u.z * v.r - u.r * v.z < 0 }); }
        from = p2; continue;
      }
    }
    out.push(m.c ? { to, c: m.c, ccw: m.ccw } : { to }); from = to;
  }
  return out.filter((s, i) => D2(s.to, i ? out[i - 1].to : M[0].a) > 1e-7);
}

export function readLathe(text, { side = -1, unit, logic } = {}) {
  const src = blocks(text, logic), { B, seen } = src, u = unit || guessUnit(src), K0 = u === 'in' ? 25.4 : 1, home = HOME(side), ops = [], flags = []; const flag = (n, k, x = {}) => flags.push({ n, k, ...x });
  let K = K0; const has1 = g => B.find(b => b.G?.includes(g)), both = has1(20) && has1(21); if (both) flag(has1(seen.unit === 'in' ? 21 : 20).n, 'units'); for (const [n, k] of seen.writes) if (k >= 2000 && k < 3000 || k >= 5201 && k < 5400 || k >= 7000) flag(n, 'g10', { v: k });
  // G90 alone, beside G0 to G3, or G91 anywhere: G-code system B, where these mean places and steps, and the single cycles are G77, G78 and G79
  const wds = b => ['X', 'Z', 'U', 'W'].some(c => b.o[c] !== undefined), sysB = B.find(b => b.G?.includes(91) || b.G?.includes(90) && (!wds(b) || b.G.some(g => g >= 0 && g <= 3))); if (sysB) { flag(sysB.n, 'sysb'); for (const b of B) if (b.G?.length && !b.sysB) { b.sysB = true; b.G = b.G.map(g => ({ 90: 90.9, 91: 91.9, 94: 98, 95: 99, 98: 98.9, 99: 99.9, 77: 90, 78: 92, 79: 94, 92: 50 })[g] ?? g); } }
  for (const b of B) if (b.lost !== undefined) flag(b.n, 'macro', { P: b.lost }); const S = { g: 0, z: home.z, r: home.r, y: 0, c: 0, comp: 0, f: 0, s: 0, css: false, max: 0, permin: false, cyc: null, g71: null, g76: null, box: null, polar: null, cyl: null, cf: false, abs: true, bare: null, cor: null }; const cAxis = B.some(b => b.G.some(g => [7.1, 107, 12.1, 112].includes(g)) || Number.isFinite(b.o.H) || Number.isFinite(b.o.C) && !['X', 'Z', 'U', 'W'].some(c => Number.isFinite(b.o[c]))); let op = null, pend = [], tail = [], ended = 0;
  const num = b => k => Number.isFinite(b.o[k]) ? b.o[k] : undefined;
  // where a block goes: X and U are diameters, W and U are steps, ,A is an angle from Z plus
  const target = (b, p) => { const v = num(b), t = { z: p.z, r: p.r }; if (!S.abs) { if (v('X') !== undefined) t.r += v('X') * K / 2; if (v('Z') !== undefined) t.z += v('Z') * K; return t; } if (v('X') !== undefined) t.r = v('X') * K / 2; if (v('U') !== undefined) t.r += v('U') * K / 2; if (v('Z') !== undefined) t.z = v('Z') * K; if (v('W') !== undefined) t.z += v('W') * K;
    if (v(',A') !== undefined) { const a = Math.tan(v(',A') * Math.PI / 180), hasR = v('X') !== undefined || v('U') !== undefined; if (hasR && Math.abs(a) > 1e-9) t.z = p.z + (t.r - p.r) / a; else t.r = p.r + (t.z - p.z) * a; } return t; };
  const piece = (b, g, p) => { const v = num(b), q = target(b, p), m = { k: g === 0 ? 'rapid' : 'feed', n: b.n, a: { ...p }, b: q, f: S.f, s: S.s, css: S.css, max: S.max, permin: S.permin, comp: S.comp };
    if (g === 2 || g === 3) { let c = null; const IK = v('I') !== undefined || v('K') !== undefined; if (IK && v('R') !== undefined) flag(b.n, 'arcboth'); if (IK && v('R') === undefined) c = { z: p.z + (v('K') || 0) * K, r: p.r + (v('I') || 0) * K }; else if (v('R') !== undefined) { const R = Math.abs(v('R')) * K, dz = q.z - p.z, dr = q.r - p.r, d = Math.hypot(dz, dr), h = Math.sqrt(Math.max(0, R * R - d * d / 4)), s = (g === 3) === (v('R') > 0) ? 1 : -1; if (d > 1e-9) c = { z: (p.z + q.z) / 2 - dr / d * h * s, r: (p.r + q.r) / 2 + dz / d * h * s }; if (d > 2 * R + 0.02) flag(b.n, 'arc'); } if (c) { m.c = c; m.ccw = g === 3; const d = Math.abs(D2(p, c) - D2(q, c)); if (d > 0.03) flag(b.n, 'arcend', { d }); }
    if (!m.c && (v('R') !== undefined || D2(q, p) > 1e-9) && !S.box) flag(b.n, 'noarc', { g, r: v('R') !== undefined }); }
    else if (g === 1) { if (v(',R')) m.rnd = v(',R') * K; if (v(',C')) m.chf = v(',C') * K; // the same without a comma: K after a move in X, I after one in Z, or R and C
      const x = v('X') !== undefined || v('U') !== undefined, z = v('Z') !== undefined || v('W') !== undefined; if (x !== z) { const e = x ? 'K' : 'I', w = v(e) || v('R') || (isBreak(b) ? v('C') : 0); if (w && !m.rnd && !m.chf) { if (v('R') && !v(e)) m.rnd = Math.abs(w) * K; else m.chf = Math.abs(w) * K; flag(b.n, 'break', { w: v(e) ? e : v('R') ? 'R' : 'C' }); } } else if (x && v('R')) flag(b.n, 'corner', { w: 'R' }); } if (S.cor !== null && (g !== 1 || m.c)) flag(S.cor, 'corner', { w: 'R' }); S.cor = m.rnd || m.chf ? b.n : null; return m; };
  // C beside one of X and Z, in a program that never turns the spindle to an angle: a chamfer
  const isBreak = b => !cAxis && Number.isFinite(b.o.C) && ['X', 'U'].some(c => Number.isFinite(b.o[c])) !== ['Z', 'W'].some(c => Number.isFinite(b.o[c]));
  const put = m => { op?.seg.push(m); S.z = m.b.z; S.r = m.b.r; };
  const go = (k, n, b, x) => put({ k, n, a: { z: S.z, r: S.r }, b, f: S.f, s: S.s, css: S.css, max: S.max, permin: S.permin, comp: 0, ...x });
  // a thread without a lead: a guess keeps the picture going, and it is said
  const lead = (b, f) => { if (f > 0) return f * K; flag(b.n, 'nolead'); return 1.5; };
  // the profile between two N numbers, for G70, G71 and G72
  const lineN = (N, from) => { for (let k = from; k < B.length; k++) if (B[k].o.N === N) return k; for (let k = from; k >= 0; k--) if (B[k].o.N === N) return k; return -1; }; let here = 0;
  const profile = (P, Q, p, comp) => { const i = lineN(P, here), j = i < 0 ? -1 : lineN(Q, i); if (i < 0 || j < i) return null; let g = 0, at = { ...p }; const M = []; for (let k = i; k <= j; k++) { const b = B[k]; for (const q of b.G) { if (q >= 0 && q <= 3) g = q; if (q === 41) comp = -1; if (q === 42) comp = 1; if (q === 40) comp = 0; } if (num(b)('F') !== undefined) S.pf = b.o.F * K; if (['X', 'Z', 'U', 'W'].some(c => num(b)(c) !== undefined)) { const m = piece(b, g, at); m.comp = comp; if (S.pf) m.f = S.pf; M.push(m); at = m.b; } } S.cor = null; return { M, end: j }; };

  let stop = false; for (let i = 0; i < B.length; i++) {
    if (stop) break; here = i; const b = B[i], v = num(b), has = g => b.G.includes(g); if (b.jump || b.set !== undefined) { continue; }
    if (!b.code || b.code === '%') { pend.push(...b.notes); continue; }
    if (both) { if (has(20)) K = 25.4; if (has(21)) K = 1; } if (has(90.9)) S.abs = true; if (has(91.9)) S.abs = false;
    if (v('T') !== undefined && v('T') > 0 && v('T') === Math.round(v('T'))) {
      const few = v('T') < 100, T = few ? v('T') : Math.floor(v('T') / 100), off = few ? T : v('T') % 100; if (few) flag(b.n, 'tshort', { T }); S.bare = off ? null : T; pend.push(...b.notes);
      if (off) { if (S.comp) flag(b.n, 'compon'); if (off % 100 !== T % 100) flag(b.n, 'offset', { T, off }); op = { T, off, n: b.n, notes: pend, seg: [], live: false, side }; ops.push(op); S.cyc = null; S.box = null; } pend = [];
    } else pend.push(...b.notes);
    if (op && b.notes.length && !op.seg.length) { op.notes = [...new Set([...op.notes, ...b.notes])]; pend = []; } if (b.M.includes(0) || b.M.includes(1)) pend = [];
    if (has(50) || (has(92) && v('S') !== undefined)) { if (v('S') !== undefined) S.max = v('S'); if (wds(b) && v('S') === undefined) flag(b.n, 'zero92', { g: b.sysB ? 92 : 50 }); continue; } if (v('S') !== undefined) S.s = v('S') * (1);
    if (has(96)) S.css = true; if (has(97)) S.css = false; if (has(98)) S.permin = true; if (has(99)) S.permin = false;
    if (has(40)) S.comp = 0; if (has(41)) S.comp = -1; if (has(42)) S.comp = 1; if (has(10)) flag(b.n, 'g10', { L: v('L') }); if (has(10) || has(4) || has(65)) { if (has(65)) flag(b.n, 'macro', { P: v('P') }); continue; }
    if (v('F') !== undefined && !has(71) && !has(72) && !has(76) && !has(32) && !has(92)) S.f = v('F') * K;
    for (const c of ['X', 'Z', 'U', 'W', 'Y']) if (b.t[c] !== undefined && /^[+-]?\d+$/.test(b.t[c]) && b.o[c] !== 0) flag(b.n, 'point', { w: c + b.t[c] });
    if (v('Y') !== undefined && op) op.live = true;
    if (has(28) || has(30) || has(53)) { const x = v('U') !== undefined || v('X') !== undefined, z = v('W') !== undefined || v('Z') !== undefined; S.cyc = null; S.box = null; if (!has(53) && (x || z)) { /* to the place in the line first, and home from there */ const q = target(b, S), w = ['X', 'Z'].filter(c => v(c) !== undefined && S.abs); if (w.length && (q.r < S.r - 1e-6 || side * (q.z - S.z) > 1e-6)) flag(b.n, 'via', { w: w.map(c => c + v(c)).join(' ') }); if (op && (S.z !== home.z || S.r !== home.r) && D2(q, S) > 1e-9) go('rapid', b.n, q); } if (op && (x || z) && (S.z !== home.z || S.r !== home.r)) { const d = Math.min(x ? Math.abs(home.r - S.r) : 1e9, z ? Math.abs(home.z - S.z) : 1e9); if (x && z) go('home', b.n, { z: S.z - side * d, r: S.r + d }); go('home', b.n, { z: z ? home.z : S.z, r: x ? home.r : S.r }); } if (v('Y') !== undefined || v('V') !== undefined) S.y = 0; if (b.M.some(m => m === 2 || m === 30)) { ended = b.n; break; } continue; }
    if (b.M.some(m => m === 2 || m === 30 || m === 99)) { ended = b.n; if (!wds(b)) break; stop = true; /* a move in the last line still runs */ }
    if (wds(b) && (S.bare !== null || !op) && (b.G.some(g => g >= 1 && g <= 3 || g >= 70 && g <= 94 && g !== 80) || S.g > 0 && !b.G.includes(0))) { flag(b.n, op || S.bare !== null ? 'nooff' : 'notool', { T: S.bare }); const T = S.bare ?? 0; if (!op || op.T !== T) { op = { T, off: 0, n: b.n, notes: b.notes, seg: [], live: false, side }; ops.push(op); } S.bare = null; }
    if (!op) continue;
    const q = b.G.find(g => [0, 1, 2, 3].includes(g)); if (q !== undefined) { S.g = q; S.cyc = null; S.box = null; } if (has(80)) S.cyc = null;
    // ---- cycles ----
    if (has(71) || has(72)) {
      if (v('P') === undefined) { S.g71 = { d: (v('U') ?? v('W') ?? 0) * K, e: (v('R') ?? 0) * K }; continue; }
      const pr = profile(v('P'), v('Q'), S, 0); if (v('F') !== undefined) S.f = v('F') * K; if (!pr) { flag(b.n, 'profile'); continue; }
      const d = v('D') !== undefined ? v('D') * (!/\./.test(b.t.D || '') && v('D') * K > 50 ? (K === 25.4 ? 1e-4 : 1e-3) : 1) * K : S.g71?.d || 2; op.seg.push({ k: has(71) ? 'g71' : 'g72', n: b.n, a: { z: S.z, r: S.r }, b: { z: S.z, r: S.r }, prof: pr.M, d, e: S.g71?.e || 0.5, u: (v('U') ?? 0) * K / 2, w: (v('W') ?? 0) * K, f: S.f, s: S.s, css: S.css, max: S.max, permin: S.permin, comp: 0 }); if (pr.end > i) i = pr.end; continue;
    }
    if (has(73)) { // the whole shape several times, each time closer
      if (v('P') === undefined) { S.g73 = { i: (v('U') || 0) * K, k: (v('W') || 0) * K, d: Math.max(1, Math.round(v('R') || 1)) }; if (b.t.R && /^\.\d+$/.test(b.t.R)) S.g73.d = Math.max(1, Math.round(v('R') * 1000)); continue; }
      const pr = profile(v('P'), v('Q'), S, 0), c = v('D') !== undefined || v('I') !== undefined || v('K') !== undefined ? { i: (v('I') || 0) * K, k: (v('K') || 0) * K, d: Math.max(1, Math.round(v('D') || 1)) } : S.g73 || { i: 0, k: 0, d: 1 }; if (v('F') !== undefined) S.f = v('F') * K; if (!pr) { flag(b.n, 'profile'); continue; } const at = { z: S.z, r: S.r }, f = S.f;
      for (let j = 0; j < c.d; j++) { const w = c.d > 1 ? 1 - j / (c.d - 1) : 0, dr = c.i * w + (v('U') || 0) * K / 2, dz = c.k * w + (v('W') || 0) * K, off = q => ({ z: q.z + dz, r: q.r + dr }); pr.M.forEach((m, q) => put({ ...m, k: q ? m.k : 'rapid', a: q ? off(m.a) : { z: S.z, r: S.r }, b: off(m.b), c: m.c ? off(m.c) : m.c, f, comp: 0 })); go('rapid', b.n, { z: S.z, r: Math.max(at.r + dr, S.r) }); go('rapid', b.n, { z: at.z + dz, r: at.r + dr }); } go('rapid', b.n, at); if (pr.end > i) i = pr.end; continue;
    }
    if (has(70)) { const at = { z: S.z, r: S.r }, pr = profile(v('P'), v('Q'), S, S.comp); if (!pr) { flag(b.n, 'profile'); continue; } for (const m of pr.M) put({ ...m, n: m.n }); go('rapid', b.n, { z: at.z, r: S.r }); go('rapid', b.n, at); if (pr.end > i) i = pr.end; continue; }
    if (has(76)) {
      if (v('X') === undefined && v('U') === undefined && v('Z') === undefined) { S.g76 = { spring: Math.floor((v('P') || 0) / 10000) || 1, min: (v('Q') || 0) / (K === 25.4 ? 1e4 : 1e3) * K, fin: /\./.test(b.t.R || '') ? v('R') * K : (v('R') || 0) / (K === 25.4 ? 1e4 : 1e3) * K, n: b.n }; continue; }
      const t = target(b, S), one = v('K') !== undefined, h = one ? v('K') * K : (v('P') || 0) / (K === 25.4 ? 1e4 : 1e3) * K, d1 = one ? (v('D') ?? 0) * (/\./.test(b.t.D || '') ? K : K / (K === 25.4 ? 1e4 : 1e3)) : (v('Q') || 0) / (K === 25.4 ? 1e4 : 1e3) * K, c = one ? { spring: 1, min: 0, fin: 0 } : S.g76 || { spring: 1, min: 0, fin: 0 };
      if (!one && S.g76 && d1 > 0 && c.min > d1) flag(S.g76.n, 'thread', { first: d1, min: c.min, at: b.n }); op.seg.push({ k: 'g76', n: b.n, a: { z: S.z, r: S.r }, b: { z: S.z, r: S.r }, x: t.r, z: t.z, h, d1, min: c.min, fin: c.fin, spring: c.spring, dr: (one ? v('I') ?? v('R') ?? 0 : v('R') ?? 0) * K, lead: lead(b, v('F') ?? v('E')), s: S.s, comp: 0 }); continue;
    }
    if (has(74) || has(75)) { if (v('X') === undefined && v('U') === undefined && v('Z') === undefined && v('W') === undefined) { S.peck = (v('R') || 0) * K; continue; } const t = target(b, S), s0 = { z: S.z, r: S.r }, sc = K === 25.4 ? 1e-4 * K : 1e-3, step = (c, h) => h !== undefined && v(h) !== undefined ? Math.abs(v(h)) * K : Math.abs(/\./.test(b.t[c] || '') ? v(c) * K : (v(c) || 0) * sc); if (has(74)) { const p = step('P', v('P') === undefined ? 'I' : undefined) || 1e9, n = Math.max(0, Math.ceil(Math.abs(t.r - s0.r) / p - 1e-6)); for (let k = 0; k <= n; k++) { const r = s0.r + Math.sign(t.r - s0.r) * Math.min(Math.abs(t.r - s0.r), k * p); go('rapid', b.n, { z: s0.z, r }); go('feed', b.n, { z: t.z, r }); go('rapid', b.n, { z: s0.z, r }); } } else { const p = step('Q', v('Q') === undefined ? 'K' : undefined) || 1e9, n = Math.max(0, Math.ceil(Math.abs(t.z - s0.z) / p - 1e-6)); for (let k = 0; k <= n; k++) { const z = s0.z + Math.sign(t.z - s0.z) * Math.min(Math.abs(t.z - s0.z), k * p); go('rapid', b.n, { z, r: s0.r }); go('feed', b.n, { z, r: t.r }); go('rapid', b.n, { z, r: s0.r }); } } go('rapid', b.n, s0); continue; }
    const bx = b.G.find(g => g === 90 || g === 92 || g === 94), any = ['X', 'Z', 'U', 'W'].some(c => v(c) !== undefined); if (bx !== undefined) S.box = { g: bx, s: { z: S.z, r: S.r }, z: S.z, r: S.r, f: S.f, dr: 0 };
    if (S.box && any && q === undefined) { const o = S.box, t = target(b, { z: o.z, r: o.r }); o.z = t.z; o.r = t.r; if (v('F') !== undefined) o.f = v('F') * K; { const w = v('R') ?? (o.g === 94 ? v('K') : v('I')); if (w !== undefined) o.dr = w * K; } const s = o.s, F = { f: o.f }, dr = o.dr || 0; if (o.g === 92 && v('F') === undefined && (bx !== undefined || v('E') !== undefined)) o.f = lead(b, v('E')); if (o.g === 94) { go('rapid', b.n, { z: o.z + dr, r: s.r }); go('feed', b.n, { z: o.z, r: o.r }, F); go('feed', b.n, { z: s.z, r: o.r }, F); } else { go('rapid', b.n, { z: s.z, r: o.r + dr }); if (o.g === 92) op.seg.push({ k: 'thread', n: b.n, a: { z: S.z, r: S.r }, b: { z: o.z, r: o.r }, lead: o.f, s: S.s, comp: 0 }), S.z = o.z, S.r = o.r; else go('feed', b.n, { z: o.z, r: o.r }, F); go(o.g === 92 ? 'rapid' : 'feed', b.n, { z: o.z, r: s.r }, F); } go('rapid', b.n, s); continue; }
    if (has(32) || has(33)) { S.g = 32; S.lead = v('F') ?? v('E') ?? S.lead; }
    const cy = b.G.find(g => g >= 81 && g <= 89); if (cy !== undefined) S.cyc = { z: S.z, ...(S.cyc && S.cyc.g >= 87 === cy >= 87 ? S.cyc : {}), g: cy, z0: S.cyc?.z0 ?? S.z, n: b.n };
    // ---- the spindle and the driven tool move together: G12.1 on the end of the part, G7.1 round it, or C with a feed ----
    if (has(12.1) || has(112)) { S.polar = { u: S.r, v: 0, c: S.c }; op.live = true; continue; }
    if (has(13.1) || has(113)) { if (S.polar) { const { u, v: w, c } = S.polar; S.r = Math.hypot(u, w); S.c = c + Math.atan2(w, u) * 180 / Math.PI; } S.polar = null; continue; }
    if (has(7.1) || has(107)) { S.cyl = v('C') || null; S.cyl = S.cyl && S.cyl * K; op.live = true; if (S.cyl) op.radial = true; if (S.cyl && S.comp) flag(b.n, 'cylcomp'); continue; }
    if (S.polar && (any || v('C') !== undefined || v('H') !== undefined || (S.g >= 2 && (v('I') !== undefined || v('J') !== undefined)))) { const P = S.polar, u0 = P.u, v0 = P.v, z0 = S.z; if (v('X') !== undefined) P.u = v('X') * K / 2; if (v('U') !== undefined) P.u += v('U') * K / 2; if (v('C') !== undefined) P.v = v('C') * K; if (v('H') !== undefined) P.v += v('H') * K; const z = v('Z') !== undefined ? v('Z') * K : v('W') !== undefined ? S.z + v('W') * K : S.z; let c = null;
      if (S.g >= 2) { if (v('I') !== undefined || v('J') !== undefined) c = { z: u0 + (v('I') || 0) * K, r: v0 + (v('J') || 0) * K }; else if (v('R') !== undefined) { const R = Math.abs(v('R')) * K, dz = P.u - u0, dr = P.v - v0, d = Math.hypot(dz, dr), h = Math.sqrt(Math.max(0, R * R - d * d / 4)), s = (S.g === 3) === (v('R') > 0) ? 1 : -1; if (d > 1e-9) c = { z: (u0 + P.u) / 2 - dr / d * h * s, r: (v0 + P.v) / 2 + dz / d * h * s }; if (d > 2 * R + 0.02) flag(b.n, 'arc'); } }
      if (S.g > 0 && !S.f && !op.nofeed) { flag(b.n, 'nofeed'); op.nofeed = true; } op.seg.push({ k: 'polar', fast: S.g === 0, n: b.n, a: { z: z0, r: Math.hypot(u0, v0), u: u0, v: v0 }, b: { z, r: Math.hypot(P.u, P.v), u: P.u, v: P.v }, c, ccw: S.g === 3, c0: P.c, comp: S.comp, f: S.f, s: S.s, css: false, permin: S.permin }); S.z = z; S.r = Math.hypot(P.u, P.v); continue; }
    const brk = S.g === 1 && !S.cyc && !op.live && isBreak(b); if (!brk && S.g >= 1 && S.g <= 3 && !S.cyc && (v('C') !== undefined || v('H') !== undefined) && (S.cf || S.cyl || q === S.g || any || v('F') !== undefined)) { op.live = true; const c = v('C') !== undefined ? v('C') : S.c + v('H'), t = target(b, S), y = v('Y') !== undefined ? v('Y') * K : S.y; if (c !== S.c || D2(t, S) > 1e-9) op.seg.push({ k: 'cfeed', n: b.n, a: { z: S.z, r: S.r, y: S.y, c: S.c }, b: { z: t.z, r: t.r, y, c }, f: S.f, s: S.s, css: false, permin: S.permin, comp: 0 }); if (S.g > 1) flag(b.n, 'cylarc'); S.c = c; S.z = t.z; S.r = t.r; S.y = y; S.cf = true; continue; } if (any || q === 0) S.cf = false;
    // ---- driven tools: X, Y, Z with the spindle held at C ----
    if (!brk && (v('C') !== undefined || v('H') !== undefined)) { op.live = true; const c = v('C') !== undefined ? v('C') : S.c + v('H'); if (c !== S.c) { op.seg.push({ k: 'turn', n: b.n, a: { z: S.z, r: S.r, y: S.y, c: S.c }, b: { z: S.z, r: S.r, y: S.y, c }, comp: 0 }); S.c = c; } }
    if (S.cyc && (any || v('C') !== undefined || v('H') !== undefined || cy !== undefined)) { if (S.cyc.g >= 87) { // drilling from the side: X is the depth, Z the place
      const c = S.cyc, t = target({ ...b, o: { ...b.o, X: undefined, U: undefined } }, S), r0 = S.r; op.live = true; op.radial = true; if (v('X') !== undefined) c.x = v('X') * K / 2; if (v('U') !== undefined) c.x = (c.r ?? S.r) + v('U') * K / 2; if (v('R') !== undefined) c.r = r0 + v('R') * K; if (c.x === undefined) continue; const y = { y0: S.y, y1: S.y, cAng: S.c, c: S.c }; go('rapid', b.n, { z: t.z, r: r0 }, y); go('rapid', b.n, { z: t.z, r: c.r ?? r0 }, y); go(c.g === 88 ? 'tap' : 'feed', b.n, { z: t.z, r: c.x }, y); go('rapid', b.n, { z: t.z, r: r0 }, y); continue; }
      const t = target({ ...b, o: { ...b.o, Z: undefined, W: undefined } }, S), c = S.cyc; if (v('Z') !== undefined) c.z = v('Z') * K; if (v('W') !== undefined) c.z = (c.r ?? S.z) + v('W') * K; if (v('R') !== undefined) c.rz = c.z0 + v('R') * K; const r0 = c.rz ?? S.z, zi = S.z; go('rapid', b.n, { z: zi, r: t.r }, { y0: S.y, y1: S.y, c: S.c }); go('rapid', b.n, { z: r0, r: t.r }, { y0: S.y, y1: S.y, c: S.c }); go(cy === 84 || c.g === 84 ? 'tap' : 'feed', b.n, { z: c.z, r: t.r }, { y0: S.y, y1: S.y, c: S.c }); go('rapid', b.n, { z: zi, r: t.r }, { y0: S.y, y1: S.y, c: S.c }); continue; }
    if (!any && v('Y') === undefined) continue; const y1 = v('Y') !== undefined ? v('Y') * K : S.y;
    if (S.g === 32) { const t = target(b, S); op.seg.push({ k: 'thread', n: b.n, a: { z: S.z, r: S.r }, b: t, lead: lead(b, S.lead), s: S.s, comp: 0 }); S.z = t.z; S.r = t.r; continue; }
    if (S.css && !S.max && S.g > 0 && !S.told) { flag(b.n, 'nomax'); S.told = true; } if (S.g > 0 && !S.f && !op.nofeed) { flag(b.n, 'nofeed'); op.nofeed = true; }
    const m = piece(b, S.g, S); m.y0 = S.y; m.y1 = y1; m.c0 = S.c; m.c = m.c; m.cAng = S.c; S.y = y1; put(m);
  }
  // messages after an operator stop, such as "T0303: 1.000/1.002"
  B.forEach((b, i) => b.notes.forEach(s => { const m = /^T\s*(\d{1,4})\s*[:=\-]\s*(\d*\.?\d+)\s*\/\s*(\d*\.?\d+)/i.exec(s); if (m) { const t = +m[1]; tail.push({ n: b.n, T: t > 99 ? Math.floor(t / 100) : t, lo: Math.min(+m[2], +m[3]) * K, hi: Math.max(+m[2], +m[3]) * K, text: s }); } const c = /CHANGE\s+TOOL\s+(\d+)/i.exec(s); if (c) { const near = B.slice(i, i + 4).flatMap(q => q.notes).slice(1).find(q => /\d{4,}/.test(q)) || ''; flags.push({ n: b.n, k: 'change', T: +c[1], part: /\d{4,}/.exec(near)?.[0] || '' }); } }));
  if (seen.after) flag(seen.after, 'after', { ended: ended || seen.end }); for (const w of unread(src.B, 'lathe', ended)) flag(w.at[0], 'unread', w); const ax = src.B.filter(b => ['A', 'B', 'E'].some(c => Number.isFinite(b.o[c])) && !b.G.some(g => g === 76 || g === 65)).map(b => b.n); if (ax.length) flag(ax[0], 'axis', { at: ax });
  return { ops: ops.filter(o => o.seg.length), flags, sizes: tail, unit: u, said: seen.unit, side, K: K0, ended, B, skips: seen.skips, lines: src.L, seen, home, notes: B.filter(b => b.notes.length).slice(0, 12).flatMap(b => b.notes) };
}

// every step of an operation as polylines of the programmed point, with the cycles worked out
export function expand(op, tool, side) {
  let endPolar = null; const out = [], add = (k, n, p, x = {}) => { if (p.length > 1) out.push({ k, n, p, ...x }); }, fe = m => ({ f: m.f, s: m.s, css: m.css, max: m.max, permin: m.permin }); let at = null; const M = op.seg;
  for (let i = 0; i < M.length; i++) {
    const m = M[i];
    if (m.k === 'feed' && !op.live) {
      let j = i; while (M[j + 1]?.k === 'feed' && M[j + 1].comp === m.comp) j++; const ch = M.slice(i, j + 1);
      const nR = tool.compR ?? tool.nose; if (m.comp && ch.length > 1 && nR) { const body = ch.slice(1); let w; try { w = offsetPath(body[0].a, blend(body), nR, m.comp); } catch { w = null; op.tight = m.n; }
        if (w) { const c = tool.compC || tool.cen, s = p => ({ z: p.z - c[0] * nR, r: p.r - c[1] * nR }), P = poly(w.start, w.pieces).map(s); add('feed', ch[0].n, [at || m.a, P[0]], fe(m)); let k = 0, rest = body.map(q => ({ n: q.n, e: q.b })); // give each stretch the line it came from
            const cut = []; let from = 0; rest.forEach((q, qi) => { let best = from, bd = 1e9; if (qi === rest.length - 1) best = P.length - 1; else for (let t = from; t < P.length; t++) { const d = D2({ z: P[t].z + c[0] * nR, r: P[t].r + c[1] * nR }, q.e); if (d < bd - 1e-9) { bd = d; best = t; } } if (best > from) cut.push([q, P.slice(from, best + 1), body[qi]]); from = Math.max(from, best); }); for (const [q, p, b] of cut) add('feed', q.n, p, fe(b)); at = P.at(-1); i = j; continue; } }
      let from = m.a; const pc = []; const W = blend(ch); // keep the line of each piece: pieces follow the order of the moves
      let k = 0; for (const s of W) { while (k < ch.length - 1 && D2(s.to, ch[k].b) > 1e-6 && past(ch, k, s.to)) k++; pc.push([k, s]); if (D2(s.to, ch[k].b) < 1e-6 && k < ch.length - 1) k++; }
      from = at && D2(at, m.a) < 3 ? at : m.a; for (const [q, s] of pc) { add('feed', ch[q].n, poly(from, [s]), fe(ch[q])); from = s.to; } at = from; i = j; continue;
    }
    if (m.k === 'g71' || m.k === 'g72') { rough(m); at = m.b; continue; }
    if (m.k === 'g76') { const inside = m.x > m.a.r, sg = inside ? 1 : -1, top = m.x - sg * m.h, L = [], goal = m.h - m.fin; let d = 0, k = 1; while (d < goal - 1e-6 && L.length < 60) { d = Math.min(goal, Math.max(m.d1 * Math.sqrt(k++), d + Math.max(m.min, 0.01))); L.push(d); } for (let q = 0; q < Math.max(1, m.spring); q++) L.push(m.h);
      for (const q of L) { const r = top + sg * q; add('rapid', m.n, [m.a, { z: m.a.z, r: r + (m.dr || 0) }]); out.push({ k: 'thread', n: m.n, p: [{ z: m.a.z, r: r + (m.dr || 0) }, { z: m.z, r }], lead: m.lead, s: m.s, inside }); add('rapid', m.n, [{ z: m.z, r }, { z: m.z, r: m.a.r }]); add('rapid', m.n, [{ z: m.z, r: m.a.r }, m.a]); } at = m.a; continue; }
    if (m.k === 'thread') { out.push({ k: 'thread', n: m.n, p: [m.a, m.b], lead: m.lead, s: m.s, inside: M.some(q => q.b.r < m.a.r - 0.05 && q.k === 'rapid') }); at = m.b; continue; }
    if (m.k === 'turn') { out.push({ k: 'turn', n: m.n, p: [m.a, m.b], c0: m.a.c, c1: m.b.c, y: m.a.y }); at = m.b; continue; }
    if (m.k === 'polar') { let j = i; while (!m.fast && M[j + 1]?.k === 'polar' && !M[j + 1].fast && M[j + 1].comp === m.comp) j++; const ch = M.slice(i, j + 1), nR = tool.compR ?? (tool.d || 0) / 2; let Q = null; if (m.comp && nR && ch.length > 1) try { const w = offsetPath({ z: ch[0].b.u, r: ch[0].b.v }, ch.slice(1).filter(q => Math.hypot(q.b.u - q.a.u, q.b.v - q.a.v) > 1e-7).map(q => ({ to: { z: q.b.u, r: q.b.v }, ...(q.c ? { c: q.c, ccw: q.ccw } : {}) })), nR, m.comp); Q = round(w.start, w.pieces); } catch { op.tight = m.n; }
      if (Q) { const from = m.a, z = m.b.z; [[from.u, from.v], ...Q].reduce((a, q, k) => { const g = ch[Math.min(ch.length - 1, k <= 1 ? 0 : 1 + Math.floor((k - 1) / Q.length * (ch.length - 1)))]; chord(g, a, q, k <= 1 ? from.z : z, z); return q; }); endPolar = Q.at(-1); }
      else for (const q of ch) { const P = q.c ? round({ z: q.a.u, r: q.a.v }, [{ to: { z: q.b.u, r: q.b.v }, c: q.c, ccw: q.ccw }]) : [endPolar || [q.a.u, q.a.v], [q.b.u, q.b.v]]; endPolar = null; P.reduce((a, e, k) => { chord(q, a, e, q.a.z + (q.b.z - q.a.z) * (k - 1) / (P.length - 1), q.a.z + (q.b.z - q.a.z) * k / (P.length - 1)); return e; }); } at = ch.at(-1).b; i = j; continue; }
    if (m.k === 'cfeed') { const { a, b } = m, dc = b.c - a.c, far = Math.max(1, Math.hypot(Math.max(a.r, b.r), a.y)), k = Math.max(1, Math.min(240, Math.ceil(Math.abs(dc) / (tool.axis === 'x' ? 5 : 114.6 * Math.acos(1 - Math.min(0.5, 0.04 / far)))))); for (let e = 0; e < k; e++) { const p = f => ({ z: a.z + (b.z - a.z) * f, r: a.r + (b.r - a.r) * f }), y = f => a.y + (b.y - a.y) * f, A = p(e / k), B = p((e + 1) / k), c0 = a.c + dc * e / k, c1 = a.c + dc * (e + 1) / k; if (tool.axis === 'x') out.push({ k: 'feed', n: m.n, p: [A, B], y0: y(e / k), y1: y((e + 1) / k), cAng: (c0 + c1) / 2, c0, c1, len: Math.hypot(D2(A, B), (A.r + B.r) / 2 * (c1 - c0) * Math.PI / 180), ...fe(m) }); else { const g = (P, yy, c) => { const w = (c - a.c) * Math.PI / 180; const l = Math.hypot(P.r, yy) || 1, o = c === a.c || c === b.c || Math.abs(dc) < 1e-9 ? 1 : 1 + 0.02 / l; return [(P.r * Math.cos(w) + yy * Math.sin(w)) * o, (-P.r * Math.sin(w) + yy * Math.cos(w)) * o]; }, U = g(A, y(e / k), c0), V = g(B, y((e + 1) / k), c1); out.push({ k: 'feed', n: m.n, p: [{ z: A.z, r: U[0] }, { z: B.z, r: V[0] }], y0: U[1], y1: V[1], cAng: a.c, show: [A.r, y(e / k), c0, B.r, y((e + 1) / k), c1], ...fe(m) }); } } at = { z: b.z, r: b.r }; continue; }
    if (op.live) { out.push({ k: m.k === 'home' ? 'home' : m.k, n: m.n, p: [at || m.a, m.b], y0: m.y0 ?? 0, y1: m.y1 ?? 0, cAng: m.cAng ?? m.c ?? 0, ...fe(m) }); at = m.b; continue; }
    add(m.k, m.n, [at && D2(at, m.a) < 3 ? at : m.a, m.b], fe(m)); at = m.b;
  }
  return out;
  // arcs as short straight pieces, laid so that they run 0.02 mm to either side of the true line at most
  function round(from, pcs) { const L = [[from.z, from.r]]; let a = from; for (const s of pcs) { if (s.c) { const R = Math.hypot(a.z - s.c.z, a.r - s.c.r), a0 = Math.atan2(a.r - s.c.r, a.z - s.c.z); let d = Math.atan2(s.to.r - s.c.r, s.to.z - s.c.z) - a0; if (s.ccw && d <= 1e-9) d += 2 * Math.PI; if (!s.ccw && d >= -1e-9) d -= 2 * Math.PI; const n = Math.max(2, Math.ceil(Math.abs(d) / (2 * Math.acos(1 - Math.min(0.5, 0.04 / Math.max(R, 0.1)))))); for (let k = 1; k < n; k++) L.push([s.c.z + (R + 0.02) * Math.cos(a0 + d * k / n), s.c.r + (R + 0.02) * Math.sin(a0 + d * k / n)]); } L.push([s.to.z, s.to.r]); a = s.to; } return L; }
  // a straight piece on the end of the part, made by turning the spindle and moving X: kept in the part's frame, with what the machine does beside it
  function chord(m, a, b, z0, z1) { if (Math.hypot(b[0] - a[0], b[1] - a[1], z1 - z0) < 1e-9) return; const ang = p => Math.atan2(p[1], p[0]) * 180 / Math.PI, L = [], N = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(1.5, Math.min(Math.hypot(...a), Math.hypot(...b)) * 0.25))); let was = Math.hypot(...a) < 1e-6 ? ang(b) : ang(a); for (let k = 0; k <= Math.min(N, 40); k++) { const f = k / Math.min(N, 40), p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; let c = Math.hypot(...p) < 1e-6 ? was : ang(p); c += 360 * Math.round((was - c) / 360); was = c; L.push([Math.hypot(...p), 0, m.c0 + c]); } out.push({ k: m.fast ? 'rapid' : 'feed', n: m.n, p: [{ z: z0, r: a[0] }, { z: z1, r: b[0] }], y0: -a[1], y1: -b[1], cAng: m.c0, path: L, ...fe(m) }); }
  function past(ch, k, p) { const a = ch[k].a, b = ch[k].b, t = ((p.z - a.z) * (b.z - a.z) + (p.r - a.r) * (b.r - a.r)) / (D2(a, b) ** 2 || 1); const off = Math.abs((b.z - a.z) * (p.r - a.r) - (b.r - a.r) * (p.z - a.z)) / (D2(a, b) || 1); return t > 1 + 1e-6 || off > 1e-6; }
  function rough(m) {
    const P = poly(m.prof[0].a, blend(m.prof)).slice(1).map(p => ({ z: p.z + m.w, r: p.r + m.u })), inside = m.u < 0 || Math.max(...P.slice(0, -1).map(p => p.r)) > m.a.r + 1e-6, sg = inside ? 1 : -1, F = fe(m), n = m.n, s = m.a;
    if (m.k === 'g71') {
      const Rs = P.slice(0, inside ? -1 : undefined).map(p => p.r), lim = inside ? Math.max(...Rs) : Math.min(...Rs); let r = s.r, pos = s;
      // where a level first meets the profile, going toward the chuck
      const meet = lv => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], fa = sg * (a.r - lv), fb = sg * (b.r - lv); if (fa >= 0 && fb < 0) return a.z + (b.z - a.z) * (fa / (fa - fb || 1)); } return P.at(-1).z; };
      for (let g = 0; g < 400; g++) { r += sg * m.d; if (sg * (r - lim) >= -1e-6) break; const z = meet(r); if (side * (z - s.z) <= 1e-3) continue; add('rapid', n, [pos, { z: s.z, r }]); add('feed', n, [{ z: s.z, r }, { z, r }], F); const e = { z: z - side * m.e, r: r - sg * m.e }; add('rapid', n, [{ z, r }, e]); pos = { z: s.z, r: e.r }; add('rapid', n, [e, pos]); }
      const e = P.at(-1), out1 = inside ? { z: s.z, r: e.r } : { z: e.z, r: s.r }; add('rapid', n, [pos, { z: s.z, r: P[0].r }]); add('feed', n, [{ z: s.z, r: P[0].r }, ...P], F); add('rapid', n, [e, out1]); add('rapid', n, [out1, s]); return;
    }
    const Zs = P.map(p => p.z), lim = side > 0 ? Math.max(...Zs) : Math.min(...Zs); let z = s.z, pos = s; const meet = lv => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if ((a.z - lv) * (b.z - lv) <= 0 && Math.abs(a.z - b.z) > 1e-9) return a.r + (b.r - a.r) * (lv - a.z) / (b.z - a.z); } return null; };
    for (let g = 0; g < 400; g++) { z += side * m.d; if (side * (lim - z) <= 1e-6) break; const r = meet(z); if (r === null || sg * (r - s.r) <= 1e-3) continue; add('rapid', n, [pos, { z, r: s.r }]); add('feed', n, [{ z, r: s.r }, { z, r }], F); pos = { z: z - side * m.e, r: s.r }; add('rapid', n, [{ z, r }, { z: z - side * m.e, r: r - sg * m.e }]); add('rapid', n, [{ z: z - side * m.e, r: r - sg * m.e }, pos]); }
    add('rapid', n, [pos, { z: P[0].z, r: s.r }]); add('feed', n, [{ z: P[0].z, r: s.r }, ...P], F); add('rapid', n, [P.at(-1), { z: s.z, r: P.at(-1).r }]); add('rapid', n, [{ z: s.z, r: P.at(-1).r }, s]);
  }
}
