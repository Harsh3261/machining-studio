// The tools that a person says they have. Kept in this browser only.
const KEY = 'machining-studio-mytools';
export const mine = () => { try { const m = JSON.parse(localStorage.getItem(KEY)); return m && typeof m === 'object' ? { on: !!m.on, have: m.have && typeof m.have === 'object' ? m.have : {} } : { on: false, have: {} }; } catch { return { on: false, have: {} }; } };
export const keep = m => { try { localStorage.setItem(KEY, JSON.stringify(m)); return true; } catch { return false; } };
// for the planner: sizes in mm by kind, or nothing when the list is not used
export function forPlan(m = mine()) { if (!m.on) return null; const u = (...k) => [...new Set(k.flatMap(q => m.have[q] || []))].filter(v => v > 0).sort((a, b) => b - a); return { end: u('endmill', 'rougher', 'bull'), flat: u('endmill'), face: u('facemill'), spot: u('spot'), drill: u('drill', 'cdrill', 'idrill'), ream: u('reamer'), tap: u('tap', 'stap', 'ftap') }; }
