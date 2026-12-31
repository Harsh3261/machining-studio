// Time for each tool, and two programs on one clock when they wait for each other. Estimates: cutting time follows from the feeds; the rest uses the given rates.
export const RATES = { rapid: 24000, change: 1.5, mill: 5 }; // mm/min, seconds for a lathe turret or a mill tool change
export function times(R, rates = {}) { const r = { ...RATES, ...rates }, L = R.ops.filter(o => !o.turnOnly).map(o => ({ run: o.run, T: o.T, n: o.n, notes: o.notes, name: o.name, cut: o.min, fast: (o.fast || 0) / r.rapid + (R.kind === 'mill' ? 0.02 : 0) })), out = []; for (const o of L) { const q = out.at(-1); if (q && q.T === o.T && q.run === o.run) { q.cut += o.cut; q.fast += o.fast; } else out.push({ ...o, change: (R.kind === 'mill' ? r.mill : r.change) / 60 }); } return out.map(o => ({ ...o, all: o.cut + o.fast + o.change })); }
// wait codes: M numbers of 100 and up. Pairs are only a guess until the builder's list says so
export function waits(blocks2, known = {}) {
  const say = Object.entries(known).filter(([, t]) => /\bWAIT|\bSYNC/i.test(t)).map(([m]) => +m); // when the codes are known, only those count
  const M = blocks2.map(B => B.flatMap(b => b.M.filter(m => say.length ? say.includes(m) : m >= 100 && m !== null && !(m in known)).map(m => ({ m, n: b.n })))), inBoth = new Set(M[0].map(q => q.m).filter(m => M[1].some(p => p.m === m))), tens = new Set([...inBoth].map(m => Math.floor(m / 100))), seq = M.map(L => L.filter(q => inBoth.has(q.m))), F = [];
  if (inBoth.size < 2) return { pairs: [], F, codes: [] }; const s0 = seq[0].map(q => q.m).join(), s1 = seq[1].map(q => q.m).join(), pairs = []; let i = 0, j = 0, ok = true; while (i < seq[0].length && j < seq[1].length) { if (seq[0][i].m === seq[1][j].m) { pairs.push([seq[0][i].n, seq[1][j].n, seq[0][i].m]); i++; j++; } else { ok = false; F.push({ kind: 'order', a: seq[0][i], b: seq[1][j] }); break; } } if (ok && s0 !== s1) F.push({ kind: 'count', a: seq[0][i], b: seq[1][j] });
  // a code of the same hundred that only one side has
  M.forEach((L, k) => { for (const q of L) if (!inBoth.has(q.m) && [...tens].some(t => t === Math.floor(q.m / 100) && [...inBoth].filter(m => Math.floor(m / 100) === t).length >= 2)) F.push({ kind: 'alone', run: k, a: q }); }); return { pairs, F, codes: [...inBoth] };
}
// both programs on one clock: bars { run, T, from, to } and the time spent waiting
export function clock(R, pairs, rates) {
  const T = times(R, rates), at = [0, 0], bars = [], wait = [0, 0], cut = [[], []]; for (const t of T) cut[t.run].push(t); const idx = [0, 0], upto = (k, n) => { while (idx[k] < cut[k].length && cut[k][idx[k]].n <= n) { const t = cut[k][idx[k]++]; bars.push({ run: k, T: t.T, n: t.n, name: t.name || t.notes?.[0] || '', from: at[k], to: at[k] + t.all }); at[k] += t.all; } };
  for (const [a, b, m] of pairs) { upto(0, a); upto(1, b); const t = Math.max(...at); for (const k of [0, 1]) if (t - at[k] > 1e-6) { bars.push({ run: k, wait: true, m, from: at[k], to: t }); wait[k] += t - at[k]; at[k] = t; } } upto(0, 1e9); upto(1, 1e9); return { bars, wait, total: Math.max(...at), alone: at };
}
