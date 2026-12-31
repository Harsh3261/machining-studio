// Writes the plan as text for one control. A control is data where data is enough; the cycles are the small code hooks.
export const TURN_CONTROLS = {
  fanuc: { name: 'Fanuc type, G-code system A', ext: 'nc', percent: true, number: 'O1001', start: ['G18 G40 G80 G99'], clamp: s => `G50 S${s}`, home: ['G28 U0.', 'G28 W0.'], tool: (t, o) => [`T${t}${o}`], cycles: 'two-line', thread: 'G32', wcs: 'G54', perRev: 'G99' },
  haas: { name: 'Haas NGC lathe', ext: 'nc', percent: true, number: 'O01001', start: ['G18 G40 G80 G99'], clamp: s => `G50 S${s}`, home: ['G53 G0 X0.', 'G53 G0 Z0.'], tool: (t, o) => [`T${t}${o}`], cycles: 'one-line', thread: 'G32', wcs: 'G54', perRev: 'G99' },
  linuxcnc: { name: 'LinuxCNC lathe', ext: 'ngc', percent: false, number: null, start: ['G7 G18 G40 G80 G90 G91.1', 'G64 P0.005'], clamp: null, home: ['G53 G0 X0', 'G53 G0 Z0'], tool: (t, o) => [`T${+t} M6`, `G43 H${+o}`], cycles: 'none', thread: 'G33', wcs: 'G54', perRev: 'G95' },
};
const two = n => String(n).padStart(2, '0');

export function postTurn(plan, q) {
  const C = TURN_CONTROLS[q.control], inch = q.unit === 'in', k = inch ? 1 / 25.4 : 1, dp = inch ? 4 : 3, long = q.long || C.cycles === 'none', out = [];
  const num = (v, d = dp) => { let s = (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace(/0+$/, ''); return s; }; // always keeps the decimal point
  const X = r => 'X' + num(2 * r * k), Z = z => 'Z' + num(z * k), F = f => 'F' + num(f * k, inch ? 5 : 4), up = s => String(s).toUpperCase().replace(/[^\w .,=\-]/g, ' ').slice(0, 58), say = s => out.push(`(${up(s)})`);
  const speed = o => o.cut.rpm ? `G97 S${Math.round(Math.min(o.cut.rpm, q.maxRpm))} M3` : q.control === 'linuxcnc' ? `G96 D${q.maxRpm} S${Math.round(o.cut.v / (inch ? 0.3048 : 1))} M3` : `G96 S${Math.round(o.cut.v / (inch ? 0.3048 : 1))} M3`;
  if (C.percent) out.push('%'); if (C.number) out.push(`${C.number} (${up(plan.part.name)})`); else say(plan.part.name);
  say(`FOR ${q.machine || 'NO MACHINE NAMED'}`); say(`CONTROL ${C.name}`); say(`BAR ${plan.part.bar} MM  ZERO AT THE FINISHED FRONT FACE`); say('TEST FILE - NOT PROVEN ON ANY MACHINE'); if (q.build) say(`BUILD ${q.build}`);
  out.push(inch ? 'G20' : 'G21', ...C.start, C.wcs);
  let N = 100, tool = null; const seq = {};
  for (const o of plan.ops) {
    const T = o.tool; out.push(''); say(`${o.n} ${o.title}`);
    if (tool !== T.t) { if (tool !== null) { out.push('M9', ...C.home, 'M1'); } else out.push(...C.home); say(`T${two(T.t)} ${T.name}`); out.push(...C.tool(two(T.t), two(T.t))); if (C.clamp) out.push(C.clamp(q.maxRpm)); tool = T.t; }
    out.push(speed(o)); if (q.control === 'linuxcnc') out.push(C.perRev);
    let x = null, z = null, f = null, first = true;
    const go = (g, m, extra = '') => { const w = [g]; if (x === null || X(m.r) !== x) w.push(x = X(m.r)); if (z === null || Z(m.z) !== z) w.push(z = Z(m.z)); if (w.length === 1 && !extra) return; let t = w.join(' ') + extra; if (g !== 'G0' && m.f && F(m.f) !== f) t += ' ' + (f = F(m.f)); if (first) { t += ' M8'; first = false; } out.push(t); };
    const arc = (m, from) => ` I${num((m.c.r - from.r) * k, dp + 1)} K${num((m.c.z - from.z) * k, dp + 1)}`;
    const cyc = !long && o.cycle && C.cycles, Y = o.cycle;
    if (cyc && Y.type === 'rough') {
      const a = N, b = N + 90; N += 100; seq.shape = [a, b]; go('G0', Y.at);
      if (cyc === 'two-line') { out.push(`G71 U${num(Y.ap * k)} R${num(Y.lift * k)}`); out.push(`G71 P${a} Q${b} U${num(2 * Y.leaveR * k)} W${num(Y.leaveZ * k)} ${F(o.cut.f)}`); }
      else out.push(`G71 P${a} Q${b} U${num(2 * Y.leaveR * k)} W${num(Y.leaveZ * k)} D${num(Y.ap * k)} ${F(o.cut.f)}`);
      const W = Y.path, fin = plan.ops.find(p => p.cycle?.type === 'finish'); out.push(`N${a} G0 ${X(W.start.r)}`); out.push(`G1 ${Z(W.start.z)} ${F(fin.cut.f)}`);
      let p = W.start; W.pieces.forEach((s, i) => { const w = []; if (X(s.to.r) !== X(p.r)) w.push(X(s.to.r)); if (Z(s.to.z) !== Z(p.z)) w.push(Z(s.to.z)); out.push((i === W.pieces.length - 1 ? `N${b} ` : '') + (s.c ? (s.ccw ? 'G3' : 'G2') : 'G1') + ' ' + w.join(' ') + (s.c ? arc({ c: s.c }, p) : '')); p = s.to; });
      x = z = null; go('G0', Y.at); continue;
    }
    if (cyc && Y.type === 'finish') { go('G0', Y.at); out.push(`G70 P${seq.shape[0]} Q${seq.shape[1]}`); continue; }
    if (cyc && Y.type === 'peck') {
      go('G0', { z: Y.at.z, r: o.moves[0].r }); go('G0', Y.at);
      if (cyc === 'two-line') { out.push(`G74 R${num(Y.lift * k)}`); out.push(`G74 ${Z(Y.z)} Q${Math.round(Y.peck * k * (inch ? 10000 : 1000))} ${F(o.cut.f)}`); }
      else { out.push(`G83 ${Z(Y.z)} R${num(Y.at.z * k)} Q${num(Y.peck * k)} ${F(o.cut.f)}`); out.push('G80'); }
      go('G0', { z: Y.at.z, r: o.moves[0].r }); continue;
    }
    if (cyc === 'two-line' && Y.type === 'thread') {
      const u = v => Math.round(v * k * (inch ? 10000 : 1000)); go('G0', { z: Y.at.z, r: o.moves[0].r }); go('G0', Y.at);
      out.push(`G76 P${two(1 + Y.spring)}00${two(Y.angle)} Q${u(Y.min)} R${num(Y.last * k)}`); out.push(`G76 ${X(Y.root)} ${Z(Y.z)} P${u(Y.k)} Q${u(Y.first)} ${F(Y.pitch)}`); x = z = null; go('G0', { z: Y.at.z, r: o.moves[0].r }); continue;
    }
    let p = null; for (const m of o.moves) {
      if (m.g === 33) { const w = `${C.thread} ${Z(m.z)} ${C.thread === 'G33' ? 'K' + num(m.f * k, 6) : F(m.f)}`; out.push(w); z = Z(m.z); f = null; }
      else if (m.g > 1) go('G' + m.g, m, arc(m, p)); else go('G' + m.g, m);
      p = m;
    }
  }
  out.push('', 'M9', ...C.home, 'M5', 'M30'); if (C.percent) out.push('%'); return out.join('\n') + '\n';
}
