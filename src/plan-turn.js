// Planner for turned parts: shape in, operations and moves out.
// Points are { z, r } in millimetres, r is a RADIUS here. The post writes X as a diameter.
import { offsetPath, heightAt, meets } from './geom.js';

const P = (z, d) => ({ z, r: d / 2 });
const L = (z, d) => ({ to: P(z, d) });
const A = (z, d, cz, cd, ccw) => ({ to: P(z, d), c: P(cz, cd), ccw });
export const r3 = v => Math.round(v * 1000) / 1000;

// A made-up gland. Nothing here comes from a real drawing.
export const GLAND = {
  name: 'Test gland', units: 'mm', length: 52, bar: 70,
  cornerMax: 0.4, // inside corners may keep a radius up to this
  od: { start: P(0, 38), pieces: [L(-2, 42), L(-22, 42), L(-22, 50), L(-34, 50), L(-42, 58), L(-46, 58), A(-49, 64, -46, 64, false), L(-52, 64)] },
  id: { start: P(0, 27), pieces: [L(-1, 25), L(-30, 25), L(-30, 20), L(-52, 20)] },
  grooves: [{ z0: -18, z1: -22, d: 38.4, name: 'thread relief' }, { z0: -26, z1: -30, d: 43.6, name: 'seal groove' }],
  thread: { d: 42, pitch: 2, z0: 0, z1: -18, name: 'M42 x 2' },
};

// height of the finished outside at z: grooves included, thread left out
export function partOD(part, z) {
  let r = heightAt(part.od.start, part.od.pieces, z);
  for (const g of part.grooves) if (z < g.z0 - 1e-9 && z > g.z1 + 1e-9) r = Math.min(r, g.d / 2);
  return r;
}
export const partID = (part, z) => heightAt(part.id.start, part.id.pieces, z, Math.min);

// tip: where the programmed point sits against the nose (Fanuc tip number).
// lead, trail: angles of the two cutting edges from the spindle line, for drawing and for the holder check
export const TURN_TOOLS = {
  rough: { t: 1, kind: 'turn', name: 'CNMG 120408 rough', nose: 0.8, tip: 3, lead: 95, trail: 5, ic: 12.7, shank: 25 },
  drill: { t: 2, kind: 'drill', name: 'Drill 20 mm, 118 deg', d: 20, angle: 118, reach: 90 },
  finish: { t: 3, kind: 'turn', name: 'DNMG 150404 finish', nose: 0.4, tip: 3, lead: 93, trail: 32, ic: 12.7, shank: 25 },
  bore: { t: 4, kind: 'bore', name: 'CCMT 060204, 16 mm bar', nose: 0.4, tip: 2, lead: 95, trail: 5, ic: 6.35, bar: 16, f1: 11, reach: 45 },
  groove: { t: 5, kind: 'groove', name: 'Groove insert 3 mm', w: 3, nose: 0, tip: 3, reach: 18, shank: 25 },
  thread: { t: 6, kind: 'thread', name: 'Thread insert 60 deg', nose: 0, tip: 8, angle: 60, left: 1.6, right: 1.9, back: 5.5, shank: 25 },
  part: { t: 7, kind: 'groove', name: 'Part-off insert 3 mm', w: 3, nose: 0, tip: 3, reach: 32, shank: 25 },
};

// Cutting values are inputs. These are only what the test starts with.
export const TURN_CUT = {
  material: '1018 steel', faceStock: 1.5, leaveX: 0.5, leaveZ: 0.1,
  rough: { v: 180, f: 0.3, ap: 2.5 }, finish: { v: 180, f: 0.12 },
  drill: { rpm: 398, f: 0.2, peck: 10 }, bore: { v: 180, f: 0.12, ff: 0.08, ap: 1 },
  groove: { v: 90, f: 0.06 }, thread: { rpm: 758, first: 0.36, min: 0.05, last: 0.03, spring: 1 }, part: { v: 80, f: 0.05 },
};

// the way of the programmed point: middle of the nose, then shifted to the imaginary tip
function tipPath(start, pieces, n, side) {
  const w = offsetPath(start, pieces, n, side), m = p => ({ z: p.z - n, r: p.r + (side > 0 ? -n : n) });
  return { start: m(w.start), pieces: w.pieces.map(s => s.c ? { to: m(s.to), c: m(s.c), ccw: s.ccw } : { to: m(s.to) }) };
}

export function planTurn(part, T, c) {
  const ops = [], R0 = part.bar / 2, clear = 2, face = c.faceStock, home = R0 + 5;
  const op = (key, tool, title, more) => { const q = { key, tool, title, moves: [], ...more }; ops.push(q); return q; };
  const rapid = (q, z, r) => q.moves.push({ g: 0, z: r3(z), r }), feed = (q, z, r, f) => q.moves.push({ g: 1, z, r, f });
  const follow = (q, W, f) => { for (const s of W) q.moves.push(s.c ? { g: s.ccw ? 3 : 2, z: s.to.z, r: s.to.r, c: s.c, f } : { g: 1, z: s.to.z, r: s.to.r, f }); };
  const last = part.od.pieces.at(-1).to.r, through = part.id.pieces.at(-1).to.r;

  // Outside shape, longer at both ends: the tool comes in from the air, and the part-off slot falls into turned material
  const cut = part.length + T.part.w + 1, lead = part.od.start;
  const od = { start: { z: clear, r: lead.r - clear }, pieces: [{ to: lead }, ...part.od.pieces.slice(0, -1), { to: { z: -cut, r: last } }] };
  const fin = tipPath(od.start, od.pieces, T.finish.nose, 1), at = { z: r3(clear), r: R0 + 1 };

  { // 1 face
    const q = op('face', T.rough, 'Face the front', { cut: c.rough }), n = Math.max(1, Math.ceil(face / c.rough.ap - 1e-9)), in0 = -2 * T.rough.nose;
    rapid(q, face + clear, home);
    for (let i = 1; i <= n; i++) { const z = r3(face * (1 - i / n)); rapid(q, z, q.moves.at(-1).r); feed(q, z, in0, c.rough.f); rapid(q, z + clear, in0); rapid(q, z + clear, home); }
  }
  { // 2 rough the outside. One set of data feeds both the canned cycle and the long form
    const q = op('rough', T.rough, 'Rough the outside', { cut: c.rough, cycle: { type: 'rough', at, path: fin, ap: c.rough.ap, lift: 0.5, leaveR: c.leaveX / 2, leaveZ: c.leaveZ } });
    roughLong(q, q.cycle, c.rough.f);
  }
  { // 3 drill
    const tip = T.drill.d / 2 / Math.tan(T.drill.angle / 2 * Math.PI / 180), bottom = r3(-(cut + tip + 1));
    const q = op('drill', T.drill, `Drill ${T.drill.d} mm through`, { cut: c.drill, cycle: { type: 'peck', at: { z: clear, r: 0 }, z: bottom, peck: c.drill.peck, lift: 0.5 } });
    rapid(q, clear, home); rapid(q, clear, 0);
    for (let z = clear; z > bottom + 1e-9;) { z = Math.max(bottom, r3(z - c.drill.peck)); feed(q, z, 0, c.drill.f); if (z > bottom + 1e-9) rapid(q, z + 0.5, 0); }
    rapid(q, clear, 0); rapid(q, clear, home);
  }
  { // 4 bore: level cuts, then the shape in one go
    const W = part.id.pieces, k = W.findIndex((s, i) => i && Math.abs(s.to.z - W[i - 1].to.z) < 1e-9), floor = W[k - 1].to, small = W[k].to.r, n = T.bore.nose;
    const id = { start: { z: clear / 2, r: part.id.start.r + clear / 2 }, pieces: [{ to: part.id.start }, ...W.slice(0, k), { to: { z: floor.z, r: small - 0.1 } }] }, w = tipPath(id.start, id.pieces, n, -1);
    const q = op('bore', T.bore, 'Bore and chamfer', { cut: c.bore }), inR = r3(small - 0.5), end = floor.r - c.leaveX / 2, lv = [];
    for (let r = small + c.bore.ap; r < end - 1e-6; r += c.bore.ap) lv.push(r3(r)); lv.push(r3(end));
    rapid(q, clear, home); rapid(q, clear, inR);
    for (const r of lv) { rapid(q, clear, r); feed(q, r3(floor.z + c.leaveZ), r, c.bore.f); feed(q, r3(floor.z + c.leaveZ + 0.3), r3(r - 0.3), c.bore.f); rapid(q, clear, r3(r - 0.3)); }
    rapid(q, w.start.z, w.start.r); follow(q, w.pieces, c.bore.ff); const e = q.moves.at(-1); feed(q, r3(e.z + 0.3), inR, c.bore.f); rapid(q, clear, inR); rapid(q, clear, home);
  }
  { // 5 finish the outside
    const q = op('finish', T.finish, 'Finish the outside', { cut: c.finish, cycle: { type: 'finish', at, path: fin } });
    rapid(q, at.z, at.r); rapid(q, at.z, fin.start.r); feed(q, fin.start.z, fin.start.r, c.finish.f); follow(q, fin.pieces, c.finish.f);
    feed(q, fin.pieces.at(-1).to.z, at.r, c.finish.f); rapid(q, at.z, at.r);
  }
  { // 6 grooves: plunge side by side, then once along the floor. The programmed point is the corner toward the chuck
    const q = op('groove', T.groove, 'Grooves', { cut: c.groove }), w = T.groove.w; rapid(q, clear, home);
    for (const g of part.grooves) {
      const b = g.d / 2, a = r3(g.z0 - w), e = r3(g.z1), top = r3(Math.max(heightAt(part.od.start, part.od.pieces, g.z0 + 0.01), heightAt(part.od.start, part.od.pieces, g.z1 - 0.01)) + 1), way = [];
      for (let z = a; ; z = Math.max(e, r3(z - w * 0.8))) { way.push(z); if (z <= e + 1e-9) break; }
      rapid(q, a, home); rapid(q, a, top);
      for (const z of way) { rapid(q, z, top); feed(q, z, b + 0.05, c.groove.f); rapid(q, z, top); }
      rapid(q, a, top); feed(q, a, b, c.groove.f); feed(q, e, b, c.groove.f); feed(q, e, top, c.groove.f); rapid(q, e, home);
    }
  }
  { // 7 thread. Height 0.61343 x pitch for an outside ISO thread. Each pass takes about the same area
    const t = part.thread, C = c.thread, k = r3(0.61343 * t.pitch), major = t.d / 2, zs = r3(t.z0 + 3 * t.pitch), ze = r3((part.grooves[0].z0 + part.grooves[0].z1) / 2), half = Math.tan(Math.PI / 6), D = [];
    const q = op('thread', T.thread, `Thread ${t.name}`, { cut: { ...C, f: t.pitch }, cycle: { type: 'thread', at: { z: zs, r: major + clear }, z: ze, root: r3(major - k), k, first: C.first, min: C.min, last: C.last, spring: C.spring, pitch: t.pitch, angle: 60 } });
    for (let n = 1, d = 0; ; n++) { let to = C.first * Math.sqrt(n); if (to - d < C.min) to = d + C.min; if (to >= k - C.last - 1e-6) { D.push(k - C.last); break; } D.push(to); d = to; }
    if (C.last > 0) D.push(k); for (let i = 0; i < C.spring; i++) D.push(k); q.depths = D.map(r3);
    rapid(q, zs, home); rapid(q, zs, major + clear);
    for (const d of q.depths) { const z = r3(zs - d * half), r = r3(major - d); rapid(q, z, major + clear); rapid(q, z, r); q.moves.push({ g: 33, z: ze, r, f: t.pitch }); rapid(q, ze, major + clear); }
    rapid(q, zs, major + clear); rapid(q, zs, home);
  }
  { // 8 part off
    const q = op('part', T.part, 'Part off', { cut: c.part }), z = r3(-(part.length + T.part.w)); rapid(q, clear, home); rapid(q, z, home); rapid(q, z, last + 1); feed(q, z, through - 0.6, c.part.f); rapid(q, z, home);
  }
  ops.forEach((x, i) => { x.n = i + 1; });
  return { kind: 'turn', part, ops, cut, stock: { r: R0, z0: face, jaw: -(cut + 14), jawR: 105 } };
}

// Roughing written out: level cuts up to the shape plus what is left on, 45 degree lift, then once along the shape
export function roughLong(q, C, f) {
  const up = p => ({ z: p.z + C.leaveZ, r: p.r + C.leaveR }), S = up(C.path.start), zs = C.at.z, M = q.moves;
  const W = C.path.pieces.map(s => s.c ? { to: up(s.to), c: up(s.c), ccw: s.ccw } : { to: up(s.to) }), end = W.at(-1).to.z;
  M.push({ g: 0, z: zs, r: C.at.r });
  for (let r = C.at.r - C.ap; r > S.r + 1e-6; r -= C.ap) {
    const hit = meets(S, W, r), z = hit === null ? end : hit; if (z >= zs - 0.05) break;
    M.push({ g: 0, z: zs, r }, { g: 1, z, r, f }, { g: 1, z: z + C.lift, r: r + C.lift, f }, { g: 0, z: zs, r: r + C.lift });
  }
  M.push({ g: 0, z: zs, r: S.r }, { g: 1, z: S.z, r: S.r, f });
  for (const s of W) M.push(s.c ? { g: s.ccw ? 3 : 2, z: s.to.z, r: s.to.r, c: s.c, f } : { g: 1, z: s.to.z, r: s.to.r, f });
  M.push({ g: 1, z: end, r: C.at.r, f }, { g: 0, z: zs, r: C.at.r });
}
