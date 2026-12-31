// The chuck and its jaws, and how close a tool comes to them. Jaws spin, so for checking they count as a full ring.
// A hold: { on, face, len, h, d, hole, jaws, guess }. face: from the work zero to the front of the jaws. len: jaw length along the
// spindle. h: how far a jaw stands out from the part. d: chuck diameter. All mm.
const ccw = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a < 0 ? P.slice().reverse() : P; };
const seg = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0; return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); };
// distance between two convex shapes; 0 when they overlap by more than a hair
export function apart(A, B) {
  let gap = -1e9; for (const [P, Q] of [[A, B], [B, A]]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-9) continue; const nx = (b[1] - a[1]) / l, ny = (a[0] - b[0]) / l; let m = 1e9; for (const q of Q) m = Math.min(m, (q[0] - a[0]) * nx + (q[1] - a[1]) * ny); if (m > gap) gap = m; }
  if (gap <= 0.01) return 0; let d = 1e9; for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++) d = Math.min(d, seg(p, Q[i], Q[(i + 1) % Q.length])); return d;
}
const box = (z0, z1, r0, r1) => [[Math.min(z0, z1), r0], [Math.max(z0, z1), r0], [Math.max(z0, z1), r1], [Math.min(z0, z1), r1]];
// what stands in the way on a lathe, as shapes in the (z, r) plane. grip: radius of the part where the jaws hold it
export function ring(h, side, shift, grip) { const a = shift + side * h.face, b = a + side * h.len, R = h.d / 2, top = Math.min(Math.max(R, grip + 5), grip + h.h); return { z0: a, z1: b, r0: grip, r1: top, R, back: b + side * 45, hole: (h.hole ?? h.d * 0.3) / 2, side, shapes: [['jaws', box(a, b, grip + 0.02, top)], ['chuck', box(b, b + side * 45, Math.min((h.hole ?? h.d * 0.3) / 2, R - 5), R)]] }; }
export const chuckFor = d => Math.max(152, [152, 203, 254, 305, 381, 457, 610].find(c => c * 0.62 >= d) || Math.ceil(d * 1.6));
export { ccw };
