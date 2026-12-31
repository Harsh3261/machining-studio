// Runs beside the page, so that it stays smooth. Nothing leaves the device.
import { simLathe } from './simlathe.js';
import { simMill } from './simmill.js';
import { findings } from './findings.js';
import { alone, approaches, builderCodes, made } from './extra.js';
import { clock, times, waits } from './clock.js';
const B = 8; // the picture skips empty blocks of this size
function blocks2(T, nz, nr) { const w = Math.ceil(nz / B), h = Math.ceil(nr / B), M = new Uint16Array(w * h); for (let i = 0; i < nz; i++) for (let j = 0; j < nr; j++) { const e = (i / B | 0) * h + (j / B | 0), v = T[i * nr + j]; if (v > M[e]) M[e] = v; } return { M, w, h }; }
function blocks3(T, nx, ny, nk) { const a = Math.ceil(nx / B), b = Math.ceil(ny / B), c = Math.ceil(nk / B), M = new Uint16Array(a * b * c); for (let i = 0, q = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const o = ((i / B | 0) * b + (j / B | 0)) * c; for (let k = 0; k < nk; k++, q++) { const v = T[q], e = o + (k / B | 0); if (v > M[e]) M[e] = v; } } return { M, a, b, c }; }
const solids = new Map(); // raw pieces given as a 3D model
self.onmessage = ({ data: q }) => {
  if (q.solid) { solids.set(q.solid, q.F); return; }
  try {
    if (q.blank.solid) q.blank.solid.F = solids.get(q.blank.solid.key);
    const R = q.kind === 'lathe' ? simLathe(q) : simMill({ ...q, text: q.programs[0].text }), f = findings(R, q.programs, q);
    if (q.old) { postMessage({ id: q.id, old: true, made: made(R), dias: R.dias, holes: R.holes, time: times(R, q.rates).reduce((a, t) => a + t.all, 0) }); return; } // an older version: only what is needed to hold it against the new one
    R.codes = builderCodes(R); R.starts = approaches(R, q.offs); R.alone = alone(R); R.made = made(R); R.time = times(R, q.rates); if (R.kind === 'lathe' && R.B.length === 2) R.clock = clock(R, R.waits?.F.length ? [] : waits(R.B, q.codes).pairs, q.rates); delete R.B; R.coarse = q.kind === 'lathe' ? blocks2(R.T, R.nz, R.nr) : blocks3(R.T, R.nx, R.ny, R.nk); R.found = f; R.runs = R.runs.map(({ seen: S, ...r }) => ({ ...r, asks: [...new Set(S.guess.flatMap(g => g.vars))], lost: [...new Set(S.lost.map(l => l[1]))].filter(v => v !== undefined), guess: S.guess.map(g => g.n), used: S.used })); postMessage({ id: q.id, R }, [R.T.buffer, R.coarse.M.buffer]);
  } catch (e) { postMessage({ id: q.id, error: e.message, stack: e.stack }); }
};
