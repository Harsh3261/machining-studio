// A plain block in a vise, zero on a corner: where it lies, what is left on it, what comes loose, and slips that only such work shows.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = path.resolve(import.meta.dirname, '..'); globalThis.require = createRequire(import.meta.url); globalThis.__filename = import.meta.filename; globalThis.__dirname = import.meta.dirname;
const { default: make } = await import('../lib/occt-import-js.js'), occt = await make({ wasmBinary: fs.readFileSync(ROOT + '/lib/occt-import-js.wasm') });
import { compare, field, freeRuler, measure, mesh, place, rawSize, ruler, spread } from '../src/film/model.js'; import { lumps, rows, tally } from '../src/film/model-text.js'; import { simMill } from '../src/film/simmill.js'; import { simLathe } from '../src/film/simlathe.js'; import { findings } from '../src/film/findings.js'; import { made } from '../src/film/extra.js'; import { threadsIn, tidy } from '../src/film/sent.js';
let bad = 0; const ok = (v, m) => { if (!v) bad++; console.log(v ? ' right ' : ' WRONG ', m); }, U = { step: 0.05, num: v => v.toFixed(3), size: v => v.toFixed(3) + ' mm' };
const s = occt.ReadStepFile(new Uint8Array(fs.readFileSync(ROOT + '/samples/corner-plate.step.txt')), { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: 0.01, angularDeflection: 0.2 }), M = mesh(s), F = field(M, 2e6), L = spread(M);
// the made-up plate: a step, a bore milled with the cutter's radius allowed for, three holes
const P = ({ X = 0, Y = 0, step = '-5.', tail = '' } = {}) => `O1 (CORNER PLATE, MADE-UP)
(BLOCK 90 X 60 X 12)
G21 G17 G40 G49 G80 G90
T1 M6 (16MM END MILL)
G0 G54 X${100 + X}. Y${-10 + Y}.
S3000 M3
G43 H1 Z30. M8
G0 Z2.
G1 Z${step} F800.
G1 X${82 + X}. F600.
Y${70 + Y}.
X${68 + X}.
Y${-10 + Y}.
G0 Z30.
G0 X${28 + X}. Y${30 + Y}.
G0 Z1.
G1 Z-12.5 F60.
G41 D1 G1 X${40 + X}. F300.
G3 X${40 + X}. Y${30 + Y}. I-12. J0
G40 G1 X${28 + X}.
G0 Z30. M9
G91 G28 Z0
G90
T2 M6 (6MM DRILL)
G0 G54 X${75 + X}. Y${12 + Y}.
S3000 M3
G43 H2 Z30. M8
G98 G81 Z-15. R2. F300.
Y${48 + Y}.
X${8 + X}. Y${52 + Y}.
G80
${tail}G0 Z30. M9
G91 G28 Z0
M30`;
const run = (text, x = {}) => { const blank = { shape: 'block', x0: 0, x1: 90, y0: 0, y1: 60, z0: -12, z1: 0, ...x }, R = simMill({ text, blank, cells: 2e6 }), p = place(F, M, R, [0], L, freeRuler(R)), W = rows(R, measure(M, L, R, p.Q, ruler(R)), 0.05, U), C = compare(F, R, p.Q, M); return { R, p, W, C, t: tally(W), box: rawSize(M, p.Q, 'mill'), lumps: lumps(R, C.list, W, C.tol), F: findings(R, [{ text }], {}).F }; }, has = (r, re) => r.F.find(f => re.test(f.title));
const near = (a, b) => Math.abs(a - b) < 0.01; let r = run(P());
ok(!r.t.deep && !r.t.left && !r.t.shift && !r.t.uncut && !r.lumps.length, `zero on a corner: every face on size, ${JSON.stringify(r.t)}`); ok(near(r.box.lo[0], 0) && near(r.box.lo[1], 0) && near(r.box.hi[2], 0), `the model lies on the work zero: ${[...r.box.lo, ...r.box.hi].map(v => v.toFixed(2)).join(' ')}`); ok(r.C.skin > 0.9, `what is cut lies on the model: ${r.C.skin.toFixed(2)}`); ok(r.R.bores.length === 1 && near(r.R.bores[0].v, 24) && made(r.R).some(m => m.kind === 'dia' && near(m.v, 24)), 'the full circle with G41 is a bore of 24'); ok(has(r, /room under the block/) && /3\.?0* mm below|3 mm below|up to 3/.test(has(r, /room under/).why), 'the drills go 3 below the block'); ok(!r.R.loose.length && !has(r, /comes loose|pushed|drops/), 'nothing else is said about a good program');
r = run(P({ X: -45, Y: -30 }), { x0: -45, x1: 45, y0: -30, y1: 30 }); ok(!r.t.deep && !r.t.left && !r.t.uncut && near(r.box.lo[0], -45) && near(r.box.hi[2], 0), 'zero in the middle of the block: the same');
r = run(P({ step: '-4.7' })); ok(near(r.box.hi[2], 0) && r.W.some(w => w.state === 'left' && /0\.300/.test(w.text)), `a step 0.3 short is shown, the model does not move with it: ${r.W.find(w => w.state === 'left')?.text}`);
r = run(P().replace('Y70.\nX68.', 'Y70.\nX69.')); ok(r.W.some(w => w.state === 'left') || r.lumps.length > 0, 'a strip left standing on the step is shown'); r = run(P().replace('X82. F600.\nY70.\nX68.', 'X82. F600.\nY40.\nX68.\nY70.\nX68.')); ok(r.W.some(w => /left standing/.test(w.text)) && r.lumps.length, `a lump in the corner of the step is shown with its place: ${r.lumps[0]?.size.map(v => v.toFixed(0)).join(' by ')}`);
r = run(P().replace('X75. Y12.', 'X57. Y12.')); ok(r.W.some(w => w.state === 'uncut' && /6\.0/.test(w.name)), 'a hole in the wrong place: one is missing');
r = run(P({ tail: 'G0 Z30.\nT3 M6 (10MM END MILL)\nG0 X60. Y40.\nS3000 M3\nG43 H3 Z30.\nG0 Z1.\nG1 Z-12.5 F100.\nG3 I-10. F300.\n' })); ok(has(r, /comes loose/), `a slug that is cut free is named: ${has(r, /comes loose/)?.why.slice(0, 60)}`);
r = run(P().replace('G0 G54 X100. Y-10.', 'G0 G54 X80. Y30.').replace('G1 X82. F600.', 'G1 X82. Y30. F600.')); ok(has(r, /drops into solid metal/), 'an end mill that comes down on the block at full feed is named'); r = run(P().replace('G1 Z-5. F800.', 'G1 Z5. F800.')); ok(has(r, /feeds above the block/), 'a missing minus: it feeds above the block'); r = run(P().replace('T2 M6 (6MM DRILL)\nG0 G54', 'T2 M6 (6MM DRILL)\nG0 G55')); ok(has(r, /G54 and G55/), 'two work zeros are asked about'); r = run(P().replace('G0 X28. Y30.\nG0 Z1.', 'G0 X28. Y30.\nG0 Z-1.')); ok(r.R.hits.length, 'a fast move into the block is a hit');
r = run(P().replace('G3 X40. Y30. I-12. J0', 'G3 I-12.')); ok(!r.t.deep && !r.t.left && !r.t.uncut && r.R.bores.length === 1, 'a full circle that names no X or Y (G3 I-12.) is cut'); r = run(P().replace('G41 D1 G1 X40. F300.\nG3 X40. Y30. I-12. J0\nG40 G1 X28.', 'G1 X32. F300.\nG3 I-4.\nG1 X28.')); ok(!r.t.deep && !r.t.left && !r.t.uncut, 'the same without cutter compensation');
// G13, the round pocket of Haas controls
r = run(P().replace('G41 D1 G1 X40. F300.\nG3 X40. Y30. I-12. J0\nG40 G1 X28.', 'G13 D1 I9. K12. Q1. F300.')); ok(!r.t.deep && !r.t.left && !r.t.uncut && has(r, /G13 needs a Haas/), 'G13 cuts the same bore, and asks for a Haas control');
// lathe: slips that turning shows
const turn = (body, blank = { d: 60, hole: 0, z0: -60, z1: 2 }) => { const text = `O1\nG21\nG50 S2000\n${body}\nG28 U0 W0\nM30`, R = simLathe({ programs: [{ text, side: -1 }], blank, len: 50, hold: [] }); return { R, F: findings(R, [{ text, side: -1 }], {}).F }; };
ok(has(turn('T0101 (80 DEG TURN)\nG96 S150 M3\nG0 X55. Z5.\nG1 Z30. F0.2\nG1 Z28.\nG0 X70.'), /cuts in the air/), 'a turning tool that feeds far in front of the bar is named'); ok(has(turn('T0101 (80 DEG TURN)\nG96 S150 M3\nG0 X55. Z5.\nG1 Z-30 F0.2\nG1 X62.\nG0 Z5.\nG0 X50.\nG1 Z-20. F0.2\nG1 X62.'), /without a decimal point/), 'Z-30 without a point is named on a lathe too'); ok(has(turn('T0101 (80 DEG TURN)\nG96 S150 M3\nG0 X55 Z5\nG1 Z-30 F0.2\nG1 X62'), /Most sizes have no decimal/), 'a program without points at all gets one question');
ok(has(turn('T0202 (4MM GROOVING TOOL)\nG96 S100 M3\nG0 X64. Z-20.\nG1 X40. F0.1\nG1 Z-28.\nG0 X64.'), /dragged sideways/), 'a grooving tool that is dragged sideways at full depth is named'); ok(!has(turn('T0202 (4MM GROOVING TOOL)\nG96 S100 M3\nG0 X64. Z-20.\nG1 X40. F0.1\nG0 X64.\nZ-23.5\nG1 X40.\nG0 X64.\nZ-20.\nG1 X39.6\nG1 Z-23.5\nG0 X64.'), /dragged/), 'cleaning the floor of a groove is not');
{ const Q = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] }, part = tidy({ id: 'a', name: 'a', holes: [], limits: [], outside: [{ thread: 'M40x3', d: 40, at: [0, 0, 0], along: [0, 0, -1], length: 30 }] }), T = f => threadsIn(part, turn(`T0303 (60 DEG THREADING TOOL)\nG97 S400 M3\nG0 X44. Z10.\nG76 P020060 Q100 R0.05\nG76 X36.32 Z-30. P1840 Q300 F${f}\nG0 Z10.`, { d: 40, hole: 0, z0: -60, z1: 0 }).R, Q, v => v.toFixed(3)); ok(T('3.').done === 1 && !T('3.').F.length, 'an outside thread with the right feed is ticked off'); ok(/does not fit M40x3/.test(T('2.').F[0]?.title), 'and with the feed of another thread it is named'); ok(/more than one start/.test(T('6.').F[0]?.title), 'twice the pitch: asked about two starts'); }
console.log(bad ? `${bad} problems` : 'all good'); process.exitCode = bad ? 1 : 0;
