// Faults to plant in a finished program. Each one changes the text only. The checker has to stop every one of them.
const at = (L, re, k = 0) => { let c = 0; for (let i = 0; i < L.length; i++) if (re.test(L[i]) && c++ === k) return i; return -1; };
const sub = (re, to, k = 0) => L => { const i = at(L, re, k); if (i >= 0) L[i] = L[i].replace(re, to); return i; };
const cut = (re, k = 0, n = 1) => L => { const i = at(L, re, k); if (i >= 0) L.splice(i, n); return i; };
const add = (re, line, k = 0) => L => { const i = at(L, re, k); if (i >= 0) L.splice(i, 0, line); return i; };
export const TURN_FAULTS = [
  ['Decimal point lost', sub(/^G1 Z-34\.306/, 'G1 Z-34306')],
  ['Inch code in a millimetre file', sub(/^G21$/, 'G20')],
  ['Tool 3 runs with offset 4', sub(/^T0303$/, 'T0304')],
  ['Tool called without its offset', sub(/^T0505$/, 'T0500')],
  ['Spindle never started', L => { L.forEach((l, i) => { L[i] = l.replace(/ M3$/, ''); }); return at(L, /^G96 S/); }],
  ['Wrong work offset, G55', sub(/^G54$/, 'G55')],
  ['No speed limit for constant surface speed', L => { let f = -1; for (let i = L.length; i--;) if (/^G50 S/.test(L[i])) { L.splice(i, 1); f = i; } return f; }],
  ['Feed per minute instead of per turn', sub(/G99$/, 'G98')],
  ['Arc turned the wrong way', sub(/^G2 X63\.2/, 'G3 X63.2')],
  ['Turret turns without going home', L => { const i = at(L, /^G28 U0\./, 2); if (i >= 0) L.splice(i, 2); return i; }],
  ['Tool change left out', cut(/^T0606$/)],
  ['Finished diameter 0.3 mm too small', sub(/^G1 X57\.916/, 'G1 X57.616')],
  ['Bore 0.3 mm too deep', sub(/^G1 Z-30\.$/, 'G1 Z-30.3')],
  ['Thread lead 1.5 instead of 2', sub(/^(G76 X.*)F2\./, '$1F1.5')],
  ['Rapid straight into the bar', sub(/^G0 X72\. Z2\. M8/, 'G0 X60. Z-10. M8')],
  ['Feed ten times too fast', sub(/^G74 (Z\S+ Q\d+) F0\.2/, 'G74 $1 F2.')],
  ['Boring bar pulled back too far inside the bore', sub(/^G1 X21\.4 Z-29\.6/, 'G1 X15. Z-29.6')],
  ['Part cut off 5 mm short', sub(/^G0 Z-55\.$/, 'G0 Z-50.')],
  ['Unknown builder code, M69', add(/^G76 P/, 'M69')],
  ['End of program missing', cut(/^M30$/)],
].map(([name, edit]) => ({ name, edit }));
export function plant(text, f) { const L = text.split('\n'), i = f.edit(L); return { text: L.join('\n'), line: i + 1, found: i >= 0 }; }
export const MILL_FAULTS = [
  ['Decimal point lost', sub(/^G0 X58\. Y-18\.3$/, 'G0 X58 Y-18.3')],
  ['Inch code in a millimetre file', sub(/^G21$/, 'G20')],
  ['Tool 2 uses length offset 3', sub(/^G43 H2 /, 'G43 H3 ')],
  ['Length offset left out', sub(/^G43 H3 (.*)$/, 'G0 $1')],
  ['Spindle never started', sub(/^(S2016) M3$/, '$1')],
  ['Wrong work offset, G55', sub(/^G54$/, 'G55')],
  ['Incremental mode left on', (L) => { const i = at(L, /^G90$/, 1); if (i >= 0) L.splice(i, 1); return i; }],
  ['Tool change left out', cut(/^T4 M6$/)],
  ['Tool change without going home', L => { const i = at(L, /^G91 G28 Z0\./, 2); if (i >= 0) L.splice(i, 1); return i; }],
  ['Retract left out before a rapid', (L) => { const i = at(L, /^G0 Z50\.$/, 2); if (i >= 0) L[i] = '(' + L[i] + ')'; const j = at(L.slice(i), /^G91 G28 Z0/); if (j >= 0) L.splice(i + j, 0, 'G0 X20. Y5.'); return i; }],
  ['Arc turned the wrong way', sub(/^G2 X-6\.3 Y6\./, 'G3 X-6.3 Y6.')],
  ['Pocket 0.3 mm too deep', L => { let f = -1; for (let i = 0; i < L.length; i++) if (/^G1 .*Z-10\.$/.test(L[i])) { L[i] = L[i].replace('Z-10.', 'Z-10.3'); f = f < 0 ? i : f; } return f; }],
  ['Wall 0.3 mm too far in', L => { let k = -1; for (let i = L.length; i--;) if (/^G1 Y64\.$/.test(L[i])) { L[i] = 'G1 X-5.7 Y64.'; k = i; break; } return k; }],
  ['One hole moved by 1 mm', sub(/^X90\. Y60\.$/, 'X89. Y60.', 1)],
  ['Holes not drilled through', sub(/Z-28\.554/, 'Z-20.')],
  ['G80 left out after drilling', L => { const i = at(L, /^G80$/, 0); if (i >= 0) { L.splice(i, 1); L[i] = 'Z50.'; } return i; }],
  ['Straight plunge into metal', L => { const i = at(L, /^G1 X61\.7 Z0\.091/); if (i >= 0) L[i] = 'G1 Z-3. F306.4'; return i; }],
  ['Feed ten times too fast', sub(/F112\.3/, 'F1123.')],
  ['Deeper than the flutes, into the jaws', L => { let f = -1; for (let i = 0; i < L.length; i++) if (/^G0 Z-25\.5$/.test(L[i])) { L[i] = 'G0 Z-32.'; f = i; } return f; }],
  ['End of program missing', cut(/^M30$/)],
].map(([name, edit]) => ({ name, edit }));
