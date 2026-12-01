// API client. Talks to the Node server when it is there; otherwise runs the same
// API core in the browser against localStorage, so every screen keeps working offline.
import { createCore } from '../shared/core.js';
import { createLocalStore } from './store-local.js';

let mode = null; // 'server' | 'offline'
let local = null;

async function detect() {
  if (mode) return mode;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1500);
    const r = await fetch('api/state', { signal: ctl.signal, headers: { Accept: 'application/json' } });
    clearTimeout(t);
    mode = r.ok && (r.headers.get('content-type') || '').includes('json') ? 'server' : 'offline';
  } catch { mode = 'offline'; }
  if (mode === 'offline') local = createCore(createLocalStore());
  return mode;
}

export async function api(method, path, body) {
  await detect();
  if (mode === 'offline') {
    const out = local(method, '/api/' + path, body ? JSON.parse(JSON.stringify(body)) : {});
    if (out.status >= 400) throw Object.assign(new Error(out.body.error), { status: out.status, fields: out.body.fields });
    return out.body;
  }
  const r = await fetch('api/' + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { status: r.status, fields: data.fields });
  return data;
}
export const getMode = () => mode;
