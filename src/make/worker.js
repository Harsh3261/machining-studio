// Plans a part, writes its programs, then reads them back and measures the result. Beside the page; nothing leaves the device.
import { field, mesh } from '../film/model.js';
import { readStep } from '../film/step.js';
import { millPlan, millShare } from './mill.js';
import { lathePlan, turnedShare } from './lathe.js';
import { checkLathe, checkMill, verdict } from './check.js';
import { secondJob } from './second.js';
import { cut } from './cut.js';
import { finest, inWords, open as toKnow, uncut } from '../film/asked.js';
let occt = null, hand = null; // the part in hand, coarse and fine
async function open(key, bytes) {
  if (hand?.key === key) return hand; if (!occt) { const { default: make } = await import('../../lib/occt-import-js.js'), url = new URL('../../lib/occt-import-js.wasm', import.meta.url).href; occt = await make({ locateFile: () => url }); }
  const b = new Uint8Array(bytes), fine = occt.ReadStepFile(b, { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: 0.003, angularDeflection: 0.1 }), rough = readStep(occt, b); if (!fine.success || !fine.meshes.length || !rough) throw Error('no solid'); return hand = { key, M: mesh(fine), N: mesh(rough), F: null };
}
// a large bar stands a deeper cut than a thin one: twice the depth from 120 mm, in between from 60. An estimate, and the page says so
const bold = (c, kind, x) => (kind === 'turn' || kind === 'bore') && x?.d > (kind === 'bore' ? 30 : 60) ? { ...c, ap: c.ap * (kind === 'bore' ? Math.min(3, x.d / 20) : Math.min(2, x.d / 60)), src: [...new Set([...(c.src || []), 'judgement'])] } : c;
// turning: the ridge between two turns gives Ra = f² / (32 r); four fifths of that feed is used. Milling: a third less per tooth
const smooth = (c, kind, x, ra) => !ra || ra > 1.6 ? c : kind === 'fturn' ? { ...c, f: Math.min(c.f, 0.8 * Math.sqrt(32 * (x?.nose || 0.4) * ra / 1000)) } : kind === 'finish' && c.fz ? { ...c, fz: c.fz * 0.67 } : c;
// the casting: coarser is enough for it, and its distances are kept as long as it is the same file
let raw = null; function casting(c) { if (raw?.key === c.key) return raw; const b = new Uint8Array(c.bytes), m = occt.ReadStepFile(b, { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: 0.03, angularDeflection: 0.15 }); if (!m.success || !m.meshes.length) throw Error('no casting'); const M = mesh(m); return raw = { key: c.key, M, F: field(M, 2e6) }; }
self.onmessage = async ({ data: q }) => {
  try {
    const h = await open(q.key, q.bytes); if (q.do === 'look') { postMessage({ do: 'look', id: q.id, turned: turnedShare(h.M, null), flat: millShare(h.M) }); return; }
    { const U = uncut(q.o.part); if (U.length) { postMessage({ do: 'failed', id: q.id, why: `The drawing says that no metal may be cut away on ${U.some(m => m === q.o.part.finish.general) ? 'every face without its own sign' : U.some(m => !m.where) ? 'a face that could not be found' : `${U.reduce((a, m) => a + m.where.length, 0)} of its faces`}. This planner cuts every face from a raw piece and cannot leave one alone, so it makes no program for this part.` }); return; } }
    h.F ||= field(h.N, 2.5e6); const C = q.cast ? casting(q.cast) : null, o = { ...q.o, field: h.F, ...(C ? { cast: C } : {}), cut: (kind, x) => smooth(bold(cut(q.o.material, kind, x), kind, x), kind, x, finest(q.o.part)) }, plan = q.kind === 'lathe' ? lathePlan(h.M, o) : millPlan(h.M, o); if (plan?.fail) { postMessage({ do: 'failed', id: q.id, why: plan.fail }); return; } if (!plan) { postMessage({ do: 'failed', id: q.id, why: 'This part is not round about one axis, so the lathe planner cannot make it. Try a mill.' }); return; } { const four = v => plan.inch ? `${(v / 25.4).toFixed(4)}"` : `${+v.toFixed(3)} mm`, p = q.o.part; plan.ask.unshift(...toKnow(p, four)); /* in the drawing's own words, next to what the shape showed */ for (const [t, L] of p ? inWords(p, four) : []) if (t === 'Keyways' || t === 'Flats' && q.kind === 'lathe' || t === 'Chamfers' && q.kind === 'mill' && p.chamfers.some(c => !c.inside)) plan.left.push(`${t} in the drawing: ${L.slice(0, 8).join('; ')}`); }
    postMessage({ do: 'planned', id: q.id });
    const in4 = v => (v / 25.4).toFixed(4), mm = v => String(+v.toFixed(3)), num = plan.inch ? in4 : mm, U = { step: 0.05, num, size: v => num(v) + (plan.inch ? '"' : ' mm') }, K = (q.kind === 'lathe' ? checkLathe : checkMill)(plan, h.F, h.N, U, q.small ? 1.5e6 : 3e6), say = verdict(plan, K);
    const out = (plan, K) => { if (plan.castFaces) plan.castList = [...plan.castFaces]; delete plan.castFaces; return K.map(({ earlier, hits, loose, tally, lumps, total, rows, found }) => ({ earlier, hits, loose, tally, lumps, total, rows: rows.map(({ name, where, state, text, n }) => ({ name, where, state, text, n })), found: found.map(({ level, title, why }) => ({ level, title, why })) })); };
    // what the lathe leaves for a mill: bolt holes, flats, keyways, cross holes
    let second = null; if (q.kind === 'lathe' && plan.forMill?.length && !say.stop) { postMessage({ do: 'second', id: q.id }); try { const p2 = secondJob(h.M, h.N, h.F, plan, { ...o, ...q.mill, cast: undefined }, U); if (p2) { const K2 = checkMill(p2, h.F, h.N, U, q.small ? 1.5e6 : 3e6), V2 = verdict(p2, K2); if (!V2.stop) { const made = new Set([...K2.at(-1).rows.filter(r => r.state === 'ok').flatMap(r => r.fs), ...p2.setups.flatMap(s => s.known || [])]); if (V2.good) say.left = say.left.filter(r => r.state !== 'uncut' && !r.fs.every(f => made.has(f))); /* what the mill has put on size, or has told about */ second = { plan: p2, checks: out(p2, K2), say: V2 }; } } } catch (e) { console.error('second', e.stack); } }
    if (second?.say.good && !say.off.length && say.left.length) { plan.left = plan.left.filter(t => !plan.forMill.includes(t)); say.ok = say.all - say.left.reduce((a, r) => a + (r.n || 1), 0); say.both = true; } else if (second?.say.good && !say.off.length) { plan.left = plan.left.filter(t => !plan.forMill.includes(t) && !/^(Flats|Keyways) in the drawing/.test(t)); say.left = []; say.good = true; say.ok = say.all; say.both = true; } delete plan.round;
    postMessage({ do: 'made', id: q.id, plan, checks: out(plan, K), say, second });
  } catch (e) { console.error(e); postMessage({ do: 'failed', id: q.id, why: /no casting/.test(e.message) ? 'The casting file could not be read. Export it again as STEP, as one solid.' : /no solid/.test(e.message) ? 'The shape of this part could not be read.' : 'The program could not be made for this shape.', stack: e.stack }); }
};
