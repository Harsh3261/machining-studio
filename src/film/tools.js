// What a tool looks like: guessed from the notes in the program, then turned into a cutting shape.
import { sizeIn } from './read.js';
const R32 = 0.79375, up = s => s.toUpperCase();
export const LATHE_KINDS = { turn: 'Outside turning', bore: 'Boring bar', groove: 'Outside grooving', idgroove: 'Inside grooving', face: 'Face grooving', thread: 'Threading', drill: 'Drill', end: 'Driven end mill', ldrill: 'Driven drill' };
export const MILL_KINDS = { face: 'Face mill', end: 'End mill', drill: 'Drill', flat: 'Insert drill', spot: 'Spot drill', tap: 'Tap', port: 'Port cutter', bore: 'Boring or finishing' };

export function guessLathe(op, unit) {
  const s = up(op.notes.join('  ')), inside = op.seg.some(m => m.k === 'g71' && m.u < 0) || /\bBAR\b|\bBOR(E|ING)\b|\bI\.?D\.?\b|INSIDE/.test(s), a = /\b(80|55|35|60)\s*-?\s*DEG/.exec(s), size = sizeIn(s.replace(/\b\d{5,}\b/g, ' '), unit), t = { t: op.T, name: op.notes.filter(n => /[A-Z]{3}/i.test(n)).slice(-1)[0] || '', guess: true };
  if (op.live || /END\s*MILL|\bE\.?M\.?\b/.test(s)) { const dr = /DRILL|SPOT/.test(s) && !/MILL/.test(s); return { ...t, kind: dr ? 'ldrill' : 'end', d: size || (dr ? 8 : 10), sure: !!size }; }
  if (/FACE\s*GROOV|TREPAN/.test(s)) return { ...t, kind: 'face', w: size && size < 12 ? size : 4, nose: 0.4, ref: 'out', sure: !!size };
  if (/THREAD|\bTHD\b/.test(s) || op.seg.some(m => m.k === 'g76' || m.k === 'thread')) return { ...t, kind: 'thread', w: 6, inside, sure: true };
  if (/GROOV|PART[\s-]*OFF|CUT[\s-]*OFF|PARTING/.test(s)) return { ...t, kind: inside ? 'idgroove' : 'groove', w: size && size < 12 ? size : 3, nose: 0.4, ref: 'chuck', sure: !!size };
  if (/DRILL/.test(s)) return { ...t, kind: 'drill', d: size || 20, cone: /U[\s-]*DRILL|INSERT|INDEX/.test(s) ? 180 : 140, sure: !!size };
  return { ...t, kind: inside ? 'bore' : 'turn', angle: a ? +a[1] : /FIN/.test(s) ? 55 : 80, nose: R32, sure: !!a };
}
export function guessMill(name, uses, unit) {
  const s = up(name || ''), d = sizeIn(s.replace(/\b\d{5,}\b/g, ' '), unit), t = { name, guess: true, sure: !!d }, tap = /\bTAP\b/.test(s) || uses.has('tap');
  if (tap) { const m = /\bM\s*(\d+(?:\.\d+)?)/.exec(s), f = /(\d+\/\d+)\s*-/.exec(s); return { ...t, kind: 'tap', d: m ? +m[1] : f ? sizeIn(f[1] + '"', 'in') : d || 8, sure: !!(m || f || d) }; }
  if (/PORT|SAE|FORM/.test(s)) return { ...t, kind: 'port', d: d || 16, big: (d || 16) * 1.7, len: 20, sure: false };
  if (/FACE\s*MILL|SHELL/.test(s)) return { ...t, kind: 'face', d: d || 50, rad: 0 }; if (/SPOT|CENT(ER|RE)/.test(s)) return { ...t, kind: 'spot', d: d || 10, cone: 90 };
  if (/U[\s-]*DRILL|INDEX.*DRILL|INSERT.*DRILL/.test(s)) return { ...t, kind: 'flat', d: d || 20 }; if (/DRILL/.test(s) || (uses.has('drill') && !/MILL|FINISH|BOR/.test(s))) return { ...t, kind: 'drill', d: d || 10, cone: 140 };
  if (/BOR(E|ING)|REAM|FINISH/.test(s)) return { ...t, kind: 'bore', d: d || 25 }; const r = /(\d*\.\d+|\d+\/\d+)"?\s*(?:RAD|R\b|CR\b)/.exec(s); return { ...t, kind: 'end', d: d || 12, rad: r ? sizeIn(r[1] + '"', 'in') : 0 };
}

export function hull(P) {
  P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), H = [];
  for (const q of P) { while (H.length > 1 && c(H.at(-2), H.at(-1), q) <= 1e-12) H.pop(); H.push(q); } const n = H.length + 1;
  for (let i = P.length - 2; i >= 0; i--) { const q = P[i]; while (H.length >= n && c(H.at(-2), H.at(-1), q) <= 1e-12) H.pop(); H.push(q); } H.pop(); return H;
}
const ring = (z, r, n, k = 28) => Array.from({ length: k }, (_, i) => [z + n * Math.cos(i / k * 2 * Math.PI), r + n * Math.sin(i / k * 2 * Math.PI)]);
// cutting shape around the programmed point, in the (z, r) plane; cen: where the middle of the nose lies, in nose radii
export function latheShape(t, side, op) {
  const s = side;
  if (t.kind === 'turn' || t.kind === 'bore') { const f = t.kind === 'bore' ? -1 : 1, n = t.nose, cz = -s * n, cr = f * n, L = f > 0 ? 12 : 9.5, a1 = (t.angle === 80 ? 85 : 87) * Math.PI / 180, a2 = a1 - t.angle * Math.PI / 180, v = a => [-s * L * Math.cos(a), f * L * Math.sin(a)], A = v(a1), B = v(a2); return { cen: [-s, f], poly: hull([...ring(cz, cr, n), ...ring(cz + A[0], cr + A[1], n, 10), ...ring(cz + B[0], cr + B[1], n, 10), ...ring(cz + A[0] + B[0], cr + A[1] + B[1], n, 10)]) }; }
  if (t.kind === 'groove' || t.kind === 'idgroove') { const w = t.w, n = Math.min(t.nose || 0.2, w / 2 - 0.01), z0 = t.ref === 'mid' ? -w / 2 : (t.ref === 'chuck') === (s > 0) ? -w : 0, [r0, r1] = t.kind === 'groove' ? [0, 24] : [-8, 0]; return { cen: [0, 0], poly: hull([z0 + n, z0 + w - n].flatMap(z => [...ring(z, r0 + n, n), ...ring(z, r1 - n, n)])) }; }
  if (t.kind === 'face') { const w = t.w, n = Math.min(t.nose || 0.2, w / 2 - 0.01), r0 = t.ref === 'in' ? 0 : -w, z0 = s > 0 ? -25 : 0; return { cen: [0, 0], poly: hull([r0 + n, r0 + w - n].flatMap(r => [...ring(z0 + n, r, n), ...ring(z0 + 25 - n, r, n)])) }; }
  if (t.kind === 'drill') { const R = t.d / 2, far = Math.max(0, ...(op?.seg || []).filter(m => m.k === 'feed').map(m => m.a.r)), edge = far > R * 0.6, tip = t.cone >= 180 ? 0 : R / Math.tan(t.cone / 2 * Math.PI / 180), c = edge ? -R : 0; return { cen: [0, 0], edge, axis: c, poly: hull([[0, c], [-s * tip, c - R], [-s * tip, c + R], [-s * 140, c - R], [-s * 140, c + R], ...(tip ? [] : [[0, c - R], [0, c + R]])]) }; }
  if (t.kind === 'thread') { const f = t.inside ? -1 : 1; return { cen: [0, 0], poly: hull([[0, 0], [-1.9, f * 3.3], [1.9, f * 3.3], [-2.8, f * 8], [2.8, f * 8]]) }; }
  return { cen: [0, 0], poly: [] };
}

// simple holders behind the cutting shape, around the programmed point: flat bodies and round bars. Guesses, good enough to warn with
export function latheHolder(t, side, op) {
  const s = side, box = (a, b, r0, r1) => [[Math.min(a, b), r0], [Math.max(a, b), r0], [Math.max(a, b), r1], [Math.min(a, b), r1]], bar = (a, b, mid, R) => ({ z0: Math.min(a, b), z1: Math.max(a, b), mid, R, poly: box(a, b, mid - R, mid + R) }), inside = t.kind === 'bore' || t.kind === 'idgroove' || (t.kind === 'thread' && t.inside);
  if (inside) { const near = Math.min(...(op?.seg || []).filter(m => m.k === 'feed' || m.k === 'g71' || m.k === 'g76' || m.k === 'thread').map(m => Math.min(m.a.r, m.b.r)), 60), R = t.bar ? t.bar / 2 : Math.min(12.7, Math.max(5, (near + 2) * 0.55)); return { bar: bar(-s * 3, -s * 150, -R - (t.kind === 'bore' ? 1.5 : 3), R) }; }
  if (t.kind === 'face') return { bar: bar(-s * 23, -s * 140, -2, 14) }; if (t.kind === 'groove') return { flat: box(s * 1, -s * 21, 14, 150) }; if (t.kind === 'thread') return { flat: box(s * 4, -s * 20, 7, 150) }; if (t.kind === 'turn') return { flat: box(-s * 2.5, -s * 24, 10, 150) }; return {};
}
// a milling tool as round pieces above its tip: [from, to, radius, true when it cuts]
export function millBody(t) {
  const d = t.d / 2; if (t.kind === 'port') { const B = (t.big || t.d * 1.7) / 2, L = t.len || 20; return [[0, L, d, true], [L, L + 32, B, true], [L + 32, 260, B + 3, false]]; }
  const l = t.kind === 'face' ? 22 : Math.max(48, Math.min(70, t.d * 3.4)); return [[0, l, d, true], [l, 260, t.kind === 'face' ? d * 0.8 : Math.max(11, d + 1.5), false]];
}
