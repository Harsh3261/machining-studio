// Works beside the page: plans, writes, reads back, simulates and checks. Keeps pictures of the stock so that the page can play the cut.
import { planTurn, GLAND, TURN_TOOLS, TURN_CUT } from './plan-turn.js';
import { postTurn } from './post-turn.js';
import { judgeTurn, readTurn } from './check-turn.js';
import { planMill, BLOCK, MILL_TOOLS, MILL_CUT } from './plan-mill.js';
import { postMill } from './post-mill.js';
import { judgeMill, readMill } from './check-mill.js';
import { TURN_FAULTS, MILL_FAULTS, plant } from './faults.js';

const NZ = 560, SHOTS = 150;
const job = q => {
  if (q.kind === 'turn') { const c = structuredClone(TURN_CUT); for (const [k, v] of Object.entries(q.cut || {})) { const [a, b] = k.split('.'); if (b) c[a][b] = v; else c[a] = v; } const p = planTurn(GLAND, TURN_TOOLS, c); return { plan: p, cut: c, job: { part: GLAND, stock: p.stock, tools: TURN_TOOLS }, write: postTurn, judge: judgeTurn, read: readTurn }; }
  const c = structuredClone(MILL_CUT); for (const [k, v] of Object.entries(q.cut || {})) { const [a, b] = k.split('.'); if (b) c[a][b] = v; else c[a] = v; } const p = planMill(BLOCK, MILL_TOOLS, c); return { plan: p, cut: c, job: { part: BLOCK, stock: p.stock, jaws: p.jaws, tools: MILL_TOOLS }, write: postMill, judge: judgeMill, read: readMill };
};
const opts = q => ({ control: q.control, unit: q.unit, machine: q.machine });
const length = m => { const L = m.arc ? Math.abs(m.arc.d) * (m.arc.rad ?? m.arc.r) : Math.hypot(...Object.keys(m.b).map(k => m.b[k] - (m.a[k] ?? m.b[k]))); return m.home || m.start ? 0 : m.g ? (m.g === 33 ? L * 0.35 : L) : Math.min(L * 0.25, 12); };
const slim = j => ({ ok: j.ok, checks: j.checks, bad: j.read.bad.slice(0, 40), total: j.sim.total, vol: j.sim.vol, path: j.sim.path, maxRpm: j.sim.maxRpm, times: [...j.sim.times].map(([t, v]) => [t, v.cut, v.rapid]) });

self.onmessage = ({ data: q }) => {
  try {
    const J = job(q);
    if (q.type === 'faults') {
      const text = J.write(J.plan, { control: 'fanuc', unit: 'mm', maxRpm: q.maxRpm, machine: q.machine?.model }), L = q.kind === 'turn' ? TURN_FAULTS : MILL_FAULTS, base = J.judge(text, J.job, { control: 'fanuc', unit: 'mm' });
      L.forEach((f, i) => { const p = plant(text, f), j = J.judge(p.text, J.job, { control: 'fanuc', unit: 'mm' }), c = j.checks.find(k => !k.ok); postMessage({ id: q.id, fault: { i, name: f.name, caught: !j.ok, by: c?.title, msg: c?.msg, line: p.line }, base: base.ok, of: L.length }); });
      postMessage({ id: q.id, done: true }); return;
    }
    let text = q.text ?? J.write(J.plan, { control: q.control, unit: q.unit, long: q.long, maxRpm: q.maxRpm, machine: q.machine?.model }), line = 0;
    if (q.fault !== undefined && q.fault !== null) { const f = (q.kind === 'turn' ? TURN_FAULTS : MILL_FAULTS)[q.fault], p = plant(text, f); text = p.text; line = p.line; }
    // lengths first, then one run that takes pictures of the stock at even steps of the way
    const moves = J.read(text, opts(q)).moves, run = [0]; for (const m of moves) run.push(run.at(-1) + length(m)); const all = run.at(-1) || 1; let next = 0; const shots = [], when = [];
    const take = (at, a, b) => { when.push(at); if (q.kind === 'turn') { const o = new Float32Array(NZ), n = new Float32Array(NZ), k = a.length / NZ; for (let i = 0; i < NZ; i++) { const j = Math.min(a.length - 1, Math.floor((i + 0.5) * k)); o[i] = a[j]; n[i] = b[j]; } shots.push(o, n); } else shots.push(Float32Array.from(a)); };
    const again = J.judge(text, J.job, { ...opts(q), tick: (m, t, p, a, b) => { const at = run[m.i] + (run[m.i + 1] - run[m.i]) * t; if (at >= next) { take(at, a, b); next = at + all / SHOTS; } } });
    take(all, again.sim.outer || again.sim.H, again.sim.inner);
    postMessage({ id: q.id, text, line, result: slim(again), moves: moves.map(m => ({ n: m.n, g: m.g, a: m.a, b: m.b, arc: m.arc, tool: m.tool, home: m.home || m.start, cyc: m.cyc, f: m.f, s: m.s, css: m.css, clamp: m.clamp })), run, shots, when, grid: q.kind === 'turn' ? { n: NZ, z0: again.sim.zMin, dz: again.sim.N * again.sim.dz / NZ } : { nx: again.sim.nx, ny: again.sim.ny, c: again.sim.c }, ops: J.plan.ops.map(o => ({ n: o.n, title: o.title, tool: o.tool, rpm: o.rpm, f: o.f, cut: o.cut })), stock: J.plan.stock, jaws: J.plan.jaws, part: J.job.part, tools: J.job.tools, cut: J.cut }, shots.map(s => s.buffer));
  } catch (e) { postMessage({ id: q.id, error: e.message }); }
};
