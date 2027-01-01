// A steady rest and a tailstock: a tool that runs into one is found, one that is put on later is not in the way before, and a bad place for it is named. node tests/steady.mjs
import { simLathe } from '../src/film/simlathe.js'; import { findings } from '../src/film/findings.js'; import { lathePlan } from '../src/make/lathe.js'; void lathePlan;
let bad = 0; const ok = (w, t) => { if (!w) bad++; console.log(w ? ' right ' : ' WRONG ', t); }, all = r => r.F.map(f => `${f.level}: ${f.title}`).join(' | ');
const run = (body, hold = {}) => { const text = `O1\nG21 G99\nG50 S2000\n${body}\nM30`, P = [{ text, side: -1, title: 'Side 1' }], R = simLathe({ programs: P, blank: { d: 50, z0: -320, z1: 2 }, len: 300, unit: 'mm', hold: [{ on: true, face: 250, len: 40, h: 60, d: 203, hole: 60, jaws: 3, ...hold }] }), f = findings(R, P, {}); return { R, F: f.F, good: f.good }; };
const seat = 'T0101 (80 DEG TURN)\nG97 S800 M3\nG0 X54. Z3. M8\nG0 X46. Z3.\nG1 Z-150. F0.2\nG0 X80.\nG28 U0 W0', end = 'T0303 (55 DEG FINISH TURN)\nG97 S900 M3\nG0 X44. Z3.\nG1 Z-40. F0.15\nG0 X60.\nG28 U0 W0', deep = end.replace('Z-40.', 'Z-100.');
const S = { steady: { on: true, z: 110, w: 60, out: 110, from: 3 } };
{ const r = run(`${seat}\n${end}`, S); ok(!r.R.crash.length && r.good.some(t => /steady rest sits on 46/.test(t)), `turned first, then supported: ${all(r)}`); }
{ const r = run(`${seat}\n${end}`, { steady: { ...S.steady, from: 0 } }); ok(r.R.crash.some(c => c.T === 1 && c.what === 'steady rest'), 'there from the start, it is in the way of the tool that turns its seat'); ok(r.F.some(f => /raw bar/.test(f.title)), 'and it would sit on the raw bar'); }
{ const r = run(`${seat}\n${deep}`, S); ok(r.R.crash.some(c => c.T === 3 && c.what === 'steady rest'), 'a cut that goes on into the steady rest is found'); }
{ const r = run(`${seat}\n${end.replace('G0 X60.', 'G0 Z-90.')}`, S); ok(r.R.crash.length > 0, 'and a fast move'); }
{ const r = run(`${seat}\n${end}`, { steady: { ...S.steady, z: 150 } }); ok(r.F.some(f => /not sit on one diameter/.test(f.title)), 'a step under the rollers is named'); }
{ const r = run(`${seat}\nT0505 (60 DEG THREADING TOOL)\nG97 S500 M3\nG0 X52. Z-80.\nG92 X45. Z-140. F2.\nG28 U0 W0\n${end}`, S); ok(r.F.some(f => /sits on a thread/.test(f.title)), 'so is a thread'); }
{ const r = run(`${seat}\n${end}`, { tail: { on: true, d: 50, from: 0 } }); ok(r.R.crash.every(c => c.what === 'tailstock') && r.R.crash.length > 0, `a tailstock of 50 is hit by a tool that starts 3 mm in front at 46: ${[...new Set(r.R.crash.map(c => c.part))].join(', ')}`); }
{ const r = run('T0101 (80 DEG TURN)\nG97 S800 M3\nG0 X54. Z0. M8\nG1 X-1.6 F0.2\nG28 U0 W0', { tail: { on: true, d: 30, from: 0 } }); ok(r.R.crash.length > 0, 'facing to the middle runs into the centre'); }
{ const r = run(`${seat}\n${end}`); ok(!r.R.crash.length && !r.R.rings[0].extra.length, 'without them nothing changes'); }
console.log(bad ? `${bad} WRONG` : 'all good'); process.exit(bad ? 1 : 0);
