// Bloom Again — shared domain logic.
// Used by the Node server and by the browser's offline store, so both give the same answers.
// None of this is medical advice: thresholds are prototype values for a course project.

export const MIN = 60 * 1000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

// Plausible ranges for readings (validation for edits, UR1 / FR1).
export const RANGES = {
  hr: { label: 'Heart rate', unit: 'bpm', min: 30, max: 220 },
  sys: { label: 'Blood pressure (top)', unit: 'mmHg', min: 70, max: 220 },
  dia: { label: 'Blood pressure (bottom)', unit: 'mmHg', min: 40, max: 140 },
  temp: { label: 'Temperature', unit: '°F', min: 93, max: 108 }
};

export const STALE_AFTER = HOUR; // C3: a reading older than this is shown as old

export const CLINICS = [
  { id: 'lakeside', name: 'Lakeside Hospital ER', kind: 'Emergency room', hours: 'Open 24 h', distance: '2.3 km', walk: '28 min walk', phone: '(312) 555-0142' },
  { id: 'westside', name: 'Westside Clinic', kind: 'Urgent care', hours: 'Open until 12 AM', distance: '1.7 km', walk: '21 min walk', phone: '(312) 555-0178' },
  { id: 'northshore', name: 'Northshore Women’s Health', kind: 'Clinic', hours: 'Opens 8 AM', distance: '4.1 km', walk: '50 min walk', phone: '(312) 555-0199' }
];

export const CONTACTS = {
  nurse: { name: 'Nurse line', note: '24 h, confidential', phone: '(312) 555-0110' },
  emergency: { name: 'Emergency services', note: 'For bleeding through 4+ pads in 2 hours, fainting, or severe pain', phone: '911' },
  counsellors: [
    { id: 'c1', name: 'A counsellor who understands pregnancy loss', note: 'Video or chat · replies within a day', },
    { id: 'c2', name: 'Peer support line', note: 'People who have been through a loss · evenings', }
  ]
};

// ---------- Readings ----------
export function parseBP(s) {
  const m = String(s || '').trim().match(/^(\d{2,3})\s*\/\s*(\d{2,3})$/);
  return m ? { sys: Number(m[1]), dia: Number(m[2]) } : null;
}

// Returns { ok, value, error } for a user-entered reading.
export function validateReading(kind, raw) {
  const s = String(raw ?? '').trim();
  if (!s) return { ok: false, error: 'Enter a value, or tap "Use watch reading".' };
  if (kind === 'bp') {
    const bp = parseBP(s);
    if (!bp) return { ok: false, error: 'Write it as two numbers, like 112/72.' };
    if (bp.sys < RANGES.sys.min || bp.sys > RANGES.sys.max) return { ok: false, error: `The top number should be between ${RANGES.sys.min} and ${RANGES.sys.max}.` };
    if (bp.dia < RANGES.dia.min || bp.dia > RANGES.dia.max) return { ok: false, error: `The bottom number should be between ${RANGES.dia.min} and ${RANGES.dia.max}.` };
    if (bp.dia >= bp.sys) return { ok: false, error: 'The top number must be higher than the bottom number.' };
    return { ok: true, value: `${bp.sys}/${bp.dia}` };
  }
  const r = RANGES[kind];
  if (!r) return { ok: false, error: 'Unknown reading.' };
  if (!/^\d{1,3}(\.\d)?$/.test(s)) return { ok: false, error: kind === 'temp' ? 'Use a number like 98.6.' : 'Use whole numbers only.' };
  const v = Number(s);
  if (kind === 'hr' && !Number.isInteger(v)) return { ok: false, error: 'Use whole numbers only.' };
  if (v < r.min || v > r.max) return { ok: false, error: `${r.label} should be between ${r.min} and ${r.max} ${r.unit}.` };
  return { ok: true, value: String(v) };
}

// Latest reading per kind; a user entry overrides the watch reading it replaced.
export function latestVitals(rows, now = Date.now()) {
  const out = {};
  for (const kind of ['hr', 'bp', 'temp', 'sleep']) {
    const list = rows.filter((r) => r.kind === kind).sort((a, b) => b.measured_at - a.measured_at || b.id - a.id);
    const top = list[0];
    if (!top) continue;
    const watch = list.find((r) => r.source === 'watch');
    out[kind] = {
      kind, value: top.value, source: top.source, measured_at: top.measured_at,
      age_min: Math.round((now - top.measured_at) / MIN),
      stale: kind !== 'sleep' && now - top.measured_at > STALE_AFTER,
      watch_value: top.source === 'user' && watch ? watch.value : null
    };
  }
  return out;
}

export function ago(ms, now = Date.now()) {
  const m = Math.round((now - ms) / MIN);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d > 1 ? 's' : ''} ago`;
}

export function clock(ms) {
  const d = new Date(ms);
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
}

// ---------- DG1: triage ----------
// Three levels (midterm FR2): self_care, watch (wait and re-check), get_care.
// UR1: a red flag is never shown as safe, and uncertainty (old readings) is stated.
export function triage(input, vitals, profile, now = Date.now()) {
  const sym = input.symptoms || {};
  const pads = sym.bleeding ? Number(input.pads || 0) : 0;
  const pain = sym.cramps ? Number(input.pain || 0) : 0;
  const dizz = sym.dizziness ? Number(input.dizziness || 0) : 0;
  const hr = vitals.hr ? Number(vitals.hr.value) : null;
  const bp = vitals.bp ? parseBP(vitals.bp.value) : null;
  const temp = vitals.temp ? Number(vitals.temp.value) : null;
  const usualHr = profile.usual_hr || 72;

  const red = []; const amber = []; const notes = [];
  if (pads >= 4) red.push(`${pads} pads soaked in 1 hour`);
  else if (pads >= 2) {
    const fast = hr != null && hr >= 100; const low = bp && bp.sys < 100;
    if (fast || low || dizz >= 5) red.push(`${pads} pads soaked in 1 hour, together with ${[fast && 'a fast heart rate', low && 'low blood pressure', dizz >= 5 && 'dizziness'].filter(Boolean).join(' and ')}`);
    else amber.push(`${pads} pads soaked in 1 hour`);
  } else if (pads === 1) amber.push('1 pad soaked in 1 hour');

  if (temp != null && temp >= 100.4) red.push(`Temperature ${temp}°F (100.4°F or higher can mean infection)`);
  else if (temp != null && temp >= 99.5) amber.push(`Temperature ${temp}°F, a little above your usual ${profile.usual_temp || 98.4}°F`);
  if (dizz >= 7) red.push(`Dizziness ${dizz} out of 10`);
  else if (dizz >= 3) amber.push(`Dizziness ${dizz} out of 10`);
  if (pain >= 9) red.push(`Cramp pain ${pain} out of 10`);
  else if (pain >= 6) amber.push(`Cramp pain ${pain} out of 10`);
  if (hr != null && hr >= usualHr + 20 && !red.some((r) => r.includes('heart'))) amber.push(`Heart rate ${hr}, your usual is ${usualHr}`);
  if (bp && bp.sys < 100 && !red.some((r) => r.includes('pressure'))) amber.push(`Blood pressure ${bp.sys}/${bp.dia}, lower than your usual ${profile.usual_bp || '115/75'}`);

  for (const k of ['hr', 'bp', 'temp']) if (vitals[k] && vitals[k].stale) notes.push(`Your ${k === 'bp' ? 'blood pressure' : k === 'hr' ? 'heart rate' : 'temperature'} reading is from ${ago(vitals[k].measured_at, now)}. Measure again for a better answer.`);
  if (!vitals.hr && !vitals.bp) notes.push('No watch readings were included, so this answer is based only on what you entered.');

  let level = 'self_care';
  if (red.length) level = 'get_care'; else if (amber.length) level = 'watch';
  const headline = {
    get_care: 'Call the nurse line now',
    watch: 'Rest, then check again in 2 hours',
    self_care: 'This looks like a usual part of recovery'
  }[level];
  const steps = {
    get_care: ['Hold the red button to call the nurse line', 'If you faint or soak 4+ pads in 2 hours, call emergency services', 'Do not drive yourself'],
    watch: ['Lie down and drink some water', 'Take your prescribed pain medicine if it is due', 'We will ask how you are in 2 hours, sooner if your watch readings change'],
    self_care: ['Rest and keep drinking water', 'Use a heating pad for cramps', 'Check in again any time something changes']
  }[level];
  return { level, headline, reasons: [...red, ...amber], red, amber, notes, steps, recheck_at: level === 'watch' ? now + 2 * HOUR : null };
}

// Pre-filled read-out for the nurse call / message (FR3; recognition over recall).
export function careSummary(checkin, vitals, profile, now = Date.now()) {
  const day = profile.procedure_at ? Math.max(1, Math.round((now - profile.procedure_at) / DAY)) : null;
  const lines = [];
  if (day) lines.push(`Day ${day} after my procedure.`);
  if (checkin) {
    const s = checkin.symptoms || {};
    if (s.bleeding) lines.push(`${checkin.pads} pad${checkin.pads === 1 ? '' : 's'} soaked in 1 hour.`);
    if (s.cramps) lines.push(`Cramp pain ${checkin.pain} out of 10.`);
    if (s.dizziness) lines.push(`Dizziness ${checkin.dizziness} out of 10.`);
  }
  if (vitals.hr) lines.push(`Heart rate ${vitals.hr.value}.`);
  if (vitals.bp) { const b = parseBP(vitals.bp.value); if (b) lines.push(`Blood pressure ${b.sys} over ${b.dia}.`); }
  if (vitals.temp) lines.push(`Temperature ${vitals.temp.value}°F.`);
  return lines;
}

// ---------- DG2: medicine ----------
export function slotOf(time) {
  const h = Number(String(time).split(':')[0]);
  return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Night';
}
export function fmtTime(t) {
  const [h, m] = String(t).split(':').map(Number);
  const ap = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${ap}`;
}
export function validateMedicine(m) {
  const errors = {};
  if (!m.name || String(m.name).trim().length < 2) errors.name = 'Enter the medicine name as it appears on the card.';
  if (!m.dose || !String(m.dose).trim()) errors.dose = 'Enter how much to take, like "1 tablet".';
  const times = Array.isArray(m.times) ? m.times : [];
  if (!times.length) errors.times = 'Choose at least one time.';
  if (times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) errors.times = 'Times must look like 08:00.';
  return { ok: !Object.keys(errors).length, errors };
}
// Simulated reading of a prescription card. A real build would use on-device OCR.
export function simulatedScan() {
  return [
    { name: 'Acetaminophen 500 mg', dose: '1 tablet if pain is not eased', times: ['14:00', '20:00'], days: 5, purpose: 'Extra pain relief between ibuprofen doses' },
    { name: 'Vitamin D', dose: '1 tablet with breakfast', times: ['08:00'], days: 30, purpose: 'Supports recovery while you rest indoors' }
  ];
}

// ---------- DG3: mood ----------
export function moodWord(m) { return m <= 2 ? 'Very low' : m <= 4 ? 'Low' : m <= 6 ? 'Okay' : m <= 8 ? 'Good' : 'Very good'; }

// Suggestions adapt to energy (FR5 / DG3). Low energy shows low-effort options first.
export const ACTIVITIES = {
  breathe: { id: 'breathe', title: 'Slow breathing', note: '2 minutes, sitting or lying down', effort: 1 },
  music: { id: 'music', title: 'Calming music', note: 'Pick a sound and rest', effort: 1 },
  journal: { id: 'journal', title: 'Write a few lines', note: 'Only you can see this', effort: 2 },
  walk: { id: 'walk', title: 'A short walk outside', note: '10 minutes, at an easy pace', effort: 3 }
};
export function suggestions(energy) {
  const all = Object.values(ACTIVITIES);
  if (energy <= 3) return { first: all.filter((a) => a.effort === 1), more: all.filter((a) => a.effort > 1) };
  if (energy <= 6) return { first: [ACTIVITIES.breathe, ACTIVITIES.journal, ACTIVITIES.walk], more: [ACTIVITIES.music] };
  return { first: [ACTIVITIES.walk, ACTIVITIES.journal, ACTIVITIES.music], more: [ACTIVITIES.breathe] };
}

// Proposal scenario 2: a low mood that keeps returning surfaces Specialist Connect,
// as a quiet card next time she opens the app (not a push notification).
export function moodPattern(moods, now = Date.now()) {
  const recent = moods.filter((m) => now - m.created_at <= 14 * DAY);
  const low = recent.filter((m) => m.mood <= 3);
  return { low_count: low.length, suggest_support: low.length >= 3 };
}

// Plant grows with each day she checks in; today's plant reflects today's mood.
export function plantFor(mood, energy) {
  if (mood == null) return { stage: 0, label: 'Waiting for today', note: 'Log how you feel and today’s plant appears.' };
  if (mood <= 3) return { stage: 1, label: 'Resting today', note: 'Plants grow on quiet days too. It is taking it slow.' };
  if (mood <= 6) return { stage: 2, label: 'Growing slowly', note: 'A small new leaf today.' };
  return { stage: 3, label: 'Blooming a little', note: energy >= 6 ? 'A flower opened today.' : 'A bud is forming.' };
}

// ---------- DG4: weekly summary ----------
function dayKey(ms) { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function weekSummary({ checkins, vitals, moods, doses, profile }, now = Date.now(), scope = { bleeding: true, vitals: true, mood: true, medicine: true }) {
  const days = [];
  for (let i = 6; i >= 0; i--) { const t = now - i * DAY; days.push({ key: dayKey(t), dow: DOW[new Date(t).getDay()], t }); }
  const byDay = (rows, f) => days.map((d) => rows.filter((r) => dayKey(r[f]) === d.key));
  const out = { from: days[0].t, to: now, days: days.map((d) => d.dow) };
  if (scope.bleeding) {
    const pads = byDay(checkins, 'created_at').map((list) => list.length ? Math.max(...list.map((c) => (c.symptoms && c.symptoms.bleeding ? c.pads : 0))) : null);
    const known = pads.filter((p) => p != null);
    const trend = known.length >= 2 ? (known[known.length - 1] < known[0] ? 'Easing' : known[known.length - 1] > known[0] ? 'Rising' : 'Steady') : 'Not enough data';
    out.bleeding = { pads, trend, unit: 'most pads in an hour' };
  }
  if (scope.vitals) {
    const avg = (kind, map) => byDay(vitals.filter((v) => v.kind === kind), 'measured_at').map((list) => {
      const vals = list.map(map).filter((x) => x != null && !Number.isNaN(x));
      return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
    });
    const hr = avg('hr', (v) => Number(v.value));
    const sys = avg('bp', (v) => (parseBP(v.value) || {}).sys);
    const dia = avg('bp', (v) => (parseBP(v.value) || {}).dia);
    const temp = avg('temp', (v) => Number(v.value));
    const range = (a) => { const k = a.filter((x) => x != null); return k.length ? [Math.min(...k), Math.max(...k)] : null; };
    const settle = (a, usual) => { const k = a.filter((x) => x != null); if (k.length < 2) return 'Not enough data'; return Math.abs(k[k.length - 1] - usual) < Math.abs(k[0] - usual) ? 'Settling' : Math.abs(k[k.length - 1] - usual) <= 2 ? 'Normal' : 'Watch'; };
    out.vitals = {
      hr: { values: hr, range: range(hr), usual: profile.usual_hr || 72, trend: settle(hr, profile.usual_hr || 72) },
      bp: { sys, dia, range: range(sys) && range(dia) ? `${Math.round(range(sys)[0])}/${Math.round(range(dia)[0])} – ${Math.round(range(sys)[1])}/${Math.round(range(dia)[1])}` : null, usual: profile.usual_bp || '115/75', trend: settle(sys, 115) },
      temp: { values: temp, range: range(temp), usual: profile.usual_temp || 98.4, trend: settle(temp, profile.usual_temp || 98.4) }
    };
  }
  if (scope.mood) {
    const m = byDay(moods, 'created_at').map((list) => list.length ? Math.round(list.reduce((a, b) => a + b.mood, 0) / list.length) : null);
    const latest = moods.slice().sort((a, b) => b.created_at - a.created_at)[0];
    out.mood = { values: m, latest: latest ? moodWord(latest.mood) : null };
  }
  if (scope.medicine) {
    const inWeek = doses.filter((d) => d.due_at >= days[0].t - DAY && d.due_at <= now);
    const taken = inWeek.filter((d) => d.taken_at).length;
    const missed = inWeek.filter((d) => !d.taken_at);
    out.medicine = { taken, total: inWeek.length, missed: missed.map((d) => ({ name: d.name, due_at: d.due_at })) };
  }
  // One small, specific step for next week (not a judgement).
  if (out.medicine && out.medicine.missed.length) {
    const night = out.medicine.missed.filter((d) => new Date(d.due_at).getHours() >= 17).length;
    out.step = night ? 'Set your night medicine reminder to vibrate on your watch.' : `Keep ${out.medicine.missed[0].name} next to where you eat breakfast.`;
  } else out.step = 'Keep checking in once a day, even on good days.';
  return out;
}
