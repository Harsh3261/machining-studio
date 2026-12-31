// Reads a milling program (Fanuc type) with an indexed A axis into straight moves of the tool tip, in mm.
import { offsetPath } from '../geom.js';
import { blocks, guessUnit } from './read.js';
const CYC = { 73: 'drill', 74: 'tap', 76: 'drill', 81: 'drill', 82: 'drill', 83: 'drill', 84: 'tap', 85: 'drill', 86: 'drill', 87: 'drill', 88: 'drill', 89: 'drill' }, UP = 400;

export function readMill(text, { unit, dia = {} } = {}) {
  const src = blocks(text), { B, seen } = src, u = unit || guessUnit(src), K = u === 'in' ? 25.4 : 1, moves = [], flags = [], tools = new Map(), flag = (n, k, x = {}) => flags.push({ n, k, ...x });
  const S = { g: 0, x: 0, y: 0, z: UP, wcs: 54, a: 0, T: null, next: null, abs: true, f: 0, s: 0, cyc: null, ret: 98, comp: 0, d: null, home: true, len: false }; let run = null, ended = 0, near = [], wait = null;
  const tool = () => { if (!tools.has(S.T)) tools.set(S.T, { t: S.T, n: 0, notes: [], uses: new Set(), wcs: new Set(), ang: new Set() }); return tools.get(S.T); };
  const line = (k, n, p, q, x) => { if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-9) return; moves.push({ k, n, T: S.T, w: S.wcs, a: S.a, p: p.slice(), q: q.slice(), f: S.f, s: S.s, ...x }); };
  const to = (k, n, q, x) => { line(k, n, [S.x, S.y, S.z], q, x); [S.x, S.y, S.z] = q; };
  const flush = () => { // cutter radius offset: the whole contour is needed before it can be shifted
    const c = run; run = null; if (!c || !c.m.length) return; const R = (dia[c.T] ?? 0) / 2; if (!R) flag(c.m[0].n, 'nodia', { T: c.T }); const start = { z: c.m[0].p[0], r: c.m[0].p[1] }, pcs = c.m.slice(1).filter(m => Math.hypot(m.q[0] - m.p[0], m.q[1] - m.p[1]) > 1e-7).map(m => ({ to: { z: m.q[0], r: m.q[1] }, ...(m.c ? { c: { z: m.c[0], r: m.c[1] }, ccw: m.ccw } : {}), n: m.n, z: m.q[2] })); let P = null, z = c.m[0].q[2];
    if (R && pcs.length) try { const w = offsetPath({ z: c.m[0].q[0], r: c.m[0].q[1] }, pcs, R, c.side === 42 ? 1 : -1); P = [w.start]; let a = w.start; for (const s of w.pieces) { P.push(...arc(a, s)); a = s.to; } } catch { flag(c.m[0].n, 'tight'); }
    if (!P) { for (const m of c.m) for (const q of m.c ? arcN(m) : [m.q]) line('feed', m.n, [S.x, S.y, S.z], q), [S.x, S.y, S.z] = q; return; }
    let at = [start.z, start.r, c.m[0].p[2]]; const n0 = c.m[0].n, per = P.length; P.forEach((p, i) => { const q = [p.z, p.r, z]; line('feed', pcs[Math.min(pcs.length - 1, Math.floor(i / per * pcs.length))]?.n ?? n0, at, q); at = q; }); [S.x, S.y, S.z] = at; };
  const arc = (a, s) => { if (!s.c) return [s.to]; const R = Math.hypot(a.z - s.c.z, a.r - s.c.r), a0 = Math.atan2(a.r - s.c.r, a.z - s.c.z); let d = Math.atan2(s.to.r - s.c.r, s.to.z - s.c.z) - a0; if (s.ccw && d <= 1e-7) d += 2 * Math.PI; if (!s.ccw && d >= -1e-7) d -= 2 * Math.PI; const n = Math.max(2, Math.ceil(Math.abs(d) / Math.min(0.35, 2 * Math.acos(Math.max(0.5, 1 - 0.04 / Math.max(R, 0.05)))))); return Array.from({ length: n }, (_, k) => k === n - 1 ? s.to : { z: s.c.z + R * Math.cos(a0 + d * (k + 1) / n), r: s.c.r + R * Math.sin(a0 + d * (k + 1) / n) }); };
  const arcN = m => { const L = arc({ z: m.p[0], r: m.p[1] }, { to: { z: m.q[0], r: m.q[1] }, c: { z: m.c[0], r: m.c[1] }, ccw: m.ccw }); return L.map((p, i) => [p.z, p.r, m.p[2] + (m.q[2] - m.p[2]) * (i + 1) / L.length]); };
  for (const b of B) {
    const v = c => Number.isFinite(b.o[c]) ? b.o[c] : undefined, has = g => b.G.includes(g), n = b.n; if (b.notes.length) near = [...near, ...b.notes].slice(-4); if (b.jump || b.set !== undefined || !b.code || b.code === '%') continue;
    if (has(90)) S.abs = true; if (has(91)) S.abs = false; if (has(98)) S.ret = 98; if (has(99)) S.ret = 99; for (const g of b.G) if (g >= 54 && g < 60) { if (run) flush(); S.wcs = g; }
    if (v('S') !== undefined) S.s = v('S'); if (v('F') !== undefined) S.f = v('F') * K; if (v('T') !== undefined) S.next = v('T');
    if (b.M.includes(6)) { if (run) flush(); if (S.next !== null) S.T = S.next; S.cyc = null; S.z = UP; S.home = true; const t = tool(); t.n ||= n; t.called = [...near]; near = b.notes.slice(); }
    if (S.T === null && (v('X') !== undefined || v('Z') !== undefined) && !has(28)) { S.T = S.next ?? 1; tool().n = n; }
    if (S.T !== null && b.notes.length) { const t = tool(); if (t.notes.length < 6) t.notes.push(...b.notes); if (has(43) || (/DRILL|TAP|MILL|SPOT|CUTTER|REAM|CHAMF|FINISH|DIA|BORE/i.test(b.notes[0]) && !t.name)) t.name = b.notes[0]; }
    if (has(65) || has(66) || b.M.includes(98)) { flag(n, 'macro', { P: v('P'), T: S.T }); continue; }
    if (has(28) || has(30) || has(53)) { if (run) flush(); S.cyc = null; if (v('Z') !== undefined && S.z < UP) { to('home', n, [S.x, S.y, UP]); S.home = true; } if (b.M.some(m => m === 2 || m === 30)) { ended = n; break; } continue; }
    if (has(10) || has(4) || has(52) || has(92)) continue;
    if (has(40)) { if (run) flush(); S.comp = 0; } if ((has(41) || has(42)) && !S.comp) { S.comp = has(41) ? 41 : 42; S.d = v('D') ?? S.d; run = { T: S.T, side: S.comp, m: [], d: S.d }; }
    if (v('A') !== undefined || v('B') !== undefined) { if (run) flush(); const a = S.abs ? v('A') ?? v('B') : S.a + (v('A') ?? v('B')); if (a !== S.a) { moves.push({ k: 'turn', n, T: S.T, w: S.wcs, a: S.a, a1: a, p: [S.x, S.y, S.z], q: [S.x, S.y, S.z] }); S.a = a; } }
    const g = b.G.find(q => q >= 0 && q <= 3), cy = b.G.find(q => CYC[q]); if (g !== undefined) { S.g = g; S.cyc = null; } if (has(80)) S.cyc = null; const any = ['X', 'Y', 'Z'].some(c => v(c) !== undefined), P0 = [S.x, S.y, S.z];
    const goal = () => ['X', 'Y', 'Z'].map((c, i) => v(c) === undefined ? P0[i] : S.abs ? v(c) * K : P0[i] + v(c) * K); if (S.T !== null && any) { tool().wcs.add(S.wcs); tool().ang.add(S.a); }
    if (cy !== undefined || (S.cyc && any)) { if (run) flush(); if (cy !== undefined) S.cyc = { g: cy, z0: S.z, n }; const c = S.cyc, q = [v('X') === undefined ? S.x : S.abs ? v('X') * K : S.x + v('X') * K, v('Y') === undefined ? S.y : S.abs ? v('Y') * K : S.y + v('Y') * K]; if (v('R') !== undefined) c.r = S.abs ? v('R') * K : c.z0 + v('R') * K; if (v('Z') !== undefined) c.z = S.abs ? v('Z') * K : (c.r ?? S.z) + v('Z') * K; if (c.z === undefined || S.T === null) continue; const R = c.r ?? S.z, kind = CYC[c.g]; tool().uses.add(kind); to('rapid', n, [q[0], q[1], S.z], { hole: true }); to('rapid', n, [q[0], q[1], R], { hole: true }); to(kind === 'tap' ? 'tap' : 'feed', n, [q[0], q[1], c.z], { hole: true }); to('rapid', n, [q[0], q[1], S.ret === 98 ? Math.max(c.z0, R) : R], { hole: true }); continue; }
    if (!any) { if (b.M.some(m => m === 2 || m === 30 || m === 99)) { if (run) flush(); ended = n; break; } continue; }
    if (S.T === null) continue; const q = goal(), t = tool(); S.home = false; let c = null;
    if (S.g >= 2) { t.uses.add('mill'); if (v('I') !== undefined || v('J') !== undefined) c = [S.x + (v('I') || 0) * K, S.y + (v('J') || 0) * K]; else if (v('R') !== undefined) { const R = Math.abs(v('R')) * K, dx = q[0] - S.x, dy = q[1] - S.y, d = Math.hypot(dx, dy), h = Math.sqrt(Math.max(0, R * R - d * d / 4)), s = (S.g === 3) === (v('R') > 0) ? 1 : -1; if (d > 1e-9) c = [(S.x + q[0]) / 2 - dy / d * h * s, (S.y + q[1]) / 2 + dx / d * h * s]; if (d > 2 * R + 0.02) flag(n, 'arc'); } } else if (S.g === 1) t.uses.add('mill');
    if (run && S.g > 0) { const last = run.m.at(-1), p = last ? last.q : P0; run.m.push({ n, p, q, c: c && last ? [c[0] - S.x + p[0], c[1] - S.y + p[1]] : c, ccw: S.g === 3 }); [S.x, S.y, S.z] = q; if (last === undefined) run.at = P0; continue; } if (run) flush();
    if (c) { for (const e of arcN({ p: P0, q, c, ccw: S.g === 3 })) to('feed', n, e); } else to(S.g === 0 ? 'rapid' : 'feed', n, q);
    if (b.M.some(m => m === 2 || m === 30 || m === 99)) { ended = n; break; }
  }
  if (run) flush(); return { moves, flags, tools: [...tools.values()].map(t => ({ ...t, uses: [...t.uses], wcs: [...t.wcs], ang: [...t.ang], name: t.name || t.notes.find(q => /[A-Z]{3}|\d"/i.test(q)) || (t.called || []).at(-1) || '' })), unit: u, said: seen.unit, K, ended, lines: src.L, seen, up: UP };
}
