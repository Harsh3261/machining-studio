// Turns program text into blocks of words, in the order the control would run them. The running itself is in macro.js.
import { run } from './macro.js';
export const blocks = (text, opts) => run(text, opts);
// inch or mm when the program does not say: sizes in the notes, then how big the numbers are
export function guessUnit({ B, seen }) {
  if (seen.unit) return seen.unit; let big = 0, inch = 0, mm = 0;
  for (const b of B) { for (const s of b.notes) { inch += /\d"|\d\/\d+"?/.test(s); mm += /\d\s*MM\b/i.test(s); } for (const c of ['X', 'Z', 'Y']) if (Number.isFinite(b.o[c])) big = Math.max(big, Math.abs(b.o[c])); }
  return big > 60 ? 'mm' : big < 14 || inch > mm ? 'in' : 'mm';
}
const frac = s => { const m = /^(?:(\d+)[\s-]+)?(\d+)\/(\d+)$/.exec(s.trim()); return m ? (+m[1] || 0) + m[2] / m[3] : parseFloat(s); };
// the first size in a tool's name, in mm: 1/2", 0.500", 12MM
export function sizeIn(name, unit) {
  let m = /(\d*\.?\d+)\s*MM\b/i.exec(name); if (m) return +m[1];
  m = /((?:\d+[\s-]+)?\d+\/\d+)\s*(?:"|IN\b|DIA|DRILL|END|SPOT|EM\b|BALL|$|\s)/i.exec(name); if (m) return frac(m[1]) * 25.4;
  m = /(\d*\.\d+|\d+)\s*(?:"|IN\b|INCH)/i.exec(name); if (m) return +m[1] * 25.4;
  m = /(?:^|\s)(\d*\.\d+)/.exec(name); if (m) return +m[1] * (unit === 'in' ? 25.4 : 1);
  return null;
}
