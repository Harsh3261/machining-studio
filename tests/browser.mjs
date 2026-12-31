// Shared by the page tests: serves the app from this folder and opens Chromium.
// Needs Playwright (npm install). CHROME=/path/to/chrome uses a browser of your own. SHOTS=folder says where pictures go.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
export const ROOT = path.resolve(import.meta.dirname, '..'), SHOTS = process.env.SHOTS || path.join(os.tmpdir(), 'machining-studio-shots');
fs.mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
export async function serve() {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, q.url.split('?')[0] === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0);
  await new Promise(r => srv.once('listening', r)); return { srv, url: `http://127.0.0.1:${srv.address().port}/` };
}
export async function launch(kind = 'chromium') {
  const pw = await import('playwright'); if (kind !== 'chromium') return pw[kind].launch();
  return pw.chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
}
