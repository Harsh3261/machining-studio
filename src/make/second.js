// What a lathe leaves on a turned part, such as bolt holes, flats, keyways and cross holes, as a second job on a mill. The piece that the lathe leaves is the raw piece.
// The part is tried standing on its axis and lying on its side; each plan is read back and cut in a small check, and the best one is kept.
import { field } from '../film/model.js';
import { turnedPiece } from './lathe.js';
import { millPlan } from './mill.js';
import { checkMill, verdict } from './check.js';
import { UPS } from './shape.js';
// lathe: the lathe plan. U: how numbers are written. Gives null when nothing is left that a mill could make
export function secondJob(M, N, F, lathe, o, U) {
  const T = lathe.round; if (!T?.along) return null; const R = turnedPiece(T), cast = { M: R, F: field(R, 2e6) }, p = o.part, onAxis = h => { const e = h.at.map((v, i) => v - T.c[i]), k = e.reduce((a, v, i) => a + v * T.d[i], 0); return Math.hypot(...e.map((v, i) => v - k * T.d[i])) < 0.05 && Math.abs(h.out.reduce((a, v, i) => a + v * T.d[i], 0)) > 0.99; };
  const part = p ? { ...p, outside: [], limits: [], holes: p.holes.filter(h => !onAxis(h)) } : null, ways = new Set(part ? part.holes.flatMap(h => { const k = h.out.findIndex(v => Math.abs(v) > 0.99); return k < 0 ? [] : [(h.out[k] > 0 ? '+' : '-') + 'XYZ'[k]]; }) : []), flat = (() => { // flat faces beside the axis, by the way they look
    const G = new Map(), A = new Map(), P = M.P; for (let t = 0; t < M.I.length; t += 3) { const f = M.face[t / 3]; if (T.faces.includes(f)) continue; const [a, b, c] = [0, 1, 2].map(k => M.I[t + k] * 3), u = [0, 1, 2].map(k => P[b + k] - P[a + k]), v = [0, 1, 2].map(k => P[c + k] - P[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l < 1e-9) continue; const g = G.get(f) || G.set(f, { n: [0, 0, 0], l: 0 }).get(f); g.l += l; n.forEach((q, i) => { g.n[i] += q; }); }
    for (const g of G.values()) { const k = g.n.findIndex(q => Math.abs(q) > 0.9999 * g.l); if (k >= 0 && 'XYZ'[k] !== T.along) { const w = (g.n[k] > 0 ? '+' : '-') + 'XYZ'[k]; A.set(w, (A.get(w) || 0) + g.l / 2); } } return A; })();
  // only the ways from which something is to be made: a hole that was told, a flat, and the two ends
  const some = UPS.filter(u => u[1] === T.along || ways.has(u) || flat.get(u) > 2), ups = (some.length ? some : UPS).sort((a, b) => (b[1] === T.along) - (a[1] === T.along)), all = []; let best = null;
  for (const up of ups) { let plan; try { plan = millPlan(M, { ...o, part, cast, turned: T, up, field: F, number: (o.number || 1000) + 2, beside: [...flat.values()].some(a => a > 2), stock: null }); } catch (e) { console.error(up, e); continue; } if (!plan || plan.fail || !plan.setups.some(s => s.tools.length)) continue;
    const V = verdict(plan, checkMill(plan, F, N, U, 5e5)), off = V.off.length + V.left.length, score = (V.stop ? 1000 : 0) + V.off.length * 20 + V.left.reduce((a, r) => a + (r.n || 1) * (r.state === 'uncut' ? 4 : 1), 0) * 10 + plan.left.length + plan.setups.length * 2 + plan.ask.filter(t => / reaches /.test(t)).length * 6 /* a flat is better cut across than with a long tool along it */; all.push([up, score]); if (!best || score < best.score) best = { score, up, plan, off }; const least = new Set([...ways, ...[...flat].filter(([, a]) => a > 2).map(([w]) => w)]).size; if (!off && !V.stop && (plan.setups.length === 1 || plan.setups.length <= least && !plan.ask.some(t => / reaches /.test(t)))) break; /* nothing left, and no set-up more than there are ways to reach: no other way is better */ }
  if (!best || best.score >= 100) return null; // more left than made: better no draft than a poor one
  const { plan } = best; if (!plan.setups.length) return null; plan.tried = all; return plan;
}
