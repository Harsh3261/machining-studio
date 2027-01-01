// The form tool that cuts the seat of a hydraulic port: a pilot in the drilled hole, the cone for the O-ring, and a shoulder that touches the face.
// Seat and spot face from the table of ports, which has two sources for each value. How long the pilot is differs from maker to maker: 6 mm is taken here.
import { PORTS } from '../shop/tables.js';
const I = 25.4, plain = s => String(s).toUpperCase().replace(/×/g, 'X').replace(/\s+/g, ' ').trim(), T = new Map(PORTS.map(p => [plain(p[0]), p]));
// the row that a name such as "SAE -6", "SAE -6 port, SAE J1926-1" or "SAE -6 PORT TOOL" speaks of
export function portRow(name) { const s = plain(name); let best = null; for (const [k, p] of T) if ((s === k || s.startsWith(k + ' ') || s.startsWith(k + ',') || s.includes(' ' + k + ' ')) && (!best || k.length > best[0].length)) best = [k, p]; return best?.[1] || null; }
export function portTool(name) {
  const p = portRow(name); if (!p) return null; const [label, thread, seat, depth, half, spot] = p, m = /^M(\d+)X([\d.]+)/.exec(plain(thread)), u = /^(?:(\d+)-)?(\d+)(?:\/(\d+))?-(\d+)/.exec(thread); if (!half) return null; // G threads seal on the face: no cone
  const major = m ? +m[1] : u ? ((+u[1] || 0) + (u[3] ? u[2] / u[3] : +u[2])) * I : null, pitch = m ? +m[2] : u ? I / u[4] : null; if (!major) return null; const d = major - 1.0825 * pitch - 0.25;
  return { label, thread, d, big: spot, len: depth + 6, seat: { r: seat / 2, depth, half }, major, pitch };
}
