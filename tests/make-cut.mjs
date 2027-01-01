import assert from 'node:assert/strict';
import { MATERIALS, SOURCES, materialOf, cut } from '../src/make/cut.js';

const KINDS = ['face', 'end', 'finish', 'spot', 'drill', 'drill:carbide', 'ream', 'tap', 'chamfer', 'turn', 'fturn', 'bore', 'groove', 'thread', 'part'];
const SIZES = [3, 6, 10, 16, 50];
const keys = MATERIALS.map(m => m.key);
assert.deepEqual(keys, ['al', 'brass', 'bronze', 'steel', 'alloy', 'stainless', 'tool', 'iron', 'ti', 'plastic']);

const get = (m, kind, d, extra) => { const [k, mat] = kind.split(':'); return cut(m, k, { d, mat, ...extra }); };
// each pair: [softer, harder]
const ORDER = [['al', 'brass'], ['brass', 'steel'], ['brass', 'bronze'], ['bronze', 'tool'], ['steel', 'alloy'], ['alloy', 'tool'],
  ['steel', 'stainless'], ['steel', 'iron'], ['iron', 'tool'], ['tool', 'ti'], ['stainless', 'ti'], ['al', 'plastic']];

console.log('material  kind          d      v       f      fz      ap      ae  z tool     src');
for (const m of keys) for (const kind of KINDS) {
  let prev;
  for (const d of SIZES) {
    const c = get(m, kind, d), at = `${m} ${kind} ${d}`;
    assert(c, at);
    console.log(m.padEnd(9), kind.padEnd(13), String(d).padStart(2), ...[c.v, c.f, c.fz, c.ap, c.ae].map(x => String(x).padStart(7)), String(c.z).padStart(2), c.mat.padEnd(8), c.src.join(','));
    for (const k of ['v', 'f', 'fz', 'ap', 'ae', 'z']) assert(Number.isFinite(c[k]) && c[k] > 0, `${at} ${k}=${c[k]}`);
    assert(c.src.length && c.src.every(id => id === 'judgement' || Object.hasOwn(SOURCES, id)), at);
    assert(typeof c.note === 'string' && c.note, at);
    if (prev) assert(c.f >= prev.f && c.fz >= prev.fz * 0.999 || kind === 'face', `${at} feed shrinks`);
    if (prev && kind === 'face') assert(c.fz >= prev.fz, `${at} fz shrinks`);
    prev = c;
  }
  assert(get(m, kind, 50).f > get(m, kind, 3).f, `${m} ${kind} feed does not grow`);
}
for (const [soft, hard] of ORDER) for (const kind of KINDS) for (const d of SIZES)
  assert(get(hard, kind, d).v <= get(soft, kind, d).v, `${hard} faster than ${soft}: ${kind} ${d}`);

for (const nose of [.2, .4, .8]) for (const m of keys) assert(cut(m, 'fturn', { d: 50, nose }).f <= .5 * nose + 1e-9);
assert.equal(cut('al', 'nonsense'), null);
assert.equal(cut('unobtainium', 'end'), null);
assert.equal(cut(null, 'end'), null);

const NAMES = {
  al: ['6061-T6', 'Aluminum 6061', 'aluminium', '7075-T651', 'EN AW-6082', 'AlMgSi1', '3.2315', 'MIC-6'],
  brass: ['brass', 'C36000', 'CuZn39Pb3', 'CW614N', '2.0401'],
  bronze: ['bronze', 'SAE 660', 'C93200', 'CuSn12', 'Aluminium bronze', 'C954'],
  steel: ['1018', 'AISI 1045', 'C45', 'S355J2', 'A36', '1.0503', 'mild steel', '12L14'],
  alloy: ['4140', '4140 HTSR', '42CrMo4', '4340', '1.7225', '34CrNiMo6', '4140 pre-hard 30 HRC'],
  stainless: ['304', '316L', '1.4301', '1.4404', 'Stainless steel', 'SS304', 'A2-70', 'X5CrNi18-10'],
  tool: ['D2', 'A2 tool steel', 'O1', '1.2379', 'Tool Steel (annealed)'],
  iron: ['cast iron', 'Grey Iron', 'Ductile iron 65-45-12', 'GG25', 'EN-GJS-400-15'],
  ti: ['Ti-6Al-4V', 'Titanium Grade 5', 'Ti6Al4V', '3.7165'],
  plastic: ['Delrin', 'acetal', 'POM-C', 'Nylon 6/6', 'PLA', 'PA66'],
};
let n = 0;
for (const [key, list] of Object.entries(NAMES)) for (const name of list) { assert.equal(materialOf(name), key, name); n++; }
assert(n >= 40);
for (const name of ['', 'metal', 'steel', 'alloy', 'iron', 'plastic', 'material', 'unobtainium', 'asdf qwerty', 'wood', 'copper', 'Inconel 718',
  '17-4 PH stainless', '420 stainless', 'duplex 2205', 'D2 60 HRC', '4140 hardened', 'high carbon steel', 'glass filled nylon', undefined, null, 42])
  assert.equal(materialOf(name), null, String(name));
console.log(`\nOK: ${keys.length} materials x ${KINDS.length} kinds x ${SIZES.length} sizes, ${n} names recognised.`);
