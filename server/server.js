// Bloom Again server: serves the app and its REST API from one process.
// Run: node server/server.js   (Node 22.5 or newer; no npm install needed)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSqliteStore } from './store-sqlite.js';
import { createCore } from '../shared/core.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 3000);
const DB = process.env.DB || path.join(ROOT, 'data', 'bloom.db');
fs.mkdirSync(path.dirname(DB), { recursive: true });
// CLOCK lets a demo run at a fixed story time, e.g. CLOCK="2026-11-30T23:40:00" (time then moves on normally).
const offset = process.env.CLOCK ? Date.parse(process.env.CLOCK) - Date.now() : 0;
const handle = createCore(createSqliteStore(DB), () => Date.now() + offset);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

// CORS lets the Flutter web build (flutter run -d chrome) call the API; phone builds don't need it.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { ...CORS, 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function serveStatic(req, res) {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/' || p.startsWith('/clinic/')) p = '/index.html';
  const base = p.startsWith('/shared/') ? ROOT : path.join(ROOT, 'public');
  const file = path.normalize(path.join(base, p));
  if (!file.startsWith(base)) return send(res, 403, { error: 'Forbidden' });
  fs.readFile(file, (e, buf) => (e ? send(res, 404, 'Not found', 'text/plain') : send(res, 200, buf, TYPES[path.extname(file)] || 'application/octet-stream')));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  if (!req.url.startsWith('/api/')) return serveStatic(req, res);
  let raw = '';
  req.on('data', (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
  req.on('end', () => {
    let body = {};
    if (raw) { try { body = JSON.parse(raw); } catch { return send(res, 400, { error: 'Body must be JSON.' }); } }
    const out = handle(req.method, req.url, body);
    send(res, out.status, out.body);
  });
});
server.listen(PORT, '0.0.0.0', () => console.log(`Bloom Again running at http://localhost:${PORT}  (database: ${DB})`));
