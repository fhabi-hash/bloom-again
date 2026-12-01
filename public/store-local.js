// Browser store: same interface as the SQLite store, kept in localStorage.
// Used when no server is reachable (offline, or the hosted demo), so the app still works (UR4).
const KEY = 'bloom-again-v1';

export function createLocalStore() {
  let state = { t: {}, seq: {} };
  try { const s = localStorage.getItem(KEY); if (s) state = JSON.parse(s); } catch { /* storage blocked: keep in memory */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ } };
  const rows = (t) => (state.t[t] ||= []);
  const clone = (o) => (o ? JSON.parse(JSON.stringify(o)) : null);
  return {
    all(t) { return clone(rows(t)); },
    get(t, id) { return clone(rows(t).find((r) => r.id === id)); },
    insert(t, row) {
      const id = row.id ?? ((state.seq[t] = (state.seq[t] || 0) + 1));
      if (row.id) state.seq[t] = Math.max(state.seq[t] || 0, row.id);
      const r = { ...clone(row), id };
      rows(t).push(r); save(); return clone(r);
    },
    update(t, id, patch) { const r = rows(t).find((x) => x.id === id); if (r) Object.assign(r, clone(patch)); save(); return clone(r); },
    remove(t, id) { state.t[t] = rows(t).filter((r) => r.id !== id); save(); },
    clear(t) { state.t[t] = []; save(); }
  };
}
