// Puts the measured faces of the 3D model into words. Input: the faces from measure() in model.js, the cut R, a tolerance in mm.
// Each row: { name, where, T, op, state, text, off, n }. state: deep | shift | left | uncut | ok | thread
const D = 180 / Math.PI, short = U => v => U.num(v).replace(/(\.\d{3})\d+$/, '$1'), near = (a, b, e = 0.05) => Math.abs(a - b) < e;
export function rows(R, faces, tol, U) {
  const lathe = R.kind === 'lathe', big = Math.max(0.5, tol * 10), L = [], num = U.num, size = U.size;
  for (const f of faces) {
    const spot = short(U), g = f.g, op = f.k >= 0 ? R.ops[f.k] : null, run = op ? op.run : 0, c = g.c; let name, where = '', cut = null; const e = f.mid;
    if (lathe) {
      const z = v => num(v - (R.runs[run]?.shift || 0)), centre = Math.hypot(c[0], c[1]), along = g.d ? Math.abs(g.d[2]) > 0.999 : g.n ? Math.abs(g.n[2]) > 0.999 : false, C = () => `C${Math.round(((Math.atan2(-c[1], c[0]) * D) % 360 + 360) % 360)}`;
      if (g.kind === 'round' && along && centre < 0.1) { const ends = [g.lo, g.hi].map(v => c[2] + (v - (g.lo + g.hi) / 2) * Math.sign(g.d[2])).sort((a, b) => a - b); name = `${g.hollow ? 'Bore' : 'Diameter'} ${size(g.R * 2)}`; where = `Z${z(ends[1])} to Z${z(ends[0])}`; cut = size(2 * g.R + (g.hollow ? -2 : 2) * e); }
      else if (g.kind === 'flat' && along) { name = centre < 1 || !op?.live ? 'Face' : 'Bottom of a slot or hole'; where = `Z${z(c[2])}${op?.live ? ', ' + C() : ''}`; cut = 'Z' + z(c[2] + e * g.n[2]); }
      else if (g.kind === 'round' && along) { name = `${g.hollow ? 'Hole' : 'Boss'} ${size(g.R * 2)}`; where = `${C()}, on a ${size(Math.round(centre * 2 / U.step) * U.step)} circle`; }
      else if ((g.kind === 'cone' || g.kind === 'curved') && Math.hypot(c[0], c[1]) < 1) { name = g.kind === 'cone' ? 'Taper or chamfer' : 'Rounded corner'; where = `near Z${spot(c[2] - (R.runs[run]?.shift || 0))}`; } else { name = g.kind === 'flat' ? 'Side of a slot or flat' : 'Shaped face'; where = `${C()}, near Z${spot(c[2] - (R.runs[run]?.shift || 0))}`; }
    } else {
      const a = (R.flip ? -1 : 1) * (op?.a || 0) / D, turn = v => [v[0], v[1] * Math.cos(a) + v[2] * Math.sin(a), -v[1] * Math.sin(a) + v[2] * Math.cos(a)], p = turn(c), zero = op ? R.zeros?.[op.w] ?? 0 : 0, side = op && !R.box ? `, side A${+(op.a || 0)}` : '';
      if (g.kind === 'flat') { const n = turn(g.n); if (Math.abs(n[2]) > 0.999) { name = near(p[2] - zero, 0, 0.3) ? 'Top face' : 'Flat floor'; where = `Z${num(p[2] - zero)}${side}`; cut = 'Z' + num(p[2] + e * n[2] - zero); } else if (Math.abs(n[0]) > 0.999) { name = 'End or side face'; where = `X${num(p[0])}${side}`; cut = 'X' + num(p[0] + e * n[0]); } else { name = 'Wall'; where = `near X${spot(p[0])} Y${spot(p[1])}${side}`; } }
      else if (g.kind === 'round') { const d = turn(g.d), up = Math.abs(d[2]) > 0.999; name = `${g.hollow ? 'Hole or corner' : 'Round'} ${size(g.R * 2)}`; where = up ? `X${spot(p[0])} Y${spot(p[1])}${side}` : `near X${spot(c[0])}`; } else { name = g.kind === 'cone' ? 'Taper, chamfer or drill point' : 'Shaped face'; where = `near X${spot(p[0])} Y${spot(p[1])}${side}`; }
    }
    const stands = f.lump && f.lump.area > 0.5 && !f.th, worst = Math.abs(f.p10) > Math.abs(f.p90) ? f.p10 : f.p90; let state = 'ok', text = 'On size', off = 0;
    if (f.k < 0 && f.p10 < -tol) { state = 'deep'; off = -f.p10; text = `No metal here to cut: the raw piece is ${off > 2.4 ? 'more than ' : ''}${num(off)} short`; }
    else if (f.k < 0 || f.mid > big) { state = 'uncut'; off = f.p90; text = f.k < 0 && f.p90 < tol ? 'The raw surface is already here' : `Not cut in this program. Up to ${num(Math.max(f.hi, 0))} of metal is left`; if (f.k < 0 && f.p90 < tol) state = 'ok'; }
    else if (f.p10 < -tol && f.p90 > tol) { state = 'shift'; off = Math.max(-f.p10, f.p90); text = `Out of place: ${num(-f.p10)} too deep on one side, ${num(f.p90)} left on the other`; }
    else if (f.p10 < -tol) { state = 'deep'; off = -f.p10; text = f.p90 < -tol || near(f.p10, f.p90, tol) ? `Cut ${num(-f.mid)} too deep${cut ? `, to ${cut}` : ''}` : `Cut up to ${num(-f.p10)} too deep in part of it`; }
    else if (f.p90 > tol && !(stands && f.mid <= tol)) { state = 'left'; off = f.p90; text = f.p10 > tol || near(f.p10, f.p90, tol) ? `${num(f.mid)} of metal left on${cut ? `, at ${cut}` : ''}` : `Up to ${num(f.p90)} left in part of it`; }
    else if (stands) { state = 'left'; off = f.hi; text = `Metal is left standing on ${f.lump.part < 0.01 ? 'under 1' : Math.round(f.lump.part * 100)}% of it${R.kind === 'mill' ? (q => `, as near X${short(U)(q[0])} Y${short(U)(q[1])}`)(R.box ? f.lump.at : [f.lump.at[0], f.lump.at[1]]) : ''}`; }
    else if (f.hi > tol * 2) text = `On size. ${num(f.hi)} stays in a corner`;
    if (f.th && state !== 'uncut') { if (state !== 'ok') text = `Thread. ${text}: models often show a thread at another size`; state = state === 'ok' ? 'ok' : 'thread'; }
    L.push({ fs: [f.f], name, where, T: op?.T ?? null, op, k: f.k, state, text, off, worst, at: f.at, n: 1, area: f.area });
  }
  // halves of one hole, and holes that came out alike, share a line
  const M = new Map(); for (const r of L) { const k = `${r.name}|${r.where}|${r.T}|${r.state}|${r.state === 'ok' ? '' : r.text}`; const o = M.get(k); if (o) { o.area += r.area; o.fs.push(...r.fs); continue; } M.set(k, r); }
  const G = new Map(); for (const r of M.values()) { let k = `${r.name}|${r.T}|${r.state}|${r.state === 'ok' ? '' : r.text}`; if (r.state !== 'ok') for (const [q, o] of G) if (o.name === r.name && o.T === r.T && o.state === r.state && Math.abs(o.off - r.off) < Math.max(tol, 0.12 * o.off) && o.text.replace(/[\d.]+/g, '') === r.text.replace(/[\d.]+/g, '')) { k = q; break; } if (!/^(Hole|Wall|Side of|Taper|Bottom|Shaped|Rounded|Flat floor|End or)/.test(r.name) || !G.has(k)) { G.set(G.has(k) ? k + r.where : k, r); continue; } const o = G.get(k); o.n++; o.area += r.area; o.fs.push(...r.fs); if (r.off > o.off) { o.off = r.off; o.text = r.text; } }
  const rank = { deep: 0, shift: 1, left: 2, uncut: 3, thread: 4, ok: 5 }; return [...G.values()].sort((a, b) => rank[a.state] - rank[b.state] || (a.state === 'ok' ? b.area - a.area : b.off - a.off));
}
// places where a tool went into metal that the model keeps, and which the faces above do not already tell
export function strays(R, list, L, tol) { const told = new Set(L.filter(r => r.state === 'deep' || r.state === 'shift').map(r => r.k)); const one = new Set(); return list.filter(z => z.kind === 'deep' && z.d > tol * 1.5 && !told.has(z.op) && !one.has(z.op) && one.add(z.op)).slice(0, 4); }
// lumps of metal that stand where the model has none, each with its place. Not told again for a face that this program does not cut at all
export function lumps(R, list, L, tol) {
  const lathe = R.kind === 'lathe', near = (z, p) => p && (lathe ? [2] : [0, 1, 2]).every(k => p[k] > z.lo[k] - 3 && p[k] < z.hi[k] + 3), seen = new Set(), out = []; // round the spindle one lump can count as many
  for (const z of list) { if (z.kind !== 'left' || z.d <= Math.max(0.5, tol * 1.5) || z.v <= 8 || L.some(r => r.state === 'uncut' && near(z, r.at)) || (R.loose || []).some(l => near(z, l.at))) continue; /* an offcut that has come loose is told elsewhere */ const size = z.lo.map((v, k) => z.hi[k] - v + 2 * tol), k = lathe ? `${z.p[2].toFixed(0)}|${size[2].toFixed(0)}` : out.length; if (seen.has(k)) continue; seen.add(k); out.push({ ...z, size }); } return out.slice(0, 8);
}
export function tally(L) { const c = { deep: 0, shift: 0, left: 0, uncut: 0, thread: 0, ok: 0 }; for (const r of L) c[r.state] += r.n; return c; }
