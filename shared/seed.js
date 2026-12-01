// Example data so the prototype opens in a realistic state (clearly example data, not a real person).
import { HOUR, DAY, MIN, triage, latestVitals } from './logic.js';

export function defaultProfile(now) {
  return {
    procedure_at: now - 6 * DAY, usual_hr: 72, usual_bp: '115/75', usual_temp: 98.4,
    pin: null, disguise: 0, private_notif: 1, watch_hr: 1, watch_bp: 1, watch_temp: 1, watch_sleep: 1, haptics: 1, onboarded: 0
  };
}

export function seed(store, now) {
  store.insert('profile', { id: 1, ...defaultProfile(now) });
  const day0 = new Date(now); day0.setHours(0, 0, 0, 0);
  const at = (d, h, m = 0) => { const t = new Date(day0.getTime() + d * DAY); t.setHours(h, m, 0, 0); return t.getTime(); };

  // Watch history: one evening reading per day, settling towards her usual values.
  const hist = [[-6, 96, '100/66', 99.4], [-5, 92, '104/68', 99.2], [-4, 88, '106/70', 99.0], [-3, 84, '108/70', 98.9], [-2, 82, '110/72', 98.8], [-1, 80, '111/72', 98.7]];
  for (const [d, hr, bp, temp] of hist) {
    store.insert('vitals', { kind: 'hr', value: String(hr), source: 'watch', measured_at: at(d, 21), note: null });
    store.insert('vitals', { kind: 'bp', value: bp, source: 'watch', measured_at: at(d, 21), note: null });
    store.insert('vitals', { kind: 'temp', value: String(temp), source: 'watch', measured_at: at(d, 21), note: null });
    store.insert('vitals', { kind: 'sleep', value: '6', source: 'watch', measured_at: at(d + 1, 7), note: null });
  }
  // Tonight's reading, measured 2 minutes ago (scenario: 11:40 pm, bleeding picks up).
  for (const [kind, value] of [['hr', '104'], ['bp', '98/62'], ['temp', '99.7']]) store.insert('vitals', { kind, value, source: 'watch', measured_at: now - 2 * MIN, note: null });
  store.insert('vitals', { kind: 'sleep', value: '8', source: 'watch', measured_at: at(0, 7), note: null });

  // Past body check-ins: bleeding easing over the week.
  const profile = store.get('profile', 1);
  const past = [[-6, 3, 6], [-5, 3, 5], [-4, 2, 4], [-3, 2, 4], [-2, 1, 3], [-1, 1, 2]];
  for (const [d, pads, pain] of past) {
    const t = at(d, 20);
    const rows = store.all('vitals').filter((v) => v.measured_at <= at(d, 21) + HOUR);
    const v = latestVitals(rows, at(d, 21));
    for (const k of Object.keys(v)) v[k].stale = false;
    const input = { symptoms: { bleeding: true, cramps: true }, pads, pain, dizziness: 0 };
    const r = triage(input, v, profile, t);
    store.insert('checkins', { created_at: t, kind: 'check', ...input, vitals: {}, level: r.level, result: r, recheck_at: null, answer: 'better' });
  }

  // Medicines from the clinic.
  const meds = [
    { name: 'Iron supplement', dose: '1 tablet with breakfast', purpose: 'Replaces iron lost through bleeding', times: ['08:00'], days: 30 },
    { name: 'Doxycycline', dose: '1 capsule with water', purpose: 'Antibiotic to prevent infection', times: ['08:00', '20:00'], days: 7 },
    { name: 'Ibuprofen', dose: '1 tablet after a meal', purpose: 'Eases cramps and pain', times: ['14:00', '21:00'], days: 7 }
  ];
  const ids = meds.map((m) => store.insert('medicines', { ...m, start_at: at(-6, 0), active: 1 }).id);
  for (let d = -6; d <= 0; d++) {
    meds.forEach((m, i) => m.times.forEach((time) => {
      const [h, mi] = time.split(':').map(Number);
      const due = at(d, h, mi);
      const missed = (m.name === 'Doxycycline' && h === 20 && (d === -4 || d === -1));
      const taken = due < now - 3 * HOUR && !missed ? due + 12 * MIN : null; // the most recent doses are still waiting
      store.insert('doses', { med_id: ids[i], name: m.name, due_at: due, taken_at: taken });
    }));
  }

  // Moods: two low days already, so one more low day surfaces Specialist Connect (proposal scenario 2).
  const moods = [[-6, 2, 3, 2, 'breathe', 'same'], [-5, 4, 5, 3, 'music', 'better'], [-4, 3, 6, 3, null, null], [-3, 5, 4, 4, 'journal', 'better'], [-2, 6, 4, 5, 'walk', 'better'], [-1, 5, 5, 4, 'breathe', 'better']];
  for (const [d, mood, settled, energy, activity, after] of moods) store.insert('moods', { created_at: at(d, 19), mood, settled, energy, activity, after });
}
