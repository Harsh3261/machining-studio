// Turns program text into blocks of words, and works out sums in brackets and simple # variables.
// Reads top to bottom. It does not follow jumps or programs that are not in the text.
import { sum } from '../read-any.js';

const START = /^(SIN|COS|TAN|ASIN|ACOS|SQRT|ABS|ROUND|FIX|FUP)/;
function scan(code) {
  const W = []; let i = 0, odd = '';
  while (i < code.length) {
    let c = code[i];
    if (/[\s;%]/.test(c)) { i++; continue; }
    if (c === ',') { c = ',' + (code[i + 1] || ''); i++; }
    if (!/^,?[A-Z]$/.test(c)) { odd = code.slice(i); break; }
    i++; while (code[i] === ' ') i++;
    let j = i; if (/[+-]/.test(code[j])) j++;
    const f = START.exec(code.slice(j)); if (f) j += f[0].length;
    if (code[j] === '#') j++;
    if (code[j] === '[') { let d = 0; do { d += (code[j] === '[') - (code[j] === ']'); j++; } while (d > 0 && j < code.length); if (d) { odd = code.slice(i - 1); break; } }
    else while (j < code.length && /[\d.]/.test(code[j])) j++;
    if (j === i) { odd = code.slice(i - 1); break; }
    W.push([c, code.slice(i, j)]); i = j;
  }
  return { W, odd };
}
export function blocks(text) {
  const L = text.replace(/\r/g, '').replace(/\t/g, ' ').split('\n'), vars = {}, B = [], seen = { unit: null, unitLine: 0, jumps: [], odd: [], unknown: [], sets: [] };
  L.forEach((line, i) => {
    const n = i + 1, notes = [...line.matchAll(/\(([^)]*)\)/g)].map(m => m[1].trim()).filter(Boolean);
    let code = line.toUpperCase().replace(/\([^)]*\)/g, ' ').replace(/\([^)]*$/, ' ').replace(/<[^>]*>/g, ' ').replace(/;.*$/, ' ').trim();
    const skip = /^\/\d?/.test(code); if (skip) code = code.replace(/^\/\d?/, '').trim();
    const b = { n, notes, G: [], M: [], o: {}, t: {}, skip, code }; B.push(b);
    if (!code || code === '%') return;
    const set = /^(?:N\d+\s*)?#(\d+)\s*=\s*(.+)$/.exec(code);
    if (set) { try { vars[+set[1]] = sum(set[2].trim(), vars); } catch { vars[+set[1]] = null; } b.set = +set[1]; seen.sets.push(n); return; }
    if (/^(N\d+\s*)?(IF|WHILE|GOTO|END|DO)\b/.test(code) || /^(N\d+\s*)?(IF|WHILE)\[/.test(code)) { b.jump = true; seen.jumps.push(n); return; }
    const { W, odd } = scan(code); if (odd) seen.odd.push([n, odd.slice(0, 20)]);
    for (const [c, v] of W) {
      let x = null; try { x = sum(v, vars); } catch { seen.odd.push([n, c + v]); }
      if (x === null) seen.unknown.push(n);
      if (c === 'G') b.G.push(x); else if (c === 'M') b.M.push(x); else if (!(c in b.o) || b.o[c] === null) { b.o[c] = x; b.t[c] = v; }
    }
    if (b.G.includes(20)) { seen.unit ||= 'in'; seen.unitLine ||= n; } if (b.G.includes(21)) { seen.unit ||= 'mm'; seen.unitLine ||= n; }
  });
  return { B, L, seen };
}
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
