// SQLite store for the Node server (built-in node:sqlite, no packages to install).
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = {
  profile: { cols: ['procedure_at INTEGER', 'usual_hr INTEGER', 'usual_bp TEXT', 'usual_temp REAL', 'pin TEXT', 'disguise INTEGER', 'private_notif INTEGER', 'watch_hr INTEGER', 'watch_bp INTEGER', 'watch_temp INTEGER', 'watch_sleep INTEGER', 'haptics INTEGER', 'onboarded INTEGER'], json: [] },
  vitals: { cols: ['kind TEXT NOT NULL', 'value TEXT NOT NULL', "source TEXT NOT NULL CHECK (source IN ('watch','user'))", 'measured_at INTEGER NOT NULL', 'note TEXT'], json: [] },
  checkins: { cols: ['created_at INTEGER NOT NULL', 'kind TEXT', 'symptoms TEXT', 'pads INTEGER', 'pain INTEGER', 'dizziness INTEGER', 'vitals TEXT', 'level TEXT', 'result TEXT', 'recheck_at INTEGER', 'answer TEXT'], json: ['symptoms', 'vitals', 'result'] },
  medicines: { cols: ['name TEXT NOT NULL', 'dose TEXT', 'purpose TEXT', 'times TEXT', 'start_at INTEGER', 'days INTEGER', 'active INTEGER'], json: ['times'] },
  doses: { cols: ['med_id INTEGER REFERENCES medicines(id)', 'name TEXT', 'due_at INTEGER', 'taken_at INTEGER'], json: [] },
  moods: { cols: ['created_at INTEGER', 'mood INTEGER', 'settled INTEGER', 'energy INTEGER', 'activity TEXT', 'after TEXT'], json: [] },
  journal: { cols: ['created_at INTEGER', 'text TEXT'], json: [] },
  shares: { cols: ['token TEXT UNIQUE', 'kind TEXT', 'created_at INTEGER', 'expires_at INTEGER', 'scope TEXT', 'revoked_at INTEGER'], json: ['scope'] },
  messages: { cols: ['created_at INTEGER', '"to" TEXT', 'text TEXT', 'reply TEXT'], json: [] }
};

export function createSqliteStore(file) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  for (const [t, s] of Object.entries(SCHEMA)) db.exec(`CREATE TABLE IF NOT EXISTS ${t} (id INTEGER PRIMARY KEY AUTOINCREMENT, ${s.cols.join(', ')})`);
  db.exec('CREATE INDEX IF NOT EXISTS vitals_kind ON vitals(kind, measured_at); CREATE INDEX IF NOT EXISTS doses_due ON doses(due_at);');
  const names = Object.fromEntries(Object.entries(SCHEMA).map(([t, s]) => [t, s.cols.map((c) => c.split(' ')[0].replace(/"/g, ''))]));
  const q = (c) => `"${c}"`;
  const decode = (t, row) => {
    if (!row) return null;
    const o = { ...row };
    for (const k of SCHEMA[t].json) if (o[k] != null) o[k] = JSON.parse(o[k]);
    return o;
  };
  const encode = (t, k, v) => (SCHEMA[t].json.includes(k) && v != null ? JSON.stringify(v) : typeof v === 'boolean' ? (v ? 1 : 0) : v ?? null);
  return {
    all(t) { return db.prepare(`SELECT * FROM ${t} ORDER BY id`).all().map((r) => decode(t, r)); },
    get(t, id) { return decode(t, db.prepare(`SELECT * FROM ${t} WHERE id = ?`).get(id)); },
    insert(t, row) {
      const keys = Object.keys(row).filter((k) => k === 'id' || names[t].includes(k));
      const info = db.prepare(`INSERT INTO ${t} (${keys.map(q).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => encode(t, k, row[k])));
      return this.get(t, Number(row.id ?? info.lastInsertRowid));
    },
    update(t, id, patch) {
      const keys = Object.keys(patch).filter((k) => names[t].includes(k));
      if (keys.length) db.prepare(`UPDATE ${t} SET ${keys.map((k) => `${q(k)} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => encode(t, k, patch[k])), id);
      return this.get(t, id);
    },
    remove(t, id) { db.prepare(`DELETE FROM ${t} WHERE id = ?`).run(id); },
    clear(t) { db.prepare(`DELETE FROM ${t}`).run(); }
  };
}
