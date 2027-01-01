// Tool holders as simple shapes, drawn for this app from basic sizes: the nut of a collet chuck, the collar of a taper, the lead angle of a
// turning holder. Not copied from any maker's model, and not exact. Good enough to warn with; measure the real one before trusting a small gap. All mm.

// spindle tapers: collar diameter, and where it starts and ends below the face of the spindle
export const TAPERS = { CAT40: ['CAT40', 63.5, 3.2, 19.05, 45], BT40: ['BT40', 63, 2, 27, 45], CAT50: ['CAT50', 98.4, 3.2, 19.05, 64], BT50: ['BT50', 100, 3, 38, 64], HSK63: ['HSK-A63', 63, 0, 26, 45] };
// collet chucks: nut diameter, nut length, largest shank
export const ER = { er16: [28, 17.5, 10], er20: [34, 19, 13], er25: [42, 20, 16], er32: [50, 22.5, 20], er40: [63, 25.5, 26] };
export const MILL_HOLD = { er16: 'ER16', er20: 'ER20', er25: 'ER25', er32: 'ER32', er40: 'ER40', side: 'Side lock', shrink: 'Shrink fit', hyd: 'Hydraulic', arbor: 'Face mill arbor', keyless: 'Drill chuck' };
export const LIVE_HOLD = { er16: 'ER16', er20: 'ER20', er25: 'ER25', er32: 'ER32', er40: 'ER40' };

export const shankOf = t => t.sh || (t.neck && ['slot', 'threadmill'].includes(t.kind) ? Math.min(31.75, Math.max(6, t.neck)) : 0) || (t.kind === 'port' ? Math.min(25.4, Math.max(12.7, t.big || t.d)) : Math.min(31.75, Math.max(t.kind === 'tap' ? Math.max(6, t.d * 0.8) : t.d, 3)));
export function guessHold(t) { if (t.kind === 'face') return 'arbor'; const s = shankOf(t); return s <= 20.1 ? 'er32' : s <= 26.1 ? 'er40' : 'side'; }
// how far the tip stands out of the holder when nobody has said
const outOf = t => t.out || (t.kind === 'face' ? 45 : t.kind === 'port' ? (t.len || 20) + 40 : t.kind === 'drill' ? Math.max(50, Math.min(160, t.d * 8)) : ['flat', 'bore'].includes(t.kind) ? Math.max(60, Math.min(160, t.d * 4)) : Math.max(38, Math.min(76, t.d * 3.4)));
// a milling tool in its holder, as round pieces above the tip: [from, to, radius, true when it cuts]
export function millHolder(t, taper = 'CAT40') {
  const kind = MILL_HOLD[t.hk] ? t.hk : guessHold(t), T = TAPERS[taper] || TAPERS.CAT40, s = shankOf(t), out = outOf(t), G = t.hl || 101.6, P = []; let r0, tight = false;
  if (ER[kind]) { const [d, l, max] = ER[kind]; r0 = d / 2; tight = s > max + 0.05; P.push([0, G - T[3], r0]); void l; } else if (kind === 'side') { r0 = Math.max(12.7, s / 2 + (s > 18 ? 12.7 : 9.5)); P.push([0, G - T[3], r0]); } else if (kind === 'shrink') { r0 = Math.max(10, s / 2 + 5.5); P.push([0, 18, r0], [18, 40, r0 + 1.7], [40, G - T[3], Math.min(T[1] / 2, r0 + 4)]); } else if (kind === 'hyd') { r0 = Math.max(13, s / 2 + 9.5); P.push([0, Math.min(38, G - T[3]), r0], [Math.min(38, G - T[3]), G - T[3], Math.min(T[1] / 2, r0 + 8.5)]); }
  else if (kind === 'arbor') { r0 = Math.min(t.d / 2 * 0.86, 48); P.push([0, G - T[3], r0]); } else { r0 = 10; P.push([0, 8, 10], [8, G - T[3], 17.5]); }
  P.push([G - T[3], G - T[2], T[1] / 2], [G - T[2], G + 0.1, T[1] / 2 * 0.7], [G, G + 160, T[4]]); const pieces = P.filter(p => p[1] > p[0]).map(([a, b, r]) => [a + out, b + out, r, false]);
  const cut = t.kind === 'port' ? [[0, t.len || 20, t.d / 2, true], [t.len || 20, out, (t.big || t.d * 1.7) / 2, true]] : t.neck && t.w && ['slot', 'threadmill'].includes(t.kind) ? [[0, t.w, t.d / 2, true], [t.w, Math.max(out, t.w + 1), t.neck / 2, true]] : [[0, out, t.d / 2, true]]; return { kind, out, r0, tight, shank: s, gauge: G, pieces: [...cut, ...pieces] };
}
// a driven tool on a lathe: collet nut and body of the driven head
export function liveHolder(t) { const kind = ER[t.hk] ? t.hk : shankOf(t) <= 16.05 ? 'er25' : shankOf(t) <= 20.05 ? 'er32' : 'er40', [d, l, max] = ER[kind], out = t.out || Math.max(30, Math.min(70, t.d * 3)); return { kind, out, r0: d / 2, tight: shankOf(t) > max + 0.05, pieces: [[0, out, t.d / 2, true], [out, out + l, d / 2, false], [out + l, out + l + 110, 32, false]] }; }

const box = (a, b, r0, r1) => [[Math.min(a, b), r0], [Math.max(a, b), r0], [Math.max(a, b), r1], [Math.min(a, b), r1]];
export const LEAD = { 80: 95, 55: 93, 35: 93, 60: 91 };
// what stands behind the insert on a lathe, around the programmed point in the (z, r) plane, as convex shapes. side: -1 when the chuck lies toward Z minus
export function latheHolder(t, side, op) {
  const s = side, bar = (a, b, mid, R) => ({ z0: Math.min(a, b), z1: Math.max(a, b), mid, R, poly: box(a, b, mid - R, mid + R) }), inside = t.kind === 'bore' || t.kind === 'idgroove' || (t.kind === 'thread' && t.inside);
  if (inside) { const near = Math.min(...(op?.seg || []).filter(m => m.k === 'feed' || m.k === 'g71' || m.k === 'g76' || m.k === 'thread').map(m => Math.min(m.a.r, m.b.r)), 60), R = t.bar ? t.bar / 2 : Math.min(12.7, Math.max(5, (near + 2) * 0.55)), b = bar(-s * 3, -s * 150, -R - (t.kind === 'bore' ? 1.5 : t.kind === 'idgroove' && t.reach ? t.reach : 3), R); return { bar: b, list: [b.poly], dia: 2 * R }; }
  if (t.kind === 'face') { const b = bar(-s * 23, -s * 140, -2, 14); return { bar: b, list: [b.poly] }; } if (t.kind === 'groove') { const f = box(s * 1, -s * 21, t.reach || 14, 150); return { flat: f, list: [f] }; } if (t.kind === 'thread') { const f = box(s * 4, -s * 20, 7, 150); return { flat: f, list: [f] }; }
  if (t.kind === 'turn') { // a head that follows the insert, then the shank: the tip stands 1.25 shank widths from the far side of the shank
    const sh = t.sh || 25.4, f = sh * 1.25, h = { 80: 32, 55: 38, 35: 54, 60: 32 }[t.angle] || 32, lead = (LEAD[t.angle] || 95) - 90, trail = 180 - lead - 90 - t.angle, D = Math.PI / 180, le = 12, c = 1.2, head = [[le * Math.tan(lead * D) + c, le], [h * Math.tan(lead * D) + c, h], [f, h], [f, f * Math.tan(trail * D) + c], [le * Math.cos(trail * D), le * Math.sin(trail * D) + c]].map(([u, r]) => [-s * u, r]), shank = box(-s * (f - sh), -s * f, h, h + 110); const flat = s > 0 ? head : head.slice().reverse(); return { flat, shank, list: [flat, shank], trail }; }
  return { list: [] };
}
