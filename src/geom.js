// Plane geometry for turned profiles. Points are { z, r }: z along the spindle, r the radius (not the diameter), millimetres.
// A path is a start point and a list of pieces: { to } for a line, { to, c, ccw } for an arc (ccw seen with z to the right and r up).
const H = Math.hypot, EPS = 1e-9;
export const sub = (a, b) => ({ z: a.z - b.z, r: a.r - b.r });
export const len = v => H(v.z, v.r);
const unit = v => { const l = len(v); return { z: v.z / l, r: v.r / l }; };

// tangent of a piece at its start (at = 0) or end (at = 1)
export function tangent(from, s, at) {
  if (!s.c) return unit(sub(s.to, from));
  const p = at ? s.to : from, v = unit(sub(p, s.c));
  return s.ccw ? { z: -v.r, r: v.z } : { z: v.r, r: -v.z };
}
// normal on the tool side. side = 1: tool on the right of the way (outside turning toward the chuck), -1: on the left (boring)
const normal = (t, side) => side > 0 ? { z: t.r, r: -t.z } : { z: -t.r, r: t.z };

const lineLine = (p, d, q, e) => { const x = d.z * e.r - d.r * e.z; if (Math.abs(x) < 1e-12) return []; const t = ((q.z - p.z) * e.r - (q.r - p.r) * e.z) / x; return [{ z: p.z + d.z * t, r: p.r + d.r * t }]; };
const lineCircle = (p, d, c, R) => { const f = sub(p, c), a = d.z ** 2 + d.r ** 2, b = 2 * (f.z * d.z + f.r * d.r), k = f.z ** 2 + f.r ** 2 - R * R, D = b * b - 4 * a * k; if (D < 0) return D > -1e-9 ? [{ z: p.z - d.z * b / 2 / a, r: p.r - d.r * b / 2 / a }] : []; return [-1, 1].map(s => { const t = (-b + s * Math.sqrt(D)) / 2 / a; return { z: p.z + d.z * t, r: p.r + d.r * t }; }); };
const circleCircle = (c1, R1, c2, R2) => { const d = len(sub(c2, c1)); if (d > R1 + R2 + EPS || d < Math.abs(R1 - R2) - EPS || d < EPS) return []; const a = (R1 * R1 - R2 * R2 + d * d) / 2 / d, h = Math.sqrt(Math.max(0, R1 * R1 - a * a)), u = unit(sub(c2, c1)), m = { z: c1.z + u.z * a, r: c1.r + u.r * a }; return [{ z: m.z - u.r * h, r: m.r + u.z * h }, { z: m.z + u.r * h, r: m.r - u.z * h }]; };

// the way of the middle of a round nose of radius n that rolls along a path. Outside corners get an arc, inside corners are cut where the two ways meet
export function offsetPath(start, pieces, n, side) {
  const O = []; let from = start;
  for (const s of pieces) {
    const a = normal(tangent(from, s, 0), side), b = normal(tangent(from, s, 1), side);
    const p = { z: from.z + a.z * n, r: from.r + a.r * n }, q = { z: s.to.z + b.z * n, r: s.to.r + b.r * n };
    if (s.c) { const R = len(sub(from, s.c)), out = ((p.z - s.c.z) * (from.z - s.c.z) + (p.r - s.c.r) * (from.r - s.c.r)) / R; if (out <= 1e-6) throw new Error(`An arc of radius ${R.toFixed(3)} is too tight for a nose of ${n}`); }
    O.push({ p, q, c: s.c, ccw: s.ccw, corner: from, full: !!s.c && len(sub(s.to, from)) < 1e-7 }); from = s.to;
  }
  const way = [], first = O[0].p, arc = (a, to) => ({ to, c: a.c, ccw: a.ccw, ...(a.full ? { full: true } : {}) });
  for (let i = 0; i < O.length; i++) {
    const a = O[i], b = O[i + 1]; if (!b) { way.push({ ...(a.c ? arc(a, a.q) : { to: a.q }), i }); break; }
    const ta = tangent(a.p, a.c ? { to: a.q, c: a.c, ccw: a.ccw } : { to: a.q }, 1), tb = tangent(b.p, b.c ? { to: b.q, c: b.c, ccw: b.ccw } : { to: b.q }, 0), x = ta.z * tb.r - ta.r * tb.z;
    if (len(sub(a.q, b.p)) < 1e-7) { way.push({ ...(a.c ? arc(a, a.q) : { to: a.q }), i }); continue; } // smooth
    if (x * side > 0) { // turns away from the tool: roll round the corner
      way.push({ ...(a.c ? arc(a, a.q) : { to: a.q }), i }); way.push({ to: b.p, c: b.corner, ccw: x > 0, i, corner: true }); continue;
    }
    const da = sub(a.q, a.p), db = sub(b.q, b.p), Ra = a.c && len(sub(a.p, a.c)), Rb = b.c && len(sub(b.p, b.c));
    const M = a.c ? (b.c ? circleCircle(a.c, Ra, b.c, Rb) : lineCircle(b.p, db, a.c, Ra)) : (b.c ? lineCircle(a.p, da, b.c, Rb) : lineLine(a.p, da, b.p, db));
    if (!M.length) throw new Error('The nose does not fit into an inside corner'); M.sort((u, v) => len(sub(u, a.q)) + len(sub(u, b.p)) - len(sub(v, a.q)) - len(sub(v, b.p)));
    way.push({ ...(a.c ? arc(a, M[0]) : { to: M[0] }), i }); b.p = M[0];
  }
  return { start: first, pieces: way.filter((s, i) => s.full || len(sub(s.to, i ? way[i - 1].to : first)) > 1e-7) };
}
// how high the path stands at z. pick: Math.max for an outside profile, Math.min for a bore
export function heightAt(start, pieces, z, pick = Math.max) {
  let best = null, a = start; const put = r => { best = best === null ? r : pick(best, r); };
  for (const s of pieces) {
    const b = s.to, lo = Math.min(a.z, b.z), hi = Math.max(a.z, b.z);
    if (z >= lo - 1e-9 && z <= hi + 1e-9) {
      if (hi - lo < 1e-9) { put(a.r); put(b.r); }
      else if (!s.c) put(a.r + (b.r - a.r) * (z - a.z) / (b.z - a.z));
      else { const R = len(sub(a, s.c)), h = Math.sqrt(Math.max(0, R * R - (z - s.c.z) ** 2)), mid = (a.r + b.r) / 2; put(Math.abs(s.c.r + h - mid) < Math.abs(s.c.r - h - mid) ? s.c.r + h : s.c.r - h); }
    }
    a = b;
  }
  return best;
}
// where a level line r = level first meets the path, coming from the front (largest z) toward the chuck
export function meets(start, pieces, level) {
  let a = start; for (const s of pieces) {
    const b = s.to, lo = Math.min(a.r, b.r), hi = Math.max(a.r, b.r);
    if (level >= lo - 1e-9 && level <= hi + 1e-9 && hi - lo > 1e-9) {
      if (!s.c) return a.z + (b.z - a.z) * (level - a.r) / (b.r - a.r);
      const R = len(sub(a, s.c)), h = Math.sqrt(Math.max(0, R * R - (level - s.c.r) ** 2)), mid = (a.z + b.z) / 2; return Math.abs(s.c.z + h - mid) < Math.abs(s.c.z - h - mid) ? s.c.z + h : s.c.z - h;
    }
    a = b;
  } return null;
}
