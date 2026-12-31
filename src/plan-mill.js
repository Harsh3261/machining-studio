// Planner for the milled test part. Zero is the front left corner of the finished part, Z0 its top. Millimetres.
export const BLOCK = { name: 'Test block', units: 'mm', w: 100, d: 70, h: 25, r: 6, pocket: { x: 50, y: 35, w: 56, d: 34, r: 8, depth: 10 }, holes: [[10, 10], [90, 10], [90, 60], [10, 60]].map(([x, y]) => ({ x, y, d: 8.5, through: true })) };
export const MILL_TOOLS = {
  face: { t: 1, kind: 'face', name: 'Face mill 50 mm, 5 inserts', d: 50, z: 5, flute: 6, stick: 50, holder: 40, plunge: false },
  end: { t: 2, kind: 'end', name: 'End mill 12 mm, 4 flutes', d: 12, z: 4, flute: 28, stick: 42, holder: 42, plunge: false },
  spot: { t: 3, kind: 'spot', name: 'Spot drill 10 mm, 90 deg', d: 10, angle: 90, z: 2, flute: 12, stick: 45, holder: 32, plunge: true },
  drill: { t: 4, kind: 'drill', name: 'Drill 8.5 mm, 118 deg', d: 8.5, angle: 118, z: 2, flute: 75, stick: 85, holder: 32, plunge: true },
};
export const MILL_CUT = { material: '1018 steel', side: 2, top: 1, below: 9, leave: 0.3, face: { v: 120, fz: 0.1, ap: 1 }, end: { v: 76, fz: 0.038, ap: 3, ae: 5, ramp: 2 }, spot: { v: 25, fn: 0.1, depth: 2 }, drill: { v: 25, fn: 0.12, peck: 4 } };
const r3 = v => Math.round(v * 1000) / 1000;

// a rectangle with round corners as moves. cw seen from above. Starts at the middle of the front side
function ring(cx, cy, w, d, r, z, cw) {
  const a = w / 2, b = d / 2, q = Math.max(0, r), M = [], S = { x: cx, y: cy - b }, L = (x, y) => M.push({ g: 1, x: cx + x, y: cy + y, z }), C = (x, y, i, j) => q > 1e-6 ? M.push({ g: cw ? 2 : 3, x: cx + x, y: cy + y, z, cx: cx + i, cy: cy + j }) : 0;
  if (cw) { L(-a + q, -b); C(-a, -b + q, -a + q, -b + q); L(-a, b - q); C(-a + q, b, -a + q, b - q); L(a - q, b); C(a, b - q, a - q, b - q); L(a, -b + q); C(a - q, -b, a - q, -b + q); L(0, -b); }
  else { L(a - q, -b); C(a, -b + q, a - q, -b + q); L(a, b - q); C(a - q, b, a - q, b - q); L(-a + q, b); C(-a, b - q, -a + q, b - q); L(-a, -b + q); C(-a + q, -b, -a + q, -b + q); L(0, -b); }
  return { S, M };
}
export function planMill(P, T, c) {
  const ops = [], safe = 5, high = 50, op = (key, tool, title, more) => { const rpm = Math.round(1000 * more.cut.v / Math.PI / tool.d), f = r3(rpm * (more.cut.fn ?? more.cut.fz * tool.z)), q = { key, tool, title, rpm, f, moves: [], ...more }; ops.push(q); return q; };
  const go = (q, g, x, y, z, f) => { const p = q.moves.at(-1); q.moves.push({ g, x: r3(x ?? p.x), y: r3(y ?? p.y), z: r3(z ?? p.z), f }); }, walk = (q, R) => { for (const m of R.M) q.moves.push({ ...m, x: r3(m.x), y: r3(m.y), z: r3(m.z), f: q.f }); };
  const st = { x0: -c.side, y0: -c.side, x1: P.w + c.side, y1: P.d + c.side, top: c.top, bot: -(P.h + c.below) };
  { const q = op('face', T.face, 'Face the top', { cut: c.face }), R = T.face.d / 2, w = R * 1.4, n = Math.ceil((st.y1 - st.y0 - w) / w) + 1, y0 = st.y0 + w - R; for (let i = 0; i < n; i++) { const y = y0 + i * w, a = i % 2 ? st.x1 + R + 3 : st.x0 - R - 3, b = i % 2 ? st.x0 - R - 3 : st.x1 + R + 3; if (!i) { go(q, 0, a, y, high); go(q, 0, null, null, st.top + safe); go(q, 0, null, null, 0); } else go(q, 1, null, y, null, q.f); go(q, 1, b, null, null, q.f); } go(q, 0, null, null, high); }
  { // outside: one ring per level, then one finishing ring at full depth. Clockwise is climb cutting on an outside
    const q = op('contour', T.end, 'Outside contour', { cut: c.end }), R = T.end.d / 2, end = -(P.h + 0.5), lv = []; for (let z = -c.end.ap; z > end + 1e-6; z -= c.end.ap) lv.push(z); lv.push(end);
    const pass = (z, off, first) => { const g = ring(P.w / 2, P.d / 2, P.w + 2 * (R + off), P.d + 2 * (R + off), P.r + R + off, z, true), lead = R + 2; if (first) { go(q, 0, g.S.x + lead, g.S.y - lead - 4, high); go(q, 0, null, null, safe); } else go(q, 0, g.S.x + lead, g.S.y - lead - 4, null); go(q, 0, null, null, z); go(q, 1, g.S.x + lead, g.S.y - lead, z, q.f); q.moves.push({ g: 3, x: r3(g.S.x), y: r3(g.S.y), z, cx: g.S.x, cy: g.S.y - lead, f: q.f }); walk(q, g); q.moves.push({ g: 3, x: r3(g.S.x - lead), y: r3(g.S.y - lead), z, cx: g.S.x, cy: g.S.y - lead, f: q.f }); go(q, 0, null, r3(g.S.y - lead - 4), null); go(q, 0, null, null, safe); };
    lv.forEach((z, i) => pass(z, c.leave, !i)); pass(end, 0); go(q, 0, null, null, high);
  }
  { // pocket: ramp down along the inner ring, rings from the inside out, then the wall. Left about is climb cutting on an inside
    const K = P.pocket, q = op('pocket', T.end, 'Pocket', { cut: c.end }), R = T.end.d / 2, rings = []; for (let o = c.leave; ; o += c.end.ae) { const w = K.w - 2 * (R + o), d = K.d - 2 * (R + o); if (d < 0.5) break; rings.unshift([w, d, K.r - R - o]); }
    const lv = []; for (let z = -c.end.ap; z > -K.depth + 1e-6; z -= c.end.ap) lv.push(z); lv.push(-K.depth); let from = 0.5; const g0 = ring(K.x, K.y, ...rings[0], 0, false), per = 2 * (rings[0][0] + rings[0][1]), drop = per * Math.tan(c.end.ramp * Math.PI / 180); go(q, 0, g0.S.x, g0.S.y, high); go(q, 0, null, null, safe); go(q, 0, null, null, from);
    for (const z of lv) { let at = from, p = { ...q.moves.at(-1) }; while (at > z + 1e-6) for (const m of g0.M) { if (at <= z + 1e-6) break; const l = Math.hypot(m.x - p.x, m.y - p.y), n = Math.max(z, at - l / per * drop), t = at - n < l / per * drop - 1e-9 ? (at - z) / (l / per * drop) : 1; go(q, 1, p.x + (m.x - p.x) * t, p.y + (m.y - p.y) * t, n, q.f); at = n; p = { x: m.x, y: m.y }; } go(q, 1, p.x, p.y, z, q.f); go(q, 1, p.x, g0.S.y, z, q.f); go(q, 1, g0.S.x, g0.S.y, z, q.f); for (const r of rings) { const g = ring(K.x, K.y, ...r, z, false); go(q, 1, g.S.x, g.S.y, z, q.f); walk(q, g); } from = z + 0.3; go(q, 1, g0.S.x, g0.S.y, z, q.f); go(q, 0, null, null, from); }
    { const g = ring(K.x, K.y, K.w - 2 * R, K.d - 2 * R, K.r - R, -K.depth, false), l = 4; go(q, 1, g.S.x - l, g.S.y + l, -K.depth, q.f); q.moves.push({ g: 3, x: r3(g.S.x), y: r3(g.S.y), z: -K.depth, cx: g.S.x, cy: g.S.y + l, f: q.f }); walk(q, g); q.moves.push({ g: 3, x: r3(g.S.x + l), y: r3(g.S.y + l), z: -K.depth, cx: g.S.x, cy: g.S.y + l, f: q.f }); } go(q, 0, null, null, high);
  }
  const tip = T.drill.d / 2 / Math.tan(T.drill.angle / 2 * Math.PI / 180);
  for (const [key, title, z, peck] of [['spot', 'Spot the holes', -(P.holes[0].d / 2 + 0.25), 0], ['drill', 'Drill 8.5 mm through', -(P.h + tip + 1), c.drill.peck]]) { const q = op(key, T[key], title, { cut: c[key], cycle: { type: peck ? 'peck' : 'drill', z: r3(z), r: 2, peck, at: P.holes } }); P.holes.forEach((h, i) => { if (!i) { go(q, 0, h.x, h.y, high); go(q, 0, null, null, safe); } else go(q, 0, h.x, h.y, null); go(q, 0, null, null, 2); if (!peck) go(q, 1, null, null, r3(z), q.f); else for (let a = 2; a > r3(z) + 1e-9;) { if (a < 2) go(q, 0, null, null, r3(a + 1)); a = Math.max(r3(z), r3(a - peck)); go(q, 1, null, null, a, q.f); if (a > r3(z) + 1e-9) go(q, 0, null, null, 2); } go(q, 0, null, null, safe); }); go(q, 0, null, null, high); }
  ops.forEach((o, i) => { o.n = i + 1; }); return { kind: 'mill', part: P, ops, stock: st, jaws: { top: -(P.h + 2), y0: st.y0, y1: st.y1 } };
}
