// What each tool of a plan is held in: holder, collet or bar, how far it has to stand out, and when to go for a slim holder or an extension.
// How far it must stand out is measured in the check: the highest metal beside the cut, under the nose of the holder. The rest are workshop rules, and the page says so. Lengths in mm.
import { ER, MILL_HOLD, guessHold, shankOf } from '../film/holders.js';
const I = 25.4, up = (v, s) => Math.ceil(v / s - 1e-6) * s, size = (v, inch) => inch ? `${+(v / I).toFixed(v / I < 1 ? 4 : 3)}"`.replace(/^0\./, '0.') : `${+v.toFixed(2)} mm`;
const long = (v, inch) => inch ? `${(up(v / I, 0.05)).toFixed(2)}"` : `${up(v, 1)} mm`, FRAC = { 3.175: '1/8', 4.7625: '3/16', 6.35: '1/4', 7.9375: '5/16', 9.525: '3/8', 12.7: '1/2', 15.875: '5/8', 19.05: '3/4', 25.4: '1' }, collet = (s, inch) => { const k = Object.keys(FRAC).find(v => Math.abs(v - s) < 0.03); return inch && k ? FRAC[k] + '"' : inch ? size(s, 1) : `${up(s, 1)} mm`; };
const GUIDE = { er16: 'h-er-collet-chuck', er20: 'h-er-collet-chuck', er25: 'h-er-collet-chuck', er32: 'h-er-collet-chuck', er40: 'h-er-collet-chuck', side: 'h-side-lock', shrink: 'h-shrink-fit-holder', hyd: 'h-hydraulic-chuck', arbor: 'h-shell-mill-arbor', keyless: 'h-drill-chuck' };

// a milling machine's tool. held: what the check measured, { need, less, kind, shank }
export function millKit(t, held, inch, deep = 0) {
  const s = held?.shank ?? shankOf(t), need = held?.need || 0, less = held?.less || 0, kind = guessHold(t), d = t.d, ratio = need / d, L = v => long(v, inch);
  if (t.kind === 'face') return { hk: 'arbor', out: Math.max(45, up(need + 2, 1)), hold: 'Face mill arbor', note: '', key: GUIDE.arbor };
  if (/BORING HEAD/.test(t.name || '')) return { hk: kind, out: up(Math.max(need + 2, (deep || 0) + 5), 1), hold: 'Fine boring head on its own arbor', note: deep > 4 * d ? 'A long bar: light cuts' : '', key: 'fineboring' };
  if (t.kind === 'port') return { hk: kind, out: Math.max(up(need + 2, 1), 40), hold: `${MILL_HOLD[kind] || 'Side lock'}, for the shank of the port tool`, note: '', key: 'port' };
  const name = ER[kind] ? t.kind === 'end' && d < 5.99 ? `${MILL_HOLD[kind]}, collet for its shank` : `${MILL_HOLD[kind]}, ${collet(s, inch)} collet` : MILL_HOLD[kind]; let out = up(need + 2, 1), hold = name, hk = kind, note = '', warn = false, key = GUIDE[kind];
  if (t.kind === 'tap') { hold = `${MILL_HOLD[kind] || 'ER'} with a tap collet, square inside`; key = 'h-tap-collet'; }
  if (['drill', 'tap', 'ream', 'spot'].includes(t.kind)) { out = Math.max(out, up(Math.min(2.5 * d, 30), 1)); if (t.kind === 'drill' && ratio > 5) note = ratio > 10 ? `The hole is ${Math.round(ratio)} times as deep as the drill is wide: an extra long drill, started by a short one` : 'A long drill, not a stub drill'; if (t.kind === 'spot') { note = ''; } else if (need && less && need - less > 12 && ratio > 4 && need - less > 0.25 * need) { note = `${note ? note + '. ' : ''}With a slim holder or an extension ${L(less + 2)} is enough`; key = 'h-straight-shank-er-collet-extension'; } }
  else { out = Math.max(out, up(1.5 * d, 1)); if (ratio > 3.2) { if (ER[kind] && less < need * 0.8 && need - less > 4) { note = `Stands out ${ratio.toFixed(1)} times its width. In a slim shrink fit holder or extension ${L(Math.max(less + 2, 1.5 * d))} is enough`; key = 'h-shrink-fit-extension'; warn = ratio > 4; } else { note = `Stands out ${ratio.toFixed(1)} times its width: ${ratio > 5 ? 'solid carbide with a long neck, light cuts' : 'solid carbide, lighter cuts'}`; warn = ratio > 4; } } }
  return { hk, out, hold, note, warn, key };
}

// a lathe's tool. deep: how far its cuts go into the part from the front face. Codes as in ISO 5608, 6261 and 1832; one size of many that fit
export function latheKit(t, deep, inch) {
  const R = n => inch ? n >= 0.79 ? '2' : '1' : n >= 0.79 ? '08' : '04', L = v => long(v, inch);
  if (t.kind === 'face') return { hold: `Holder for grooves in the face, with a ${size(t.w, inch)} insert`, note: 'Its blade is curved: it must fit the diameter of the groove', key: 'h-face' };
  if (t.kind === 'turn' && t.angle !== 55) return { hold: inch ? `MCLNR 16-4D with CNMG 43${R(t.nose)}` : `PCLNR 2525M12 with CNMG 1204${R(t.nose)}`, note: '', key: 'h-turning-od-tool-block' };
  if (t.kind === 'turn' || t.kind === 'fturn') return { hold: inch ? `MDJNR 16-4D with DNMG 43${R(t.nose)}` : `PDJNR 2525M15 with DNMG 1506${R(t.nose)}`, note: '', key: 'h-turning-od-tool-block' };
  if (t.kind === 'groove') return { hold: `Grooving holder with a ${size(t.w, inch)} insert`, note: t.reach ? `It must reach ${L(t.reach)} deep` : '', key: 'h-turning-od-tool-block' };
  if (t.kind === 'bore' || t.kind === 'idgroove' || t.kind === 'thread' && t.inside) {
    const b = t.bar || 0, k = b <= 12.8 ? 0 : b <= 26 ? 1 : 2, ins = t.kind !== 'bore' ? '' : inch ? [`CCMT 21.5${R(t.nose)}`, `CCMT 32.5${R(t.nose)}`, `CCMT 43${R(t.nose)}`][k] : [`CCMT 0602${R(t.nose)}`, `CCMT 09T3${R(t.nose)}`, `CCMT 1204${R(t.nose)}`][k], out = deep + 5, q = b ? out / b : 0;
    const what = t.kind === 'bore' ? `Boring bar of ${size(b, inch)} with ${ins}` : t.kind === 'thread' ? `Inside threading bar${b ? ` of ${size(b, inch)}` : ''}${t.lh ? ', left-hand' : ''}` : `Inside grooving bar${b ? ` of ${size(b, inch)}` : ''}`; return { hold: what, out: up(out, 1), note: q > 4 ? `Stands out ${q.toFixed(1)} times its width: ${q > 10 ? 'too far for a plain bar, it needs a damped bar or another way' : q > 6 ? 'a damped bar' : 'a carbide bar'}` : '', warn: q > 6, key: q > 6 ? 'h-bar-damped' : q > 4 ? 'h-bar-carbide' : 'h-boring-bar-holder' };
  }
  if (t.kind === 'thread') return { hold: inch ? `${t.lh ? 'SEL' : 'SER'} 1000M16 with 16 ${t.lh ? 'EL' : 'ER'}` : `${t.lh ? 'SEL' : 'SER'} 2525M16 with 16 ${t.lh ? 'EL' : 'ER'}`, note: 'Insert for the pitch of the thread', key: 'h-turning-od-tool-block' };
  if (['drill', 'tap', 'ream', 'spot'].includes(t.kind)) { const ud = t.kind === 'drill' && t.cone === 180 && t.d >= 14 && !/FLAT/.test(t.name || ''), out = deep + 5; return { hold: ud ? 'Bar holder, straight into it or in a sleeve' : t.kind === 'tap' ? `ER collet holder with a tap collet` : t.d <= 20.1 ? `${t.d <= 13.05 ? 'ER25' : 'ER32'} collet holder, ${collet(t.d, inch)} collet` : 'Morse taper sleeve, or a bar holder', out: up(ud ? out : Math.max(out, 2 * t.d), 1), note: !ud && deep > 5 * t.d ? 'A long drill. Start the hole with a short one' : ud && deep > 3 * t.d ? `An insert drill made for ${Math.ceil(deep / t.d)} times its width` : '', key: ud ? 'h-boring-bar-holder' : 'h-er-collet-chuck' }; }
  return { hold: '', note: '', key: '' };
}
