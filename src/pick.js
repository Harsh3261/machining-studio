// What a chosen file is, told by what is in it. The file boxes ask for any file: with a list of endings, an iPhone greys out each one it
// does not know (.nc, .tap, .step), and only .txt is left.
const dec = new TextDecoder('latin1');
export function kindOf(name, b) {
  const t = dec.decode(b), end = (name.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();
  if (/ISO-10303-21/.test(t)) return 'step';
  if (b[0] === 31 && b[1] === 139) return end === 'machining' ? 'job' : 'zip';
  if (t.startsWith('PK\x03\x04')) return /^(docx|xlsx|pptx|3mf)$/.test(end) ? 'other' : 'zip';
  if (t.startsWith('%PDF')) return 'pdf';
  if (/^[\s\ufeffï»¿]*\{/.test(t) && (/part-?studio/i.test(t) || /^(json|partstudio)$/.test(end))) return 'studio';
  if (end === 'partstudio') return 'studio';
  if (/^(stl|obj|3mf|igs|iges|x_t|x_b|sldprt|sldasm|ipt|dwg|dxf|catpart|prt|f3d)$/.test(end)) return 'cad';
  if (/^ste?p$/.test(end)) return 'badstep';
  if (t.slice(4, 8) === 'ftyp' || t.startsWith('\x89PNG') || t.startsWith('\xff\xd8\xff') || t.startsWith('GIF8')) return 'media';
  let odd = 0, i = 0; while (b[i] === 0) i++; if (i === b.length && i) return 'other'; b = b.subarray(i); // a program sent over a cable can start with empty characters
  for (const c of b) if (c < 9 || (c > 13 && c < 32 && c !== 18 && c !== 20 && c !== 17 && c !== 19)) odd++;
  return b.length && odd > b.length * .1 ? 'other' : 'text';
}
const WHY = {
  zip: 'is a zip, so the files are still packed together. On a phone, tap it in the Files app to unpack it. Then choose the files in the new folder.',
  pdf: 'is a PDF. A drawing can be looked at, but not cut from. Choose the program or the STEP file.',
  studio: 'is a Part Studio file. Open it in Part Studio, show one part, and press Send to machining. On a phone that button is near the end of the bottom row.',
  cad: 'is a drawing or model of a kind that is not read here. Save it as STEP in your CAD program, and open that.',
  badstep: 'is named as a STEP file, but there is no STEP text in it. Save it again from your CAD program.',
  media: 'is a picture or a video. Choose the program or the STEP file.',
  other: 'is not text and not a STEP file, so it cannot be read here.',
  empty: 'is empty. If it is in iCloud, open it once in the Files app so that it is brought down to the phone.',
  lost: 'could not be read. If it is in iCloud, open it once in the Files app so that it is brought down to the phone.',
  badjob: 'is not a whole job saved by this site, or it was cut short. Send or save it again.',
  wantstep: 'is a program, not a 3D model. A STEP file is needed here, ending in .step or .stp.',
  wanttext: 'is a 3D model or a whole job. A text file is needed here.' };
export const notRead = L => tell([...L].map(f => [f.name, WHY.lost])); // the first look went well, and then the file could not be read to its end
const isStep = new WeakSet(), isJob = new WeakSet(); export const stepFile = f => isStep.has(f), jobFile = f => isJob.has(f), badJob = f => tell([[f.name, WHY.badjob]]);
// the files that can be used for this box; the others are named, with what to do about them
export async function usable(L, want = 'any') {
  const good = [], bad = [];
  for (const f of L) { let k; try { k = f.size ? kindOf(f.name, new Uint8Array(await f.slice(0, 4096).arrayBuffer())) : 'empty'; } catch (e) { k = 'lost'; }
    if (k === 'step') isStep.add(f); if (k === 'job') isJob.add(f);
    if (k === 'step' ? want !== 'text' : k === 'job' ? want === 'any' || want === 'part' : k === 'text' && want !== 'step' && want !== 'part') good.push(f); else bad.push([f.name, WHY[k === 'step' || k === 'job' ? 'wanttext' : k === 'text' ? 'wantstep' : k]]); }
  if (bad.length) tell(bad); return good;
}
function tell(bad) {
  let d = document.getElementById('wrongfile'); if (!d) { d = document.createElement('dialog'); d.id = 'wrongfile'; d.setAttribute('aria-labelledby', 'wfh'); document.body.append(d); }
  d.innerHTML = '<div class="ask"><h2 id="wfh"></h2></div>'; const box = d.firstChild; box.firstChild.textContent = bad.length > 1 ? 'These files cannot be opened here' : 'This file cannot be opened here';
  for (const [n, why] of bad.slice(0, 4)) { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = n; b.style.overflowWrap = 'anywhere'; p.append(b, ' ' + why); box.append(p); }
  const p = document.createElement('p'), c = document.createElement('button'); p.textContent = 'What opens: G-code as text, with any ending (.nc, .txt, .tap, .min and others), 3D models as .step or .stp, and whole jobs saved here as .machining.'; c.innerHTML = '<b>Close</b>'; c.onclick = () => d.close(); box.append(p, c); d.showModal();
}
