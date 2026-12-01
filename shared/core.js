// Bloom Again — API core. One route table, two stores:
//   server/store-sqlite.js (Node + SQLite) and public/store-local.js (browser, offline).
import {
  HOUR, DAY, MIN, validateReading, latestVitals, triage, careSummary, CLINICS, CONTACTS,
  validateMedicine, simulatedScan, slotOf, fmtTime, suggestions, moodPattern, plantFor, moodWord,
  weekSummary, clock
} from './logic.js';
import { seed, defaultProfile } from './seed.js';

const TABLES = ['vitals', 'checkins', 'doses', 'medicines', 'moods', 'journal', 'shares', 'messages'];

function err(status, message, fields) { const e = new Error(message); e.status = status; e.fields = fields; return e; }
function token(n = 16) { const c = 'abcdefghijkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }

export function createCore(store, now = () => Date.now()) {
  const profile = () => store.get('profile', 1) || store.insert('profile', { id: 1, ...defaultProfile(now()) });
  if (!store.get('profile', 1)) seed(store, now());

  const vitalsRows = () => {
    const p = profile();
    return store.all('vitals').filter((v) => v.source === 'user' || ({ hr: p.watch_hr, bp: p.watch_bp, temp: p.watch_temp, sleep: p.watch_sleep }[v.kind]));
  };
  const latest = () => latestVitals(vitalsRows(), now());

  // Make dose rows exist for every medicine time from 7 days ago until the end of today.
  function ensureDoses() {
    const meds = store.all('medicines').filter((m) => m.active);
    const doses = store.all('doses');
    const t = now(); const today0 = new Date(t); today0.setHours(0, 0, 0, 0);
    for (const m of meds) {
      for (let d = -7; d <= 0; d++) {
        for (const time of m.times) {
          const [h, mi] = time.split(':').map(Number);
          const due = new Date(today0.getTime() + d * DAY); due.setHours(h, mi, 0, 0);
          if (due.getTime() < m.start_at) continue;
          if (m.days && due.getTime() > m.start_at + m.days * DAY) continue;
          if (!doses.some((x) => x.med_id === m.id && x.due_at === due.getTime())) {
            doses.push(store.insert('doses', { med_id: m.id, name: m.name, due_at: due.getTime(), taken_at: null }));
          }
        }
      }
    }
  }
  function dosesWithNames() {
    ensureDoses();
    const meds = Object.fromEntries(store.all('medicines').map((m) => [m.id, m]));
    return store.all('doses').filter((d) => meds[d.med_id] && meds[d.med_id].active).map((d) => ({ ...d, name: meds[d.med_id].name, dose: meds[d.med_id].dose, purpose: meds[d.med_id].purpose }));
  }
  function activeShares() {
    const t = now();
    return store.all('shares').filter((s) => !s.revoked_at && s.expires_at > t);
  }
  function home() {
    const t = now(); const p = profile();
    const doses = dosesWithNames().filter((d) => !d.taken_at && d.due_at >= t - 3 * HOUR).sort((a, b) => a.due_at - b.due_at);
    const next = doses[0];
    const pending = store.all('checkins').filter((c) => c.recheck_at && !c.answer).sort((a, b) => b.created_at - a.created_at)[0];
    const moods = store.all('moods');
    const todayMood = moods.filter((m) => new Date(m.created_at).toDateString() === new Date(t).toDateString()).sort((a, b) => b.created_at - a.created_at)[0];
    return {
      day: Math.max(1, Math.round((t - p.procedure_at) / DAY)),
      next_dose: next ? { name: next.name, at: next.due_at, label: `${next.name} at ${clock(next.due_at)}` } : null,
      recheck: pending ? { id: pending.id, at: pending.recheck_at, due: pending.recheck_at <= t } : null,
      pattern: moodPattern(moods, t),
      today_mood: todayMood ? moodWord(todayMood.mood) : null,
      sharing: activeShares().map((s) => ({ id: s.id, kind: s.kind, expires_at: s.expires_at }))
    };
  }
  function publicProfile() { const p = { ...profile() }; p.has_pin = !!p.pin; delete p.pin; return p; }

  const routes = [
    ['GET', '/api/state', () => ({ profile: publicProfile(), vitals: latest(), home: home(), now: now() })],
    ['PATCH', '/api/profile', (b) => {
      const allowed = ['disguise', 'private_notif', 'watch_hr', 'watch_bp', 'watch_temp', 'watch_sleep', 'haptics', 'onboarded'];
      const patch = {};
      for (const k of allowed) if (k in b) patch[k] = b[k] ? 1 : 0;
      if ('pin' in b) {
        if (b.pin !== null && !/^\d{4}$/.test(String(b.pin))) throw err(400, 'Use 4 digits for your PIN.');
        patch.pin = b.pin === null ? null : String(b.pin);
      }
      store.update('profile', 1, patch);
      return { profile: publicProfile(), vitals: latest() };
    }],
    ['POST', '/api/lock/verify', (b) => ({ ok: !profile().pin || String(b.pin) === profile().pin })],

    // ----- watch + readings (DG1, C3, C4) -----
    ['POST', '/api/watch/sync', (b) => {
      const t = now();
      const preset = b && b.preset === 'normal' ? { hr: '76', bp: '114/74', temp: '98.5' } : { hr: '104', bp: '98/62', temp: '99.7' };
      for (const [kind, value] of Object.entries(preset)) store.insert('vitals', { kind, value, source: 'watch', measured_at: t, note: null });
      return { vitals: latest() };
    }],
    ['POST', '/api/vitals', (b) => {
      const v = validateReading(b.kind, b.value);
      if (!v.ok) throw err(422, v.error, { value: v.error });
      store.insert('vitals', { kind: b.kind, value: v.value, source: 'user', measured_at: now(), note: b.note || null });
      return { vitals: latest() };
    }],
    ['DELETE', '/api/vitals/override/:kind', (b, p) => {
      const rows = store.all('vitals').filter((v) => v.kind === p.kind);
      const lastWatch = rows.filter((v) => v.source === 'watch').sort((a, b2) => b2.measured_at - a.measured_at)[0];
      for (const v of rows) if (v.source === 'user' && (!lastWatch || v.measured_at >= lastWatch.measured_at)) store.remove('vitals', v.id);
      return { vitals: latest() };
    }],

    // ----- body check-in + triage (DG1) -----
    ['POST', '/api/checkins', (b) => {
      const input = { symptoms: b.symptoms || {}, pads: Number(b.pads || 0), pain: Number(b.pain || 0), dizziness: Number(b.dizziness || 0) };
      if (input.pads < 0 || input.pads > 10 || input.pain < 0 || input.pain > 10 || input.dizziness < 0 || input.dizziness > 10) throw err(422, 'Values must be between 0 and 10.');
      const v = latest(); const r = triage(input, v, profile(), now());
      const snap = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { value: x.value, source: x.source, measured_at: x.measured_at, stale: x.stale }]));
      return store.insert('checkins', { created_at: now(), kind: 'check', ...input, vitals: snap, level: r.level, result: r, recheck_at: r.recheck_at, answer: null });
    }],
    ['GET', '/api/checkins/:id', (b, p) => { const c = store.get('checkins', Number(p.id)); if (!c) throw err(404, 'Check-in not found.'); return c; }],
    ['POST', '/api/checkins/:id/recheck', (b, p) => {
      const c = store.get('checkins', Number(p.id)); if (!c) throw err(404, 'Check-in not found.');
      if (!['better', 'same', 'worse'].includes(b.answer)) throw err(422, 'Choose better, the same, or worse.');
      store.update('checkins', c.id, { answer: b.answer });
      let next;
      if (b.answer === 'worse') {
        const r = { level: 'get_care', headline: 'Call the nurse line now', reasons: ['You said you feel worse than 2 hours ago'], red: ['You said you feel worse than 2 hours ago'], amber: [], notes: [], steps: ['Hold the red button to call the nurse line', 'If you faint or soak 4+ pads in 2 hours, call emergency services'] };
        next = store.insert('checkins', { created_at: now(), kind: 'recheck', symptoms: c.symptoms, pads: c.pads, pain: c.pain, dizziness: c.dizziness, vitals: c.vitals, level: 'get_care', result: r, recheck_at: null, answer: null });
      } else if (b.answer === 'same') {
        const t = now() + 2 * HOUR;
        next = store.insert('checkins', { created_at: now(), kind: 'recheck', symptoms: c.symptoms, pads: c.pads, pain: c.pain, dizziness: c.dizziness, vitals: c.vitals, level: 'watch', result: { ...c.result, headline: 'Rest, then check again in 2 hours', recheck_at: t }, recheck_at: t, answer: null });
      } else {
        next = store.insert('checkins', { created_at: now(), kind: 'recheck', symptoms: c.symptoms, pads: c.pads, pain: c.pain, dizziness: c.dizziness, vitals: c.vitals, level: 'self_care', result: { level: 'self_care', headline: 'Glad it’s easing', reasons: [], red: [], amber: [], notes: [], steps: ['Keep resting and drinking water', 'Check in again if anything changes'] }, recheck_at: null, answer: null });
      }
      return next;
    }],
    ['GET', '/api/care', (b, p, q) => {
      const c = q.checkin ? store.get('checkins', Number(q.checkin)) : store.all('checkins').sort((a, b2) => b2.created_at - a.created_at)[0];
      return { summary: careSummary(c, latest(), profile(), now()), contacts: CONTACTS, clinics: CLINICS };
    }],
    ['POST', '/api/messages', (b) => {
      if (!b.text || !String(b.text).trim()) throw err(422, 'Write a message first.');
      const reply = b.to === 'nurse'
        ? 'Thank you for the details. This is not ER level yet if you are not dizzy or fainting. Lie down, keep drinking water, and check in again by morning. If you soak 2 more pads in the next hour, call us right away.'
        : 'Thank you for reaching out. A counsellor will reply within a day. You can write here any time.';
      return store.insert('messages', { created_at: now(), to: b.to || 'nurse', text: String(b.text).slice(0, 2000), reply });
    }],

    // ----- medicine (DG2, C6) -----
    ['GET', '/api/medicines', () => {
      const t = now(); const start = new Date(t); start.setHours(0, 0, 0, 0); const end = start.getTime() + DAY;
      const today = dosesWithNames().filter((d) => d.due_at >= start.getTime() && d.due_at < end).sort((a, b) => a.due_at - b.due_at)
        .map((d) => ({ ...d, slot: slotOf(new Date(d.due_at).getHours() + ':00'), time: fmtTime(`${new Date(d.due_at).getHours()}:${new Date(d.due_at).getMinutes()}`), due_now: !d.taken_at && d.due_at <= t + 30 * MIN && d.due_at >= t - 3 * HOUR }));
      const v = latest();
      let tip = null;
      if (v.temp && Number(v.temp.value) >= 99.5) tip = `Your temperature is ${v.temp.value}°F, a little above your usual. Rest, drink water, and eat iron-rich food like lentils or spinach. If it reaches 100.4°F, do a body check-in.`;
      return { medicines: store.all('medicines').filter((m) => m.active), today, taken: today.filter((d) => d.taken_at).length, total: today.length, tip };
    }],
    ['GET', '/api/medicines/scan', () => ({ items: simulatedScan(), simulated: true })],
    ['POST', '/api/medicines', (b) => {
      const items = Array.isArray(b.items) ? b.items : [b];
      const added = [];
      for (const m of items) {
        const v = validateMedicine(m);
        if (!v.ok) throw err(422, 'Check the highlighted fields.', v.errors);
        added.push(store.insert('medicines', { name: String(m.name).trim(), dose: String(m.dose).trim(), purpose: m.purpose || '', times: m.times, start_at: now() - 12 * HOUR, days: Number(m.days) || null, active: 1 }));
      }
      return { added };
    }],
    ['DELETE', '/api/medicines/:id', (b, p) => { store.update('medicines', Number(p.id), { active: 0 }); return { ok: true }; }],
    ['POST', '/api/doses/:id/take', (b, p) => { const d = store.get('doses', Number(p.id)); if (!d) throw err(404, 'Dose not found.'); store.update('doses', d.id, { taken_at: now() }); return { ok: true }; }],
    ['POST', '/api/doses/:id/undo', (b, p) => { store.update('doses', Number(p.id), { taken_at: null }); return { ok: true }; }],

    // ----- mood + coping (DG3, C7, C8) -----
    ['GET', '/api/moods', () => {
      const moods = store.all('moods').sort((a, b) => b.created_at - a.created_at);
      const t = now(); const today = moods.find((m) => new Date(m.created_at).toDateString() === new Date(t).toDateString());
      const week = weekSummary({ checkins: [], vitals: [], moods, doses: [], profile: profile() }, t, { mood: true });
      return { latest: moods[0] || null, today: today || null, plant: plantFor(today ? today.mood : null, today ? today.energy : null), pattern: moodPattern(moods, t), week: week.mood, days: week.days, garden: week.mood.values.map((m) => (m == null ? 0 : plantFor(m, 5).stage)) };
    }],
    ['POST', '/api/moods', (b) => {
      const n = (x) => Math.max(0, Math.min(10, Math.round(Number(x))));
      if ([b.mood, b.settled, b.energy].some((x) => x == null || Number.isNaN(Number(x)))) throw err(422, 'Move all three sliders.');
      const m = store.insert('moods', { created_at: now(), mood: n(b.mood), settled: n(b.settled), energy: n(b.energy), activity: null, after: null });
      return { mood: m, plant: plantFor(m.mood, m.energy), suggestions: suggestions(m.energy), pattern: moodPattern(store.all('moods'), now()) };
    }],
    ['PATCH', '/api/moods/:id', (b, p) => {
      const patch = {};
      if (b.activity) patch.activity = String(b.activity);
      if (b.after) { if (!['better', 'same', 'worse'].includes(b.after)) throw err(422, 'Choose better, the same, or worse.'); patch.after = b.after; }
      store.update('moods', Number(p.id), patch);
      return { mood: store.get('moods', Number(p.id)), contacts: CONTACTS };
    }],
    ['GET', '/api/journal', () => ({ entries: store.all('journal').sort((a, b) => b.created_at - a.created_at) })],
    ['POST', '/api/journal', (b) => {
      if (!b.text || !String(b.text).trim()) throw err(422, 'Write something first, even one word.');
      return store.insert('journal', { created_at: now(), text: String(b.text).slice(0, 5000) });
    }],

    // ----- weekly summary + sharing (DG4, DG5, C9) -----
    ['GET', '/api/summary', () => {
      const all = { checkins: store.all('checkins').filter((c) => c.kind === 'check'), vitals: vitalsRows(), moods: store.all('moods'), doses: dosesWithNames(), profile: profile() };
      return { summary: weekSummary(all, now()), sharing: activeShares().map((s) => ({ id: s.id, kind: s.kind, token: s.token, scope: s.scope, expires_at: s.expires_at })) };
    }],
    ['POST', '/api/shares', (b) => {
      const kind = b.kind === 'link' ? 'link' : 'clinic';
      const scope = { bleeding: true, vitals: true, medicine: true, mood: !!(b.scope && b.scope.mood) };
      const t = now();
      return store.insert('shares', { token: token(), kind, created_at: t, expires_at: t + (kind === 'link' ? HOUR : 7 * DAY), scope, revoked_at: null });
    }],
    ['DELETE', '/api/shares/:id', (b, p) => { store.update('shares', Number(p.id), { revoked_at: now() }); return { ok: true }; }],
    ['DELETE', '/api/shares', () => { for (const s of activeShares()) store.update('shares', s.id, { revoked_at: now() }); return { ok: true }; }],
    ['GET', '/api/clinic/:token', (b, p) => {
      const s = store.all('shares').find((x) => x.token === p.token);
      if (!s || s.revoked_at || s.expires_at <= now()) throw err(410, 'This link has ended or was stopped by the patient.');
      const all = { checkins: store.all('checkins').filter((c) => c.kind === 'check'), vitals: vitalsRows(), moods: store.all('moods'), doses: dosesWithNames(), profile: profile() };
      return { summary: weekSummary(all, now(), s.scope), scope: s.scope, expires_at: s.expires_at, kind: s.kind };
    }],

    // ----- journey (proposal concept: one shared record) -----
    ['GET', '/api/journey', () => {
      const items = [];
      for (const c of store.all('checkins')) items.push({ at: c.created_at, type: 'body', title: c.kind === 'recheck' ? 'Re-check' : 'Body check', detail: c.result.headline, level: c.level });
      for (const m of store.all('moods')) items.push({ at: m.created_at, type: 'mind', title: 'Feelings', detail: `${moodWord(m.mood)}${m.activity ? ' · tried ' + m.activity : ''}${m.after ? ' · felt ' + m.after + ' after' : ''}` });
      for (const d of dosesWithNames().filter((x) => x.taken_at)) items.push({ at: d.taken_at, type: 'medicine', title: 'Medicine', detail: `${d.name} taken` });
      for (const s of store.all('shares')) items.push({ at: s.created_at, type: 'privacy', title: s.kind === 'clinic' ? 'Shared with clinic' : 'View-only link made', detail: s.revoked_at ? 'Stopped' : `Ends ${new Date(s.expires_at).toLocaleDateString()}` });
      for (const m of store.all('messages')) items.push({ at: m.created_at, type: 'care', title: m.to === 'nurse' ? 'Message to nurse line' : 'Message to counsellor', detail: m.text.slice(0, 80) });
      return { items: items.sort((a, b) => b.at - a.at).slice(0, 80) };
    }],

    // ----- data control (DG5) -----
    ['DELETE', '/api/data', () => {
      for (const t of TABLES) store.clear(t);
      store.update('profile', 1, { ...defaultProfile(now()), pin: null });
      return { ok: true };
    }],
    ['POST', '/api/demo/reset', () => {
      for (const t of TABLES) store.clear(t);
      store.clear('profile');
      seed(store, now());
      return { ok: true };
    }]
  ].map(([method, pattern, fn]) => {
    const keys = []; const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
    return { method, re, keys, fn };
  });

  // handle(method, url, body) -> { status, body }
  return function handle(method, url, body) {
    const [path, qs] = url.split('?');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = path.match(r.re); if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      try { return { status: 200, body: r.fn(body || {}, params, q) }; } catch (e) { return { status: e.status || 500, body: { error: e.message, fields: e.fields || null } }; }
    }
    return { status: 404, body: { error: 'Not found' } };
  };
}
