// Reads a program that was just made with the reader that checks other people's programs, cuts it, and measures every face against the model.
import { compare, measure, ruler, spread } from '../film/model.js';
import { lumps, rows, tally } from '../film/model-text.js';
import { simMill } from '../film/simmill.js';
import { times } from '../film/clock.js';
import { findings } from '../film/findings.js';
import { latheKit, millKit } from './kit.js';
// F, N: the model as distances and as triangles. Q: where the plan put the model
export function checkMill(plan, F, N, U, cells = 3e6) {
  const L = spread(N), done = new Map(), known = new Set(plan.setups.flatMap(s => s.known || [])); return plan.setups.map((s, i) => { const R = simMill({ text: s.text, blank: { ...s.blank }, cells, slim: true }), earlier = [...done]; s.shapes = {}; for (const t of s.tools) { t.kit = millKit(t, R.spec[t.t]?.held, plan.inch, Math.max(0, ...R.holes.filter(h => h.T === t.t).map(h => (h.r ?? 0) - h.z))); s.shapes[t.t] = { hk: t.kit.hk, out: t.kit.out }; } if (s.blank.solid) R.raw = { F: s.blank.solid.F, Q: s.blank.solid.Q, soft: Math.max(0.15, 0.9 * (s.blank.solid.F.h || 0)) }; const faces = measure(N, L, R, s.Q, ruler(R));
    // a face that an earlier side cut, and that this side does not touch, stays as it was measured then: the grid of the half-finished piece is coarser
    for (const q of faces) { const o = done.get(q.f); if (q.k < 0 && o) Object.assign(q, o); else if (q.k >= 0) done.set(q.f, { lo: q.lo, hi: q.hi, mid: q.mid, p10: q.p10, p90: q.p90, lump: q.lump, done: i + 1, k: -1 }); }
    for (let q = faces.length - 1; q >= 0; q--) if (known.has(faces[q].f) || faces[q].k < 0 && !done.has(faces[q].f) && (plan.castFaces?.has(faces[q].f) || plan.cast && faces[q].p90 < 0.15)) faces.splice(q, 1); // told in the list of what comes out otherwise
    const W = rows(R, faces, U.step, U), C = compare(F, R, s.Q, N), f = findings(R, [{ text: s.text }], {}); return { hits: R.hits.length, loose: R.loose.length, rows: W, tally: tally(W), lumps: s.blank.solid ? 0 : lumps(R, C.list, W, C.tol).length, stray: C.list.filter(z => z.kind === 'deep').length, found: f.F, total: times(R).reduce((a, t) => a + t.all, 0), earlier, last: i === plan.setups.length - 1 }; });
}
// one word for the whole: what the last side leaves is the finished part
export function verdict(plan, K) {
  const stop = K.some(k => k.hits || k.found.some(f => f.level === 'stop')), last = K.at(-1), off = last.rows.filter(r => r.state === 'deep' || r.state === 'shift'), left = last.rows.filter(r => r.state === 'left' || r.state === 'uncut'); return { stop, off, left, ok: last.tally.ok, all: last.rows.reduce((a, r) => a + (r.n || 1), 0), good: !stop && !off.length && !left.length };
}
// Both sides of a turned part. Side 2 starts from what side 1 leaves, and each face is measured against the cuts of both sides, so that
// a diameter on which the two meet counts as one. In the rows of side 2 a tool of side 1 keeps its own number.
import { KEEP, simLathe } from '../film/simlathe.js';
export function checkLathe(plan, F, N, U, cells = 3e6) {
  const L = spread(N); let one = null, earlier = []; return plan.setups.map((s, i) => {
    if (i) s.blank.solid = { F: turnedOver(one, s.len, cells / 2.5), Q: { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] } }; const P = [{ text: s.text, side: s.side, title: s.name }], R = simLathe({ programs: P, blank: s.blank, len: s.len, unit: plan.unit, tools: s.shapes, hold: s.jaws }); for (const t of s.tools) { let deep = 0; for (const q of R.items) if (q[4] === 1 && R.ops[q[2]].T === t.t) deep = Math.max(deep, -q[5], -q[8]); t.kit = latheKit(t, deep, plan.inch); } let all = R, rule = ruler(R);
    if (i) { const a = ruler({ ...R, R: 1e4, z0: -1e4, z1: 1e4, bore: -1 }), b = ruler(one), n = R.ops.length, over = z => -s.len - z; rule = (x, y, z) => { const p = a(x, y, z), q = b(x, y, over(z)); return q[0] < p[0] ? [q[0], q[1] < 0 ? -1 : q[1] + n] : p; }; all = { ...R, ops: [...R.ops, ...one.ops.map(o => ({ ...o, run: 0 }))], threads: [...R.threads, ...one.threads.map(t => ({ ...t, a: over(t.b), b: over(t.a) }))] }; }
    const faces = measure(N, L, all, s.Q, rule), sunk = faces.filter(q => q.k >= 0 && (plan.threaded || []).some(t => [q.p10, q.p90].every(e => Math.abs(Math.abs(e) - (t.r0 - t.r)) < 0.03 && (e < 0) === (q.mid < 0)) && radius(q.g) !== null && Math.abs(radius(q.g) - t.r0) < 0.02)).map(q => q.f); /* a diameter that is turned smaller for its thread, on purpose */ for (const q of sunk) { s.known = [...(s.known || []), q]; faces.splice(faces.findIndex(w => w.f === q), 1); } const W = rows(all, faces, U.step, U), C = compare(F, R, s.Q, N), f = findings(R, P, {}), K = { hits: R.hits.length + R.crash.length, loose: 0, rows: W, tally: tally(W), lumps: lumps(R, C.list.filter(z => !i || z.d > 1), W, C.tol).length, stray: C.list.filter(z => z.kind === 'deep').length, found: f.F, total: times(R).reduce((a, t) => a + t.all, 0), earlier: [...earlier], last: i === plan.setups.length - 1 };
    if (!i) { one = R; earlier = faces.filter(q => q.k >= 0).map(q => [q.f, { lo: q.lo, hi: q.hi, mid: q.mid, p10: q.p10, p90: q.p90, lump: q.lump, done: 1, k: -1 }]); } return K; });
}
const radius = g => g?.kind === 'round' && !g.hollow ? g.R : null;
// what side 1 leaves, seen from side 2, as distances on a grid: first in the (z, r) plane, then all round
function turnedOver(R, len, cells) {
  const { T, c, gz } = R, pad = Math.ceil(3 / c), nz = R.nz + 2 * pad, nr = R.nr + pad, metal = (i, j) => i >= pad && i < pad + R.nz && j < R.nr && T[(i - pad) * R.nr + j] === KEEP, far = want => { // squared distance, in squares, to the nearest square that is metal or is not
    const A = new Float32Array(nz * nr), V = new Int32Array(Math.max(nz, nr)), Z = new Float64Array(Math.max(nz, nr) + 1), f = new Float64Array(Math.max(nz, nr)), line = (n, at, step) => { for (let q = 0; q < n; q++) f[q] = A[at + q * step]; let k = 0; V[0] = 0; Z[0] = -1e20; Z[1] = 1e20; for (let q = 1; q < n; q++) { let s; for (;;) { const v = V[k]; s = (f[q] + q * q - f[v] - v * v) / (2 * q - 2 * v); if (s > Z[k] || !k) break; k--; } if (s <= Z[k]) { V[0] = q; k = 0; Z[1] = 1e20; continue; } k++; V[k] = q; Z[k] = s; Z[k + 1] = 1e20; } k = 0; for (let q = 0; q < n; q++) { while (Z[k + 1] < q) k++; A[at + q * step] = (q - V[k]) ** 2 + f[V[k]]; } };
    for (let i = 0; i < nz; i++) for (let j = 0; j < nr; j++) A[i * nr + j] = metal(i, j) === want ? 0 : 1e9; for (let i = 0; i < nz; i++) line(nr, i * nr, 1); for (let j = 0; j < nr; j++) line(nz, j, nr); return A; }, IN = far(false), OUT = far(true), dist = (z, r) => { const i = Math.max(0, Math.min(nz - 1, Math.floor((z - gz) / c) + pad)), j = Math.min(nr - 1, Math.floor(r / c)), e = i * nr + j; return IN[e] ? 0.5 * c - Math.sqrt(IN[e]) * c : Math.sqrt(OUT[e]) * c - 0.5 * c; };
  const z0 = -len - R.z1, z1 = -len - R.z0, D = 2 * R.R, p = 3, h = Math.max(0.3, Math.cbrt(D * D * (z1 - z0) / cells)), n = Math.ceil(D / h) + 2 * p, nk = Math.ceil((z1 - z0) / h) + 2 * p, o = [-n * h / 2, -n * h / 2, z0 - p * h], band = Math.max(2.5, 4 * h), S = new Int8Array(n * n * nk); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = Math.hypot(o[0] + (i + 0.5) * h, o[1] + (j + 0.5) * h); for (let k = 0; k < nk; k++) S[(i * n + j) * nk + k] = Math.max(-127, Math.min(127, Math.round(dist(-len - o[2] - (k + 0.5) * h, r) / band * 127))); }
  return { S, nx: n, ny: n, nz: nk, h, o, band, odd: 0, lo: [-R.R, -R.R, z0], hi: [R.R, R.R, z1] };
}
