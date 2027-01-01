// Writes the plan for a machining centre.
export const MILL_CONTROLS = {
  fanuc: { name: 'Fanuc type mill', ext: 'nc', percent: true, number: 'O2001', up: ['G91 G28 Z0.', 'G90'], last: ['G91 G28 Y0.', 'G90'], start: ['G17 G40 G49 G80 G90 G94'] },
  haas: { name: 'Haas NGC mill', ext: 'nc', percent: true, number: 'O02001', up: ['G53 G0 Z0.'], last: ['G53 G0 Y0.'], start: ['G17 G40 G49 G80 G90 G94'] },
  linuxcnc: { name: 'LinuxCNC mill', ext: 'ngc', percent: false, up: ['G53 G0 Z0'], last: [], start: ['G17 G40 G49 G80 G90 G94 G91.1', 'G64 P0.005'] },
};
export function postMill(plan, q) {
  const C = MILL_CONTROLS[q.control], inch = q.unit === 'in', k = inch ? 1 / 25.4 : 1, dp = inch ? 4 : 3, out = [], num = (v, d = dp) => { const t = (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d); return d ? t.replace(/0+$/, '') : t; }, up = s => String(s).toUpperCase().replace(/[^\w .,=\-]/g, ' ').slice(0, 58), say = s => out.push(`(${up(s)})`), W = (l, v) => l + num(v * k), F = f => 'F' + num(f * k, inch ? 3 : 1);
  if (C.percent) out.push('%'); if (C.number) out.push(`${C.number} (${up(plan.part.name)})`); else say(plan.part.name); say(`FOR ${q.machine || 'NO MACHINE NAMED'}`); say(`CONTROL ${C.name}`); say('ZERO FRONT LEFT CORNER, TOP OF THE FINISHED PART'); say('TEST FILE - NOT PROVEN ON ANY MACHINE'); out.push(inch ? 'G20' : 'G21', ...C.start);
  let tool = null; for (const o of plan.ops) {
    const T = o.tool; out.push(''); say(`${o.n} ${o.title}`); let x = null, y = null, z = null, f = null; const rpm = Math.min(o.rpm, q.maxRpm || 1e9), ff = o.f * rpm / o.rpm;
    const go = m => { const w = [`G${m.g}`]; let i = ''; if (m.g > 1) i = ` I${num((m.cx - x.v) * k, dp + 1)} J${num((m.cy - y.v) * k, dp + 1)}`; if (!x || W('X', m.x) !== x.t) w.push(W('X', m.x)); if (!y || W('Y', m.y) !== y.t) w.push(W('Y', m.y)); if (!z || W('Z', m.z) !== z.t) w.push(W('Z', m.z)); x = { v: m.x, t: W('X', m.x) }; y = { v: m.y, t: W('Y', m.y) }; z = { v: m.z, t: W('Z', m.z) }; if (w.length === 1) return; let t = w.join(' ') + i; if (m.g && F(ff) !== f) t += ' ' + (f = F(ff)); out.push(t); };
    const a = o.moves[0]; if (tool !== T.t) { if (tool !== null) { out.push('M9', ...C.up, 'M1'); } else out.push(...C.up); say(`T${T.t} ${T.name}`); out.push(`T${T.t} M6`, 'G54', `S${rpm} M3`, `G0 ${W('X', a.x)} ${W('Y', a.y)}`, `G43 H${T.t} ${W('Z', a.z)} M8`); tool = T.t; } else { out.push(`S${rpm} M3`, `G0 ${W('X', a.x)} ${W('Y', a.y)}`); } x = { v: a.x, t: W('X', a.x) }; y = { v: a.y, t: W('Y', a.y) }; z = { v: a.z, t: W('Z', a.z) };
    if (o.cycle && !q.long) { const Y = o.cycle; go(o.moves[1]); Y.at.forEach((h, i) => out.push(i ? `${W('X', h.x)} ${W('Y', h.y)}` : `G98 ${Y.peck ? 'G83' : 'G81'} ${W('X', h.x)} ${W('Y', h.y)} ${W('Z', Y.z)} ${W('R', Y.r)}${Y.peck ? ' ' + W('Q', Y.peck) : ''} ${F(ff)}`)); out.push('G80'); x = { v: Y.at.at(-1).x, t: W('X', Y.at.at(-1).x) }; y = { v: Y.at.at(-1).y, t: W('Y', Y.at.at(-1).y) }; go(o.moves.at(-1)); continue; }
    for (const m of o.moves.slice(1)) go(m);
  }
  out.push('', 'M9', ...C.up, 'M5', ...C.last, 'M30'); if (C.percent) out.push('%'); return out.join('\n') + '\n';
}
