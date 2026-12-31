// Compares this app's reader with LinuxCNC's own interpreter (rs274), move by move.
import os from 'node:os'; import fs from 'fs'; import { execFileSync } from 'child_process';
import { planTurn, GLAND, TURN_TOOLS, TURN_CUT } from '../src/plan-turn.js'; import { postTurn } from '../src/post-turn.js'; import { readTurn } from '../src/check-turn.js';
// RS274 is a small shell script that sets up LinuxCNC's environment and runs: rs274 "$@"
const TMP = os.tmpdir(); if (!process.env.RS274) { console.log('Set RS274 to run this one. See the note in the file.'); process.exit(0); }
const run = f => execFileSync('bash', [process.env.RS274, '-g', '-t', TMP + '/lathe.tbl', f], { encoding: 'utf8', maxBuffer: 1e8 });
const p = planTurn(GLAND, TURN_TOOLS, TURN_CUT);
for (const unit of ['mm', 'in']) {
  const text = postTurn(p, { control: 'linuxcnc', unit, maxRpm: 2500, machine: 'LINUXCNC' }).replace(/^G53.*\n/gm, '') /* home moves print as zeros there and cannot be told from cuts */, file = `${TMP}/gland-${unit}.ngc`; fs.writeFileSync(file, text);
  const real = [], raw = run(file); let inch = false; for (const l of raw.split('\n')) { const u = /USE_LENGTH_UNITS\(CANON_UNITS_(\w+)/.exec(l); if (u) inch = u[1] === 'INCHES'; const k = inch ? 25.4 : 1; let m = /STRAIGHT_(TRAVERSE|FEED)\(([^)]*)\)/.exec(l); if (m) { const v = m[2].split(',').map(Number); real.push({ g: m[1] === 'FEED' ? 1 : 0, r: v[0] * k, z: v[2] * k }); continue; } m = /ARC_FEED\(([^)]*)\)/.exec(l); if (m) { const v = m[1].split(',').map(Number); real.push({ g: 2, r: v[1] * k, z: v[0] * k, cr: v[3] * k, cz: v[2] * k, rot: v[4] }); } }
  const mine = readTurn(text, { control: 'linuxcnc', unit }).moves.filter(m => !m.home), R = real;
  const clean = []; for (const q of R) { const a = clean.at(-1); if (a && Math.hypot(a.z - q.z, a.r - q.r) < 1e-7 && q.g !== 1) continue; clean.push(q); }
  let worst = 0, bad = 0, arcs = 0; const n = Math.max(mine.length, clean.length); for (let i = 0; i < n; i++) { const a = mine[i], b = clean[i]; if (!a || !b) { bad++; continue; } const d = Math.hypot(a.b.z - b.z, a.b.r - b.r); worst = Math.max(worst, d); const kind = a.g === 0 ? 0 : a.g === 2 || a.g === 3 ? 2 : 1; if (kind !== b.g || d > 0.002) { if (bad++ < 4) console.log('  differs at', i, a.n, a.g, a.b, b); } if (b.g === 2 && a.arc) { arcs++; const e = Math.hypot(a.arc.c.z - b.cz, a.arc.c.r - b.cr); worst = Math.max(worst, e); } }
  console.log(`${unit}: this reader ${mine.length} moves, LinuxCNC ${clean.length}; ${bad} differ; largest distance ${worst.toFixed(5)} mm; ${arcs} arcs; interpreter ${/error|Bad|unknown/i.test(raw) ? 'complained' : 'raised no error'}`);
  if (bad) process.exitCode = 1;
}
