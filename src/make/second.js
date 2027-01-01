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
  const part = p ? { ...p, outside: [], limits: [], holes: p.holes.filter(h => !onAxis(h)) } : null, ups = UPS.slice().sort((a, b) => (b[1] === T.along) - (a[1] === T.along)), all = []; let best = null;
  for (const up of ups) { let plan; try { plan = millPlan(M, { ...o, part, cast, turned: T, up, field: F, number: (o.number || 1000) + 2, stock: null }); } catch (e) { console.error(up, e); continue; } if (!plan || plan.fail || !plan.setups.some(s => s.tools.length)) continue;
    const V = verdict(plan, checkMill(plan, F, N, U, 5e5)), off = V.off.length + V.left.length, score = (V.stop ? 1000 : 0) + V.off.length * 20 + V.left.reduce((a, r) => a + (r.n || 1) * (r.state === 'uncut' ? 4 : 1), 0) * 10 + plan.left.length + plan.setups.length * 2; all.push([up, score]); if (!best || score < best.score) best = { score, up, plan, off }; if (!off && !V.stop && plan.setups.length === 1) break; }
  if (!best || best.score >= 100) return null; // more left than made: better no draft than a poor one
  const { plan } = best; if (!plan.setups.length) return null; plan.tried = all; return plan;
}
