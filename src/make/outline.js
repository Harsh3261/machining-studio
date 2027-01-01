// Outlines: closed loops of points in mm, outer ones counterclockwise, holes clockwise. Clipper2 (Boost licence) does the sums.
import { ClipType, ClipperD, EndType, FillRule, JoinType, PathType, areaPathsD, differenceD, inflatePathsD, intersectD, pointInPolygonD, unionD } from '../../lib/clipper2.js';
const DP = 4, NZ = FillRule.NonZero;
export const clean = A => A.length ? unionD(A, NZ, DP) : [], join = (A, B) => A.length || B.length ? unionD([...A, ...B], NZ, DP) : [], less = (A, B) => !A.length ? [] : !B.length ? A : differenceD(A, B, NZ, DP), both = (A, B) => A.length && B.length ? intersectD(A, B, NZ, DP) : [];
export const grow = (A, d, tol = 0.002) => !A.length || Math.abs(d) < 1e-9 ? A : inflatePathsD(A, d, JoinType.Round, EndType.Polygon, 2, DP, tol);
export const size = A => A.length ? Math.abs(areaPathsD(A)) : 0;
export const swept = (L, r) => L.length ? inflatePathsD(L.map(P => P.length === 1 ? [P[0], { x: P[0].x + 1e-3, y: P[0].y }] : P), r, JoinType.Round, EndType.Round, 2, DP, 0.01) : [];
export const rect = (x0, y0, x1, y1) => [[{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]];
export const disc = (x, y, r, n = Math.max(48, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.5, 0.002 / r))))) => [Array.from({ length: n }, (_, i) => ({ x: x + r * Math.cos(i / n * 2 * Math.PI), y: y + r * Math.sin(i / n * 2 * Math.PI) }))];
export const holds = (A, p) => { let n = 0; for (const P of A) { const v = pointInPolygonD(p, P); if (v === 0) return true; if (v === 1) n++; } return n % 2 === 1; }; // 0: on the edge
// open lines cut by an area: the pieces inside (or outside) it
export function lines(L, A, out = false) { if (!L.length) return []; if (!A.length) return out ? L : []; const c = new ClipperD(DP), S = [], O = []; c.addPaths(L, PathType.Subject, true); c.addPaths(A, PathType.Clip, false); c.execute(out ? ClipType.Difference : ClipType.Intersection, NZ, S, O); return O.filter(P => P.length > 1).map(P => P.slice()); }
export const long = P => { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); return l; };
// a closed loop as a line that ends where it starts
export const ring = P => [...P, { ...P[0] }];
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// closed loops cut by an area; a loop that stays whole stays closed, pieces that meet are put together again
export function trim(loops, A) {
  const out = []; for (const P of loops) { const R = ring(P), L = lines([R], A); if (!L.length) continue; const want = long(R), got = L.reduce((a, q) => a + long(q), 0); if (got > want - 0.02) { out.push({ P: R, closed: true }); continue; }
    // the clip may turn a piece round: give it the way of the loop again
    for (const q of L) { const at = p => { let b = 1e9, s = 0, w = 0; for (let i = 1; i < R.length; i++) { const a = R[i - 1], e = R[i], l = D(a, e); if (l < 1e-9) continue; const t = Math.max(0, Math.min(1, ((p.x - a.x) * (e.x - a.x) + (p.y - a.y) * (e.y - a.y)) / l / l)), d = Math.hypot(p.x - a.x - t * (e.x - a.x), p.y - a.y - t * (e.y - a.y)); if (d < b - 1e-7) { b = d; w = s + t * l; } s += l; } return w; }; const m = q.length >> 1, a = at(mid(q[m - 1], q[m], 0.25)), b = at(mid(q[m - 1], q[m], 0.75)); let d = b - a; if (d < -want / 2) d += want; if (d > want / 2) d -= want; if (d < 0) q.reverse(); }
    for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) if (i !== j && L[i] && L[j] && D(L[i].at(-1), L[j][0]) < 2e-3) { L[i] = [...L[i], ...L[j].slice(1)]; L[j] = null; j = -1; }
    for (const q of L) if (q && long(q) > 0.05) out.push({ P: q, closed: false }); } return out;
}
const mid = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
// points into lines and arcs, never further than tol from the points and from the chords between them
export function arcs(P, tol = 0.004) {
  const out = [], n = P.length; let i = 0; const circle = (a, b, c) => { const ax = b.x - a.x, ay = b.y - a.y, bx = c.x - a.x, by = c.y - a.y, d = 2 * (ax * by - ay * bx); if (Math.abs(d) < 1e-9) return null; const u = (by * (ax * ax + ay * ay) - ay * (bx * bx + by * by)) / d, v = (ax * (bx * bx + by * by) - bx * (ax * ax + ay * ay)) / d; return { x: a.x + u, y: a.y + v, r: Math.hypot(u, v) }; };
  const fits = (i, j) => { const m = (i + j) >> 1, c = circle(P[i], P[m], P[j]); if (!c || c.r > 2000 || c.r < 0.02) return null; let turn = 0, sg = 0; for (let k = i; k <= j; k++) if (Math.abs(D(P[k], c) - c.r) > tol) return null; for (let k = i + 1; k <= j; k++) { const a = P[k - 1], b = P[k], l = D(a, b), sag = c.r - Math.sqrt(Math.max(0, c.r * c.r - l * l / 4)); if (sag > tol * 2.5) return null; let t = Math.atan2(b.y - c.y, b.x - c.x) - Math.atan2(a.y - c.y, a.x - c.x); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; if (sg && Math.sign(t) !== sg && Math.abs(t) > 1e-6) return null; if (Math.abs(t) > 1e-6) sg = Math.sign(t); turn += t; } return Math.abs(turn) < 3.1 ? { ...c, ccw: turn > 0, turn: Math.abs(turn) } : null; };
  while (i < n - 1) { let best = null, j = i + 3; if (j < n) { let step = 4, f = fits(i, j); if (f) { best = [j, f]; while (j < n - 1) { const t = Math.min(n - 1, j + step), g = fits(i, t); if (g) { j = t; best = [j, g]; step *= 2; } else if (step > 1) step >>= 1; else break; } } } if (best && best[1].turn > 0.1) { out.push({ ...P[best[0]], cx: best[1].x, cy: best[1].y, ccw: best[1].ccw }); i = best[0]; continue; }
    let k = i + 1; for (; k < n - 1; k++) { const a = P[i], b = P[k + 1], l = D(a, b); if (l < 1e-9) break; let ok = true; for (let m = i + 1; m <= k; m++) if (Math.abs((P[m].x - a.x) * (b.y - a.y) - (P[m].y - a.y) * (b.x - a.x)) / l > tol / 4) { ok = false; break; } if (!ok) break; } out.push({ ...P[k] }); i = k; } return out;
}

// fewer points, none further than tol from the line
export function thin(A, tol = 0.02) { const far = (P, a, b) => { let w = -1, m = -1; const p = P[a], q = P[b], l = D(p, q); for (let i = a + 1; i < b; i++) { const e = l < 1e-9 ? D(P[i], p) : Math.abs((q.x - p.x) * (P[i].y - p.y) - (q.y - p.y) * (P[i].x - p.x)) / l; if (e > w) { w = e; m = i; } } return [w, m]; };
  return A.map(P => { if (P.length < 8) return P; const R = ring(P); let m = 0; for (let i = 1; i < P.length; i++) if (D(P[i], P[0]) > D(P[m], P[0])) m = i; const keep = new Set([0, m, P.length]), todo = [[0, m], [m, P.length]]; while (todo.length) { const [a, b] = todo.pop(); if (b - a < 2) continue; const [w, k] = far(R, a, b); if (w > tol) { keep.add(k); todo.push([a, k], [k, b]); } } const L = [...keep].sort((a, b) => a - b).slice(0, -1).map(i => P[i]); return L.length > 2 ? L : P; });
}
