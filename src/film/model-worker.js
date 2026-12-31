// Reads a STEP file and compares it with the cut, beside the page. Nothing leaves the device. The reader is loaded only when a model is opened.
import { compare, field, freeRuler, lengthGap, mesh, measure, place, placeRaw, rawSize, ruler, spread, votes } from './model.js';
let occt = null, now = null; // the model in hand
async function reader() { if (!occt) { const { default: make } = await import('../../lib/occt-import-js.js'), url = new URL('../../lib/occt-import-js.wasm', import.meta.url).href; occt = await make({ locateFile: () => url }); } return occt; }
export function readStep(o, bytes) { const r = o.ReadStepFile(bytes, { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: 0.01, angularDeflection: 0.2 }); return r.success && r.meshes.length ? r : null; }
self.onmessage = async ({ data: q }) => {
  try {
    if (q.do === 'open') {
      const o = await reader(), r = readStep(o, new Uint8Array(q.bytes)); if (!r) throw Error('no solid'); const M = mesh(r); if (M.I.length < 12) throw Error('no solid'); const F = field(M, q.cells), L = spread(M); now = { key: q.key, M, F, L }; models.set(q.key, now); const S = F.S.slice();
      postMessage({ do: 'opened', role: q.role, id: q.id, key: q.key, name: q.name, lo: M.lo.slice(), size: M.hi.map((v, k) => v - M.lo[k]), solids: M.solids, faces: M.faces, open: F.odd > 0.02, F: { S, nx: F.nx, ny: F.ny, nz: F.nz, h: F.h, o: F.o, band: F.band } }, [S.buffer]);
    }
    if (q.do === 'raw') { const m = models.get(q.key), d = q.done && models.get(q.done.key), P = q.Q ? { Q: q.Q, by: 'hand' } : placeRaw(m.F, m.M, q.kind, q.blank, q.side, d ? { L: d.L, Q: q.done.Q } : null); postMessage({ do: 'raw', key: q.key, id: q.id, Q: P.Q, by: P.by, blank: rawSize(m.M, P.Q, q.kind) }); }
    if (q.do === 'compare') { const m = models.get(q.key); if (!m) return; const { M, F, L } = m, R = q.R; if (R.blank.solid && models.has(R.blank.solid.key)) R.raw = { F: models.get(R.blank.solid.key).F, Q: R.blank.solid.Q }; const rule = ruler(R); let P = null, Q = q.Q; if (!Q) { P = place(F, M, R, q.zeros, L, freeRuler(R)); Q = P.Q; } const gap = R.kind === 'lathe' && R.runs2 ? lengthGap(L, R, Q) : 0; if (gap && Math.abs(gap) > 0.04 && q.free) { postMessage({ do: 'length', id: q.id, key: q.key, gap }); return; } const faces = measure(M, L, R, Q, rule), C = compare(F, R, Q, M); postMessage({ do: 'compared', id: q.id, key: q.key, Q, by: q.Q ? 'hand' : 'self', fit: P?.fit ?? votes(Q, L, rule, 0.05), mirror: !!P?.mirror, gap, box: rawSize(M, Q, R.kind), faces, ...C }); }
  } catch (e) { postMessage({ do: 'failed', id: q.id, key: q.key, step: q.do, error: e.message, stack: e.stack }); }
};
const models = new Map();
