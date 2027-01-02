// One file that holds a whole job: the part, the settings, every program and the piece that each one starts from.
// Inside: eight letters, the length of a list, the list as JSON, then the numbers and files that it points to. Packed with gzip.
const MARK = 'MSJOB001', KIND = { Float32Array, Float64Array, Int32Array, Uint32Array, Int16Array, Uint16Array, Int8Array, Uint8Array, Uint8ClampedArray };
const through = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer());
export async function pack(v) {
  const parts = []; let at = 0; const put = (t, a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), i = at; parts.push(u); at += u.length; const pad = -at & 7; if (pad) { parts.push(new Uint8Array(pad)); at += pad; } return { $: t, at: i, n: u.length }; };
  const walk = x => typeof x === 'number' && !Number.isFinite(x) ? { $: 'num', v: String(x) } : x === null || typeof x !== 'object' ? (typeof x === 'function' ? undefined : x) : ArrayBuffer.isView(x) ? put(x.constructor.name, x) : x instanceof ArrayBuffer ? put('ArrayBuffer', new Uint8Array(x)) : x instanceof Set ? { $: 'Set', v: [...x].map(walk) } : x instanceof Map ? { $: 'Map', v: [...x].map(walk) } : Array.isArray(x) ? x.map(walk) : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, walk(y)]));
  const list = new TextEncoder().encode(JSON.stringify(walk(v))), head = new Uint8Array(16 + list.length + (-list.length & 7)); head.set(new TextEncoder().encode(MARK)); new DataView(head.buffer).setUint32(8, list.length, true); head.set(list, 16);
  return through(new Blob([head, ...parts]), new CompressionStream('gzip'));
}
// null when it is not such a file. Text from a file never carries markup into the page
export async function unpack(bytes) {
  let b; try { b = await through(bytes, new DecompressionStream('gzip')); } catch { return null; }
  if (b.length < 16 || new TextDecoder().decode(b.subarray(0, 8)) !== MARK) return null;
  const n = new DataView(b.buffer).getUint32(8, true), base = 16 + n + (-n & 7); if (base > b.length) return null; const clean = s => s.replace(/</g, '‹');
  const cut = (i, l) => { if (!(i >= 0 && l >= 0 && base + i + l <= b.length)) throw Error('short'); return b.buffer.slice(base + i, base + i + l); };
  const walk = x => typeof x === 'string' ? clean(x) : x === null || typeof x !== 'object' ? x : Array.isArray(x) ? x.map(walk) : typeof x.$ === 'string' ? x.$ === 'num' ? Number(x.v) : x.$ === 'Set' ? new Set(x.v.map(walk)) : x.$ === 'Map' ? new Map(x.v.map(walk)) : x.$ === 'ArrayBuffer' ? cut(x.at, x.n) : KIND[x.$] ? new KIND[x.$](cut(x.at, x.n)) : null : Object.fromEntries(Object.entries(x).filter(([k]) => k !== '__proto__').map(([k, y]) => [clean(k), walk(y)]));
  try { return walk(JSON.parse(new TextDecoder().decode(b.subarray(16, 16 + n)))); } catch { return null; }
}
