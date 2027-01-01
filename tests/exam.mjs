// What practice exams and workbooks showed the checker got wrong, each as a few lines of our own. node tests/exam.mjs
import { spawnSync } from 'node:child_process';
const F = new URL('../src/film/', import.meta.url).href, I = 25.4;
const { simMill } = await import(F + 'simmill.js'), { simLathe } = await import(F + 'simlathe.js'), { findings } = await import(F + 'findings.js');
const lathe = (body, d = 2, len = 3) => { const text = `O1\nG20\nG50 S2000\nT101 (80 DEG TURN)\nG97 S500 M3\n${body}\nG28 U0 W0\nM30`; const R = simLathe({ programs: [{ text, side: -1 }], blank: { d: d * I, z0: -len * I, z1: 0 }, len: 2 * I, unit: 'in' }); return { R, F: findings(R, [{ text, side: -1 }], {}).F, feeds: R.items.filter(i => i[4] === 1).map(i => ({ x0: i[6] * 2 / I, z0: i[5] / I, x1: i[9] * 2 / I, z1: i[8] / I })) }; };
const mill = (body, { main = 'O1\n', tool = '0.25" END MILL' } = {}) => { const text = `${main}G20 G90 G17\nT1 M6 (${tool})\nG0 G54 X0 Y0\nS2000 M3\nG43 H1 Z1.\n${body}`; const R = simMill({ text, blank: { shape: 'block', x0: -2 * I, x1: 5 * I, y0: -2 * I, y1: 3 * I, z0: -I, z1: 0 }, cells: 3e5 }); return { R, F: findings(R, [{ text }], {}).F, holes: R.holes.map(h => [+(h.x / I).toFixed(3), +(h.y / I).toFixed(3)]), path: R.items.filter(i => i[4] === 1).map(i => [i[8] / I, i[9] / I, (i[10] - (R.zeros[54] || 0)) / I]) }; };
if (process.argv[2] === '--hang') { lathe('G0 X1.1 Z0.2\n' + process.argv[3]); process.exit(0); }
let bad = 0; const out = (ok, name, got) => { if (!ok) bad++; console.log(ok ? 'right ' : 'WRONG ', name, '|', got); };
const near = (a, b) => Math.abs(a - b) < 0.003, said = (r, re) => r.F.filter(f => re.test(f.title + ' ' + f.why)).map(f => f.title).join('; ');
const hang = (name, body) => { const p = spawnSync(process.execPath, [import.meta.filename, '--hang', body], { timeout: 20000, env: { ...process.env, FILM: F } }); out(p.status === 0, name, p.status === 0 ? 'finishes' : 'still running after 20 s'); };
hang('F1a G32 with lead written as E', 'X0.9\nG32 Z-1. E0.1\nX1.2');
hang('F1b G32 with no F', 'X0.9\nG32 Z-1.\nX1.2');
hang('F1c G92 with no F', 'G92 X0.9 Z-1.');
hang('F1d G76 with no F', 'G76 P010060 Q0050 R0.001\nG76 X0.85 Z-1. P0750 Q0150');
{ const r = mill('G1 Z-0.2 F10.\nG41 D1 G1 X1. Y0\nG1 Z-0.5\nX2.\nG40 Y1.\nM30'), z = Math.min(...r.path.map(p => p[2])); out(near(z, -0.5), 'F2a deeper Z while G41 is on: lowest Z -0.5', 'lowest Z ' + z.toFixed(3) + ' ' + said(r, /corner|depth/)); }
{ const r = mill('G1 Z-0.5 F10.\nG41 D1 G1 X1. Y0\nG3 X1. Y0 I-1. J0 Z-0.4\nG40 G1 X0\nM30'), z = Math.max(...r.path.map(p => p[2])); out(near(z, -0.4), 'F2b helix with G41 on climbs to -0.4', 'highest Z ' + z.toFixed(3)); }
{ const r = lathe('G0 X1.5 Z0.1\nG74 X1. Z-0.3 I0.125 K0.1 F0.005'), n = new Set(r.feeds.map(f => f.x1.toFixed(3))); out(n.size >= 3, 'F3a G74 with I (X step): plunges at 1.5, 1.25, 1.0', 'plunges at X ' + [...n]); }
{ const r = lathe('G0 X2.1 Z-0.5\nG75 X1.6 Z-1. I0.05 K0.2 F0.005'), n = new Set(r.feeds.map(f => f.z1.toFixed(3))); out(n.size >= 3, 'F3b G75 with K (Z step): plunges -0.5 to -1.0', 'plunges at Z ' + [...n]); }
{ const r = lathe('G0 X2.4 Z0.1\nG73 P10 Q20 U0 W0 I0.3 K0.1 D3 F0.01\nN10 G0 X1.\nG1 Z-1.\nN20 X2.'), n = r.feeds.filter(f => near(f.z1, f.z0) === false && near(f.x0, f.x1)).length; out(n >= 3, 'F4 one-line G73 D3: 3 passes', n + ' straight pass(es)'); }
for (const [g, w] of [['G90', 'R-0.25'], ['G92', 'R-0.25'], ['G90', 'I-0.25']]) { const r = lathe(`G0 X2.2 Z0\n${g} X1.5 Z-1. ${w} F0.05`), t = g === 'G92' ? r.R.threads[0] : null, s = r.feeds.find(f => near(f.z1, -1) && near(f.x1, 1.5)); out(!!s && near(s.x0, 1), `F5 ${g} taper ${w}: starts X1.0, ends X1.5`, s ? 'starts X' + s.x0.toFixed(3) : 'no such move'); }
{ const r = lathe('G0 X2.2 Z0.1\nG94 X1. Z-0.2 K-0.2 F0.01'), s = r.feeds.find(f => near(f.x1, 1)); out(!!s && near(s.z0, -0.4), 'F5b G94 conical face K-0.2: starts Z-0.4', s ? 'starts Z' + s.z0.toFixed(3) : 'no such move'); }
for (const w of ['K-0.1', ',C0.1', 'C-0.1']) { const r = lathe(`G0 X0 Z0.1\nG1 Z0 F0.005\nG1 X1. ${w}\nZ-1.\nX2.1`), cut = r.feeds.some(f => near(f.x1, 1) && f.z1 < -0.09 && f.z1 > -0.11 && f.x0 < 0.9); out(cut, `F6 corner break "${w}" on G1`, cut ? 'made' : 'sharp corner ' + said(r, /corner|decimal|follow|axis/)); }
for (const w of [',R0.25', ',C0.25', 'R0.25']) { const r = mill(`G1 Z-0.2 F10.\nX1.\nY1. ${w}\nX0\nM30`), sharp = r.path.some(p => near(p[0], 1) && near(p[1], 1)); out(!sharp, `F7 mill corner "${w}" at (1,1)`, sharp ? 'sharp corner ' + said(r, /corner|follow|decimal/) : 'rounded'); }
{ const r = mill('G81 G99 X1. Y1. Z-0.3 R0.1 F8. L0\nX2.\nX3.\nG80\nM30', { tool: '0.25" DRILL' }); out(r.holes.length === 2, 'F8a L0 on the cycle line: holes at X2 and X3 only', JSON.stringify(r.holes)); }
{ const r = mill('G0 X0 Y0\nG91 G99 G81 X1. Z-0.4 R-0.9 F8. L3\nG80 G90\nM30', { tool: '0.25" DRILL' }); out(r.holes.length === 3, 'F8b G91 G81 X1. L3: three holes', JSON.stringify(r.holes)); }
{ const r = mill('G0 X1. Y0\nG1 Z-0.5 F10.\nG91 G3 I-1. J0 Z0.05 L4\nG90\nM30'), z = Math.max(...r.path.map(p => p[2])); out(near(z, -0.3), 'F8c helix repeated L4 climbs to -0.3', 'highest Z ' + z.toFixed(3)); }
{ const r = mill('G81 G99 Z-0.3 R0.1 F8. X1. Y1.\nM98 P200\nM30\nO200\nX2.\nG80\nM99', { main: '', tool: '0.25" DRILL' }); out(r.holes.length === 2, 'F9 main program without an O line, sub O200 after M30: 2 holes', r.holes.length + ' holes; ' + said(r, /not in the file/)); }
{ const r = lathe('G0 X2.1 Z0.1\nG71 U0.1 R0.02\nG71 P10 Q20 U0.01 W0.005 F0.01\nN10 G0 X1.\nG1 Z-1.\nN20 X2.1\nG70 P10 Q20', 2, 5), d = r.R.dias.map(x => +(x.d / I).toFixed(3)); out(!d.includes(1.01), 'F10 after G70 only the finished 1.0 is listed, not the rough 1.01', 'listed ' + d.join(' ')); }
const arcless = mill('G1 Z-0.2 F10.\nG3 X1. Y1. R1.\nX2. Y2.\nM30'); out(!!said(arcless, /arc|radius|I, J/i), 'F11a X Y under G3 with no I J R is named', said(arcless, /./) || 'nothing');
const nod = mill('G1 Z-0.2 F10.\nG41 G1 X1. Y0\nY1.\nG40 X0\nM30'); out(!!said(nod, /D word|without a number|offset.*D|G41/), 'F11b G41 with no D is named', said(nod, /./) || 'nothing');
const onarc = mill('G1 Z-0.2 F10.\nG41 D1 G2 X1. Y1. R1.\nG1 X2.\nG40 Y0\nM30'); out(!!said(onarc, /G41|compensation|offset on.*arc/i), 'F11c G41 switched on in an arc is named', said(onarc, /./) || 'nothing');
{ const r = lathe('G0 X1.2 Z0.2\nG76 P010060 Q0050 R0.001\nG76 X0.85 Z1. P0750 Q0150 F0.1'); out(!!said(r, /air|minus|Z1|in front/i), 'F11d thread wholly in front of the blank (Z1. for Z-1.) is named', said(r, /./)); }
{ const r = mill('M97 P50\nM30\nN50 G1 Z-0.2 F10.\nX1.\nM99'); out(!said(r, /after its end|to look up/), 'F12a M97 local sub: no "program after its end"', said(r, /after its end|to look up/) || 'quiet'); }
{ const r = mill('G13 Z-0.2 I0.5 D1 F10.\nM30'); out(!said(r, /does not know/), 'F12b G13 is not also called unknown', said(r, /G13|does not know/)); }
console.log(bad ? `${bad} WRONG` : 'all good'); process.exit(bad ? 1 : 0);
