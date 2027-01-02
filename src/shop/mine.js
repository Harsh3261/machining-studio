// The tools that a person says they have. Kept in this browser only.
const KEY = 'machining-studio-mytools'; let held = null; // held: the list while the browser refuses to keep it, so that it counts until the page is closed
const list = h => h && typeof h === 'object' ? Object.fromEntries(Object.entries(h).filter(([, L]) => Array.isArray(L)).map(([k, L]) => [k, L.filter(v => typeof v === 'number' && v > 0 && v < 1e4)]).filter(([, L]) => L.length)) : {};
export const mine = () => { if (held) return structuredClone(held); try { const m = JSON.parse(localStorage.getItem(KEY)); return { on: !!m?.on, have: list(m?.have) }; } catch { return { on: false, have: {} }; } };
export const keep = m => { try { localStorage.setItem(KEY, JSON.stringify(m)); held = null; return true; } catch { held = structuredClone(m); return false; } };
// for the planner: sizes in mm by kind, or nothing when the list is not used
export function forPlan(m = mine()) { if (!m.on) return null; const u = (...k) => [...new Set(k.flatMap(q => m.have[q] || []))].filter(v => v > 0).sort((a, b) => b - a); return { end: u('endmill', 'rougher', 'bull'), flat: u('endmill'), face: u('facemill'), spot: u('spot'), drill: u('drill', 'cdrill', 'idrill'), ream: u('reamer'), tap: u('tap', 'stap', 'ftap') }; }
