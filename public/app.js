// Bloom Again — app screens. Plain ES modules, no build step.
import { api, getMode } from './api.js';
import { ago, clock, parseBP, validateReading, moodWord, plantFor, fmtTime } from '../shared/logic.js';

const root = document.getElementById('app');
const toastEl = document.getElementById('toast');
const S = { state: null, ui: {}, timers: [], unlocked: false, data: {} };

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const go = (h) => { if (location.hash === '#' + h) render(); else location.hash = h; };
const vibrate = (p) => { try { if (S.state?.profile?.haptics && navigator.vibrate) navigator.vibrate(p); } catch { /* not supported (e.g. iOS Safari) */ } };
const later = (fn, ms) => { const t = setTimeout(fn, ms); S.timers.push(t); return t; };
const every = (fn, ms) => { const t = setInterval(fn, ms); S.timers.push(t); return t; };
const dateShort = (ms) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

const I = {
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
  chev: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  lock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  drop: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.7s-6 6.6-6 11.3a6 6 0 0 0 12 0c0-4.7-6-11.3-6-11.3z"/></svg>',
  heart: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  pill: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 20.5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 7z"/><path d="M8.5 8.5l7 7"/></svg>',
  bell: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  watch: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 6l1-4h4l1 4M9 18l1 4h4l1-4"/></svg>',
  pen: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>',
  phone: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  chart: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
  plus: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  cam: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>'
};

function top(title, crumb, opts = {}) {
  // C5: labelled "‹ Home" back button, 44 px, always top-left, plus "Home › …" location line.
  const to = opts.back || 'home';
  const label = opts.backLabel || 'Home';
  return `<div class="top"><button class="back" data-act="nav" data-to="${to}" aria-label="Back to ${esc(label)}">${I.back}${esc(label)}</button>${opts.right || ''}</div>
  <div class="title-block"><span class="crumb">${esc(crumb)}</span><h1>${esc(title)}</h1></div>`;
}

function toast(msg, action) {
  clearTimeout(S.toastT);
  toastEl.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button" id="toast-act">${esc(action.label)}</button>` : ''}`;
  toastEl.hidden = false;
  if (action) document.getElementById('toast-act').onclick = () => { toastEl.hidden = true; action.fn(); };
  S.toastT = setTimeout(() => { toastEl.hidden = true; }, action ? 6000 : 3200);
}

function sheet(html, onMount) {
  closeSheet();
  const d = document.createElement('div');
  d.className = 'scrim'; d.id = 'scrim';
  d.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  d.addEventListener('click', (e) => { if (e.target === d) closeSheet(); });
  document.body.appendChild(d);
  if (onMount) onMount(d.firstElementChild);
  const f = d.querySelector('[autofocus]') || d.querySelector('button, input'); if (f) f.focus();
}
function closeSheet() { const d = document.getElementById('scrim'); if (d) d.remove(); }

async function refresh() { S.state = await api('GET', 'state'); return S.state; }

// ---------- watch readings (C3 timestamps + stale state, C4 tap to edit) ----------
const KIND = { hr: { k: 'Heart rate', u: 'bpm' }, bp: { k: 'Blood pressure', u: 'mmHg' }, temp: { k: 'Temperature', u: '°F' } };
function readingTile(kind, v, usual) {
  const short = { hr: 'Heart rate', bp: 'BP', temp: 'Temp' }[kind];
  if (!v) return `<button class="reading stale" data-act="edit-reading" data-kind="${kind}" aria-label="${KIND[kind].k}: off"><span class="k">${short}</span><span class="v">—</span><span class="t">Off in Privacy</span></button>`;
  const user = v.source === 'user';
  // C3: every reading says how fresh it is; old ones are dashed and say so.
  const l1 = user ? 'Edited by you' : v.stale ? 'Old reading' : 'Measured';
  const l2 = user ? `at ${clock(v.measured_at)}` : ago(v.measured_at);
  return `<button class="reading ${user ? 'user' : ''} ${v.stale ? 'stale' : ''}" data-act="edit-reading" data-kind="${kind}" aria-label="${KIND[kind].k} ${esc(v.value)}. ${l1} ${esc(l2)}. Tap to edit.">
    <span class="pen">${I.pen}</span><span class="k">${short}</span><span class="v">${esc(v.value)}${kind === 'temp' ? '°' : ''}</span>
    <span class="u">usual ${esc(usual)}</span><span class="t">${l1}<br>${esc(l2)}</span></button>`;
}
function watchCard(title = 'From your watch') {
  const v = S.state.vitals; const p = S.state.profile;
  const stale = ['hr', 'bp', 'temp'].some((k) => v[k] && v[k].stale);
  return `<section class="card" aria-label="Watch readings">
    <div class="row between"><div class="row" style="gap:8px">${I.watch}<h3>${title}</h3></div>
    <button class="linkbtn" style="padding:0" data-act="sync">Measure again</button></div>
    <div class="vitals">${readingTile('hr', v.hr, p.usual_hr)}${readingTile('bp', v.bp, p.usual_bp)}${readingTile('temp', v.temp, p.usual_temp)}</div>
    <p class="small muted">${stale ? 'Some readings are old. Tap "Measure again" on your watch.' : 'Tap a reading to correct it.'}${v.sleep ? ` · Sleep ${esc(v.sleep.value)} h last night` : ''}</p>
  </section>`;
}
function openEditReading(kind) {
  const v = S.state.vitals[kind];
  const render1 = (k) => {
    const cur = S.state.vitals[k];
    const hint = { hr: 'e.g. 80', bp: 'e.g. 112/72', temp: 'e.g. 98.6' }[k];
    const mode = k === 'bp' ? 'text' : k === 'temp' ? 'decimal' : 'numeric';
    sheet(`<h2>Correct your ${KIND[k].k.toLowerCase()}</h2>
      ${cur ? `<p class="muted">${cur.source === 'user' ? `You entered ${esc(cur.value)} at ${clock(cur.measured_at)}.${cur.watch_value ? ` Your watch said ${esc(cur.watch_value)}.` : ''}` : `Your watch measured ${esc(cur.value)} at ${clock(cur.measured_at)} (${ago(cur.measured_at)}).`}</p>` : ''}
      <div class="field"><label for="rv">New value (${KIND[k].u})</label>
      <input id="rv" class="input" inputmode="${mode}" autocomplete="off" placeholder="${hint}" aria-describedby="rv-err" autofocus>
      <span id="rv-err" class="error" role="alert"></span></div>
      <p class="small muted">Your watch reading is kept, so your clinic can see both.</p>
      <div class="dialog-actions"><button class="btn ghost" data-sheet="watch">Use watch reading</button><button class="btn primary" data-sheet="save">Save</button></div>
      <button class="btn ghost" data-sheet="cancel">Cancel</button>`, (el) => {
      const input = el.querySelector('#rv'); const errEl = el.querySelector('#rv-err');
      input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); errEl.textContent = ''; });
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sheet]'); if (!b) return;
        if (b.dataset.sheet === 'cancel') return closeSheet();
        if (b.dataset.sheet === 'watch') { S.state.vitals = (await api('DELETE', `vitals/override/${k}`)).vitals; closeSheet(); toast('Using your watch reading'); return render(); }
        const check = validateReading(k, input.value);
        if (!check.ok) { input.setAttribute('aria-invalid', 'true'); errEl.textContent = check.error; vibrate(60); return; }
        try { S.state.vitals = (await api('POST', 'vitals', { kind: k, value: input.value })).vitals; closeSheet(); toast(`${KIND[k].k} saved · Entered by you, ${clock(Date.now())}`); render(); }
        catch (x) { input.setAttribute('aria-invalid', 'true'); errEl.textContent = x.message; }
      });
    });
  };
  if (kind) return render1(kind);
  sheet(`<h2>Which reading do you want to change?</h2><div class="stack">${['hr', 'bp', 'temp'].map((k) => `<button class="btn ghost" data-k="${k}">${KIND[k].k}${v && false ? '' : ''}</button>`).join('')}</div><button class="btn ghost" data-k="">Cancel</button>`, (el) => {
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; if (!b.dataset.k) return closeSheet(); render1(b.dataset.k); });
  });
}

// ---------- screens ----------
const screens = {};

screens.lock = () => `<main class="screen night center" style="justify-content:center;gap:26px">
  <h1>${S.state.profile.disguise ? 'Daily notes' : 'Bloom Again'}</h1><p style="color:#C7D2E3">Enter your 4-digit PIN</p>
  <div class="lock-dots" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i class="${(S.ui.pin || '').length > i ? 'on' : ''}"></i>`).join('')}</div>
  <p class="error" role="alert" style="color:#FFB4AB">${esc(S.ui.pinErr || '')}</p>
  <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k) => (k === '' ? '<span></span>' : `<button data-act="pin" data-k="${k}" aria-label="${k === '⌫' ? 'Delete' : k}">${k}</button>`)).join('')}</div></main>`;

screens.start = () => {
  const p = S.state.profile;
  // Private notifications (DG5) say nothing about health on the lock screen; with them off, C1 wording is used.
  const text = p.private_notif ? { title: p.disguise ? 'Daily notes' : 'Bloom', body: 'Your daily check · tap to open' } : { title: 'Bloom Again', body: 'Bleeding, pain, dizziness or fever? Check your symptoms' };
  const t = new Date();
  return `<main class="screen night center" style="gap:18px;padding-top:60px">
    <span style="font-size:17px;color:#C7D2E3">${t.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span>
    <span style="font-size:72px;font-weight:600;letter-spacing:-2px">${clock(t).replace(/ (AM|PM)/, '')}</span>
    <div class="grow"></div>
    <button class="notif" data-act="nav" data-to="home"><span class="app">${I.bell}</span><span class="stack-s"><b>${esc(text.title)}</b><span style="color:#DDE4EE">${esc(text.body)}</span></span><span class="small" style="margin-left:auto;color:#C7D2E3">now</span></button>
    <p class="small" style="color:#9AA8BC">${p.private_notif ? 'Private notifications are on: no health words on the lock screen.' : 'Private notifications are off.'}</p>
    <div class="grow"></div></main>`;
};

screens.home = () => {
  const { home, profile } = S.state;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const share = home.sharing.find((s) => s.kind === 'clinic');
  return `<main class="screen">
  <div class="row between"><div class="stack-s"><span class="muted">${greet} · Day ${home.day} of recovery</span><h1>${profile.disguise ? 'Daily notes' : 'How are you today?'}</h1></div>
  <button class="privacy-btn" data-act="nav" data-to="privacy" aria-label="Privacy settings">${I.lock}Privacy</button></div>
  ${home.recheck && home.recheck.due ? `<button class="tile" style="border:2px solid #C99A2E;background:var(--amber-tint)" data-act="nav" data-to="recheck-${home.recheck.id}"><span class="txt"><b>Time to re-check</b><span>How is the bleeding now, compared with 2 hours ago?</span></span>${I.chev}</button>` : ''}
  <button class="banner" data-act="nav" data-to="body">${I.bell}<span class="stack-s" style="flex:1"><span class="sub">Body check · any time</span><b style="font-size:17px">Bleeding, pain, dizziness or fever? Check your symptoms</b></span>${I.chev}</button>
  ${watchCard()}
  ${home.pattern.suggest_support ? `<button class="tile" style="background:var(--plum-tint);border-color:#DDD0E3" data-act="nav" data-to="support"><span class="txt"><b>Would talking to someone help?</b><span>You have had a few heavy days. A counsellor who understands pregnancy loss is here when you want.</span></span>${I.chev}</button>` : ''}
  <span class="label">What do you need?</span>
  <button class="tile" data-act="nav" data-to="body"><span class="ic body">${I.drop}</span><span class="txt"><b>Body</b><span>Check bleeding, cramps, dizziness</span></span>${I.chev}</button>
  <button class="tile" data-act="nav" data-to="mind"><span class="ic mind">${I.heart}</span><span class="txt"><b>Feelings</b><span>${home.today_mood ? `Today: ${esc(home.today_mood)} · log again` : 'Log how you feel'}</span></span>${I.chev}</button>
  <button class="tile" data-act="nav" data-to="meds"><span class="ic med">${I.pill}</span><span class="txt"><b>Medicine</b><span>${home.next_dose ? 'Next: ' + esc(home.next_dose.label) : 'All done for today'}</span></span>${I.chev}</button>
  ${share ? `<div class="card tint-teal"><div class="row between"><span><b>Shared with your clinic</b><br><span class="small muted">Ends ${dateShort(share.expires_at)}</span></span><button class="btn small ghost" data-act="stop-share" data-id="${share.id}">Stop sharing</button></div></div>` : ''}
  <div class="grow"></div>
  <button class="btn outline" data-act="nav" data-to="weekly">${I.chart}View your weekly summary</button>
  <button class="linkbtn" style="align-self:center" data-act="nav" data-to="journey">See your journey</button>
  </main>`;
};

// ----- DG1 body check-in -----
function bodyUi() { return (S.ui.body ||= { sym: {}, pads: 0, pain: 0, dizz: 0 }); }
screens.body = () => {
  const u = bodyUi();
  const chip = (k, label) => `<button class="chip" aria-pressed="${!!u.sym[k]}" data-act="sym" data-k="${k}">${label}</button>`;
  const any = u.sym.bleeding || u.sym.cramps || u.sym.dizziness;
  return `<main class="screen">${top('Check my symptoms', 'Home › Body')}
  <section class="stack"><h3>What's happening?</h3><div class="chips">${chip('bleeding', 'Bleeding')}${chip('cramps', 'Cramps')}${chip('dizziness', 'Dizziness')}</div>
  <p class="small muted">${any ? 'Questions about what you chose appear below.' : 'Choose everything you notice. You can choose more than one.'}</p></section>
  ${u.sym.bleeding ? `<section class="card"><h3 id="pads-q">How many pads have you soaked in the last hour?</h3>
    <div class="pads" role="group" aria-labelledby="pads-q">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="pad" aria-pressed="${u.pads >= n}" aria-label="${n} pad${n > 1 ? 's' : ''}" data-act="pads" data-n="${n}">${n}</button>`).join('')}</div>
    <div class="row between"><span class="count" data-out="pads" aria-live="polite">${u.pads} pad${u.pads === 1 ? '' : 's'} soaked</span>
    <span class="stepper"><button data-act="pads-step" data-d="-1" aria-label="One fewer pad">−</button><button data-act="pads-step" data-d="1" aria-label="One more pad">+</button></span></div>
    <p class="small muted">Tap the number of pads, or use − and +. Tap the same number again to clear.</p></section>` : ''}
  ${u.sym.cramps ? `<section class="card"><div class="row between"><label for="pain"><h3>How bad is the cramp pain?</h3></label><b data-out="pain">${u.pain} / 10</b></div>
    <input id="pain" type="range" min="0" max="10" step="1" value="${u.pain}" data-input="pain"><div class="scale"><span>None</span><span>Worst</span></div></section>` : ''}
  ${u.sym.dizziness ? `<section class="card"><div class="row between"><label for="dizz"><h3>How dizzy do you feel?</h3></label><b data-out="dizz">${u.dizz} / 10</b></div>
    <input id="dizz" type="range" min="0" max="10" step="1" value="${u.dizz}" data-input="dizz"><div class="scale"><span>Not at all</span><span>About to faint</span></div></section>` : ''}
  ${watchCard('Your watch adds these')}
  <div class="grow"></div>
  <button class="btn primary" data-act="check" ${any ? '' : 'disabled'}>${S.ui.checking ? 'Checking…' : 'Check'}</button>
  ${any ? '' : '<p class="small muted center">Choose at least one symptom to check.</p>'}
  </main>`;
};

const LEVELS = [['self_care', 'Self-care at home'], ['watch', 'Wait and re-check'], ['get_care', 'Get care now']];
screens.result = (id) => {
  const c = S.data.checkin; if (!c) return loading();
  const r = c.result;
  const actions = {
    get_care: `<button class="btn red" data-act="nav" data-to="care-${c.id}">See what to do</button>`,
    watch: `<button class="btn teal" data-act="nav" data-to="home">Remind me in 2 hours</button><button class="btn ghost" data-act="nav" data-to="recheck-${c.id}">I want to re-check now</button>`,
    self_care: `<button class="btn teal" data-act="nav" data-to="home">Done</button>`
  }[c.level];
  return `<main class="screen">${top('Your result', 'Home › Body › Result')}
  <div class="levels" role="list">${LEVELS.map(([k, label]) => `<div role="listitem" class="level ${k} ${c.level === k ? 'on' : ''}"><i class="dot"></i>${label}${c.level === k ? '<span class="sr"> (your result)</span>' : ''}</div>`).join('')}</div>
  <p class="headline">${esc(r.headline)}</p>
  ${r.reasons.length ? `<section class="stack-s"><h3>Why</h3><ul class="plain">${r.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>` : ''}
  ${r.notes.length ? `<div class="card tint-amber"><p class="small"><b>Good to know:</b> ${r.notes.map(esc).join(' ')}</p></div>` : ''}
  <section class="stack-s"><h3>What to do now</h3><ul class="plain">${r.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
  <p class="small muted">Bloom checks bleeding and your watch readings together. It cannot examine you: if you feel worse at any point, get care.</p>
  <div class="grow"></div>
  ${actions}
  <button class="linkbtn" data-act="nav" data-to="mind-log">Want to log how you're feeling too?</button>
  <button class="linkbtn" style="padding-top:0" data-act="nav" data-to="body">Change my answers</button></main>`;
};

screens.recheck = (id) => `<main class="screen">${top('Re-check', 'Home › Body › Re-check')}
  <p class="headline">How is it now, compared with 2 hours ago?</p>
  <p class="muted">Think about the bleeding, the pain and how dizzy you feel.</p>
  <div class="stack"><button class="btn teal" data-act="recheck" data-id="${id}" data-a="better">Better</button>
  <button class="btn ghost" data-act="recheck" data-id="${id}" data-a="same">About the same</button>
  <button class="btn red" data-act="recheck" data-id="${id}" data-a="worse">Worse</button></div>
  <div class="grow"></div><button class="btn ghost" data-act="nav" data-to="body">Do a full check instead</button></main>`;

screens.care = (id) => `<main class="screen">${top('Get care now', 'Home › Body › Get care')}
  <div class="card tint-red"><b style="color:var(--red);font-size:18px">You did the right thing checking.</b><p>This needs a nurse or doctor tonight.</p></div>
  <div class="hold-wrap"><button class="hold" id="hold" style="--p:0" aria-label="Press and hold for 1.5 seconds to call the nurse line" aria-describedby="hold-msg"><span>${I.phone}Hold to call<small>nurse line</small></span></button>
  <p class="hold-msg" id="hold-msg" role="status" aria-live="assertive">Press and hold for 1.5 seconds</p></div>
  <button class="tile" style="min-height:60px" data-act="nav" data-to="text-${id || ''}"><span class="txt"><b style="font-size:16px">Text the nurse line instead</b><span>Your summary is already written</span></span>${I.chev}</button>
  <button class="tile" style="min-height:60px;border-color:#F2C3BE" data-act="emergency"><span class="txt"><b style="font-size:16px;color:var(--red)">Call emergency services</b><span>For fainting or soaking 4+ pads in 2 hours</span></span>${I.chev}</button>
  <button class="tile" style="min-height:60px" data-act="nav" data-to="er"><span class="txt"><b style="font-size:16px">Nearest ER and clinics</b><span>Works without internet</span></span>${I.chev}</button></main>`;

screens.call = () => {
  const d = S.data.care; if (!d) return loading();
  return `<main class="screen night">${top('Nurse line', 'Calling · ' + (S.ui.secs || 0) + 's', { back: 'home' })}
  <p style="color:#C7D2E3" data-out="callstate">Connecting… <span class="small">(prototype: no real call is placed)</span></p>
  <section class="card" style="color:var(--ink)"><span class="label" style="color:var(--red)">Read this out</span>
  <div class="stack-s" style="font-size:18px;line-height:1.5">${d.summary.map((l) => `<span>${esc(l)}</span>`).join('')}</div></section>
  <span class="label" style="color:#C7D2E3">Open nearby</span>
  ${d.clinics.slice(0, 2).map((c) => `<div class="row between card" style="background:#1B2A41;border-color:#2A3547;color:#fff"><span><b>${esc(c.name)}</b><br><span class="small" style="color:#C7D2E3">${esc(c.hours)} · ${esc(c.distance)}</span></span></div>`).join('')}
  <div class="grow"></div><button class="btn red" data-act="nav" data-to="home">End call</button></main>`;
};

screens.text = () => {
  const d = S.data.care; if (!d) return loading();
  const m = S.ui.sent;
  return `<main class="screen">${top('Text the nurse line', 'Home › Get care › Text', { back: 'care-' + (S.route.arg || '') , backLabel: 'Get care' })}
  <div class="field"><label for="msg">Your message</label><textarea id="msg" class="input">${esc(S.ui.msgDraft ?? d.summary.join(' ') + ' Is this normal, or should I go in tonight?')}</textarea></div>
  ${m ? `<div class="card tint-teal"><span class="small muted">Nurse line replied</span><p>${esc(m.reply)}</p></div>` : '<p class="small muted">Only what you send here is shared. Nothing else from the app is sent.</p>'}
  <div class="grow"></div>${m ? '<button class="btn teal" data-act="nav" data-to="home">Back to Home</button>' : '<button class="btn primary" data-act="send-nurse">Send</button>'}</main>`;
};

screens.er = () => {
  const d = S.data.care; if (!d) return loading();
  return `<main class="screen">${top('Nearest ER and clinics', 'Home › Get care › Nearby', { back: 'care-', backLabel: 'Get care' })}
  ${d.clinics.map((c) => `<section class="card"><div class="row between"><b>${esc(c.name)}</b><span class="pill ${c.kind === 'Emergency room' ? 'red' : 'teal'}">${esc(c.kind)}</span></div>
  <p class="small muted">${esc(c.hours)} · ${esc(c.distance)} · ${esc(c.walk)}</p><p>Phone: <b style="user-select:all">${esc(c.phone)}</b></p></section>`).join('')}
  <p class="small muted">Saved on your phone so it works without internet.</p></main>`;
};

// ----- DG2 medicine -----
screens.meds = () => {
  const d = S.data.meds; if (!d) return loading();
  const due = d.today.find((x) => x.due_now);
  const groups = ['Morning', 'Afternoon', 'Night'].map((g) => [g, d.today.filter((x) => x.slot === g)]).filter(([, l]) => l.length);
  return `<main class="screen">${top('Medicine', 'Home › Medicine', { right: `<span class="grow"></span><button class="btn small primary" data-act="nav" data-to="meds-add">${I.plus}Add medicine</button>` })}
  <span class="pill teal" style="align-self:flex-start">${d.taken} of ${d.total} taken today</span>
  ${due ? `<section class="card" style="background:var(--ink);color:#fff;border:none"><span class="small" style="color:#C7D2E3">Due now · ${esc(due.time)}</span><b style="font-size:18px">${esc(due.name)}, ${esc(due.dose.toLowerCase())}</b>
    <div class="dialog-actions"><button class="btn" style="background:#fff;color:var(--ink);min-height:46px" data-act="take" data-id="${due.id}" data-name="${esc(due.name)}">Taken</button><button class="btn" style="background:#2E4160;color:#fff;min-height:46px" data-act="snooze">Snooze 10 min</button></div></section>` : ''}
  ${d.tip ? `<div class="card tint-teal"><p class="small"><b>For you today:</b> ${esc(d.tip)}</p></div>` : ''}
  ${groups.map(([g, list]) => `<span class="label">${g}</span>${list.map((x) => `<div class="dose ${x.taken_at ? 'done' : ''} ${x.due_now ? 'due' : ''}">
    <div class="info"><b>${esc(x.name)}</b><span>${esc(x.time)} · ${esc(x.dose)}${x.taken_at ? ' · taken ' + clock(x.taken_at) : ''}</span>
    ${S.ui.why === x.id ? `<span style="color:var(--ink)">${esc(x.purpose)}</span>` : `<button class="why" data-act="why" data-id="${x.id}">What's it for?</button>`}</div>
    <button class="tick" role="checkbox" aria-checked="${!!x.taken_at}" aria-label="${esc(x.name)} at ${esc(x.time)} taken" data-act="${x.taken_at ? 'untake' : 'take'}" data-id="${x.id}" data-name="${esc(x.name)}"><i>${x.taken_at ? I.check : ''}</i></button></div>`).join('')}`).join('')}
  <div class="grow"></div>
  <button class="btn ghost" data-act="nav" data-to="meds-add">${I.cam}Add from prescription card</button></main>`;
};

screens['meds-add'] = () => `<main class="screen">${top('Add medicine', 'Home › Medicine › Add', { back: 'meds', backLabel: 'Medicine' })}
  <p class="muted">Add what your clinic gave you. You can change it later.</p>
  <button class="tile" data-act="nav" data-to="meds-scan"><span class="ic med">${I.cam}</span><span class="txt"><b>Scan a prescription card</b><span>Take a photo and check what Bloom reads</span></span>${I.chev}</button>
  <button class="tile" data-act="nav" data-to="meds-type"><span class="ic med">${I.pen}</span><span class="txt"><b>Type it in</b><span>Name, how much, and when</span></span>${I.chev}</button></main>`;

screens['meds-scan'] = () => `<main class="screen">${top('Scan the card', 'Home › Medicine › Scan', { back: 'meds-add', backLabel: 'Add' })}
  <div class="card center" style="min-height:220px;justify-content:center;border-style:dashed">${S.ui.reading ? '<b>Reading the card…</b><p class="small muted">This stays on your phone.</p>' : `${I.cam}<p>Lay the card flat in good light.<br>Your phone takes the photo for you.</p>`}</div>
  <label class="btn primary" for="cardphoto">${I.cam}Take a photo of the card</label>
  <input id="cardphoto" type="file" accept="image/*" capture="environment" class="sr" data-input="cardphoto">
  <button class="btn ghost" data-act="scan-example">Use the example card</button>
  <button class="linkbtn" data-act="nav" data-to="meds-type">Type it in instead</button>
  <p class="small muted">Prototype: the text on the card is not really read. Bloom shows example medicines so you can check them.</p></main>`;

screens['meds-check'] = () => {
  const items = S.ui.scanned || [];
  return `<main class="screen">${top('Check what Bloom read', 'Home › Medicine › Check', { back: 'meds-scan', backLabel: 'Scan' })}
  <p class="muted">Compare each line with your card. Fix anything that looks wrong.</p>
  ${items.map((m, i) => `<section class="card"><div class="field"><label for="n${i}">Medicine</label><input id="n${i}" class="input" value="${esc(m.name)}" data-input="scan-${i}-name"></div>
    <div class="field"><label for="d${i}">How much</label><input id="d${i}" class="input" value="${esc(m.dose)}" data-input="scan-${i}-dose"></div>
    <p class="small muted">When: ${m.times.map(fmtTime).join(', ')} · for ${m.days} days</p></section>`).join('')}
  <div class="grow"></div><button class="btn primary" data-act="scan-save">Looks right, add to my schedule</button></main>`;
};

const TIMES = [['08:00', '8 AM'], ['14:00', '2 PM'], ['20:00', '8 PM'], ['21:00', '9 PM']];
screens['meds-type'] = () => {
  const f = (S.ui.medForm ||= { name: '', dose: '', times: [], days: '', purpose: '' }); const e = S.ui.medErr || {};
  return `<main class="screen">${top('Type it in', 'Home › Medicine › Add', { back: 'meds-add', backLabel: 'Add' })}
  <div class="field"><label for="mn">Medicine name</label><input id="mn" class="input" value="${esc(f.name)}" data-input="mf-name" aria-invalid="${!!e.name}" aria-describedby="mn-e" autocomplete="off"><span id="mn-e" class="error">${esc(e.name || '')}</span></div>
  <div class="field"><label for="md">How much</label><input id="md" class="input" placeholder="1 tablet" value="${esc(f.dose)}" data-input="mf-dose" aria-invalid="${!!e.dose}" aria-describedby="md-e"><span id="md-e" class="error">${esc(e.dose || '')}</span></div>
  <div class="field"><span style="font-weight:600">When</span><div class="chips" role="group">${TIMES.map(([v, l]) => `<button class="chip" aria-pressed="${f.times.includes(v)}" data-act="mf-time" data-v="${v}">${l}</button>`).join('')}</div><span class="error">${esc(e.times || '')}</span></div>
  <div class="field"><label for="mdays">For how many days? (optional)</label><input id="mdays" class="input" inputmode="numeric" value="${esc(f.days)}" data-input="mf-days"></div>
  <div class="field"><label for="mp">What it's for (optional)</label><input id="mp" class="input" value="${esc(f.purpose)}" data-input="mf-purpose"></div>
  <div class="grow"></div><button class="btn primary" data-act="mf-save">Add to my schedule</button></main>`;
};

// ----- DG3 feelings -----
function plantSvg(stage, size = 64) {
  const leaf = (x, y, r) => `<path d="M${x} ${y}c-${r} 0-${r * 1.5}-${r * .6}-${r * 1.5}-${r * 1.4} ${r} 0 ${r * 1.5} ${r * .5} ${r * 1.5} ${r * 1.4}z" fill="#5E9C8F"/>`;
  const leafR = (x, y, r) => `<path d="M${x} ${y}c0-${r} ${r * .6}-${r * 1.5} ${r * 1.4}-${r * 1.5} 0 ${r} -${r * .5} ${r * 1.5} -${r * 1.4} ${r * 1.5}z" fill="#7DB3A6"/>`;
  const h = [8, 22, 32, 40][stage];
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><path d="M20 52h24l-3 10H23z" fill="#C9B6CF"/>
    ${stage ? `<path d="M32 52V${52 - h}" stroke="#4F8A7D" stroke-width="2.5" stroke-linecap="round"/>${leaf(32, 46, 7)}${stage >= 2 ? leafR(32, 40, 7) : ''}${stage >= 3 ? `<circle cx="32" cy="${52 - h}" r="6" fill="#E59AA6"/><circle cx="32" cy="${52 - h}" r="2.5" fill="#F7D774"/>` : stage >= 2 ? `<circle cx="32" cy="${52 - h}" r="3.5" fill="#E8B4BE"/>` : ''}` : '<circle cx="32" cy="48" r="2.5" fill="#8A6F5A"/>'}</svg>`;
}
screens.mind = () => {
  const d = S.data.moods; if (!d) return loading();
  return `<main class="screen mind">${top('Feelings', 'Home › Feelings')}
  <button class="tile" style="background:var(--plum);color:#fff;border:none" data-act="nav" data-to="mind-log"><span class="txt"><b>Log how I feel</b><span style="color:#E9DDEE">Takes about 20 seconds</span></span>${I.chev}</button>
  ${d.pattern.suggest_support ? `<button class="tile" style="background:var(--plum-tint);border-color:#DDD0E3" data-act="nav" data-to="support"><span class="txt"><b>Would talking to someone help?</b><span>You have logged ${d.pattern.low_count} low days in the last two weeks.</span></span>${I.chev}</button>` : ''}
  <span class="label">Things that can help</span>
  <div class="vitals" style="grid-template-columns:1fr 1fr">${[['breathe', 'Slow breathing', '2 minutes'], ['mind-suggest', 'Activities', 'Small things that help'], ['journal', 'Journal', 'Only you can see this'], ['support', 'Talk to someone', 'A counsellor or peer']].map(([to, t, s]) => `<button class="card" style="text-align:left;min-height:84px;gap:4px" data-act="nav" data-to="${to}"><b>${t}</b><span class="small muted">${s}</span></button>`).join('')}</div>
  <section class="card"><div class="row between"><h3>Your week</h3><span class="small muted">One plant for each day you check in</span></div>
  <div class="garden">${d.garden.map((g) => `<div class="center stack-s">${plantSvg(g, 40)}</div>`).join('')}</div><div class="days">${d.days.map((x) => `<span>${x}</span>`).join('')}</div>
  <div class="plant">${plantSvg(d.plant.stage, 56)}<div class="stack-s"><span class="small muted">Today's plant</span><b>${esc(d.plant.label)}</b><span class="small">${esc(d.plant.note)}</span></div></div></section></main>`;
};

function moodUi() { return (S.ui.mood ||= { mood: 5, settled: 5, energy: 5 }); }
screens['mind-log'] = () => {
  const u = moodUi(); const p = plantFor(u.mood, u.energy);
  const slider = (k, q, lo, mid, hi) => `<section class="stack-s"><div class="row between"><label for="${k}"><h3>${q}</h3></label><b data-out="${k}">${k === 'mood' ? moodWord(u[k]) : u[k] + ' / 10'}</b></div>
    <input id="${k}" type="range" min="0" max="10" value="${u[k]}" data-input="${k}"><div class="scale"><span>${lo}</span><span>${mid}</span><span>${hi}</span></div></section>`;
  return `<main class="screen mind">${top('Log how you feel', 'Home › Feelings › Log', { back: 'mind', backLabel: 'Feelings' })}
  ${slider('mood', 'How do you feel?', 'Low', 'Okay', 'Good')}${slider('settled', 'How settled are you?', 'Calm', '', 'On edge')}${slider('energy', 'Energy', 'Drained', 'Some', 'Plenty')}
  <section class="card plant"><span data-out="plant">${plantSvg(p.stage, 72)}</span><div class="stack-s"><span class="small muted">Today's plant</span><b data-out="plantlabel">${esc(p.label)}</b><span class="small" data-out="plantnote">${esc(p.note)}</span></div></section>
  <div class="grow"></div><button class="btn plum" data-act="mood-save">Save</button></main>`;
};

screens['mind-suggest'] = () => {
  const r = S.ui.moodResult; const energy = r ? r.mood.energy : moodUi().energy;
  const sug = r ? r.suggestions : null;
  const first = sug ? sug.first : [{ id: 'breathe', title: 'Slow breathing', note: '2 minutes, sitting or lying down' }, { id: 'music', title: 'Calming music', note: 'Pick a sound and rest' }, { id: 'journal', title: 'Write a few lines', note: 'Only you can see this' }, { id: 'walk', title: 'A short walk outside', note: '10 minutes, at an easy pace' }];
  const more = sug ? sug.more : [];
  const item = (a) => `<button class="tile" style="min-height:64px" data-act="activity" data-id="${a.id}"><span class="txt"><b style="font-size:16px">${esc(a.title)}</b><span>${esc(a.note)}</span></span><span class="pill plum">Start</span></button>`;
  return `<main class="screen mind">${top('For right now', 'Home › Feelings › Ideas', { back: 'mind', backLabel: 'Feelings' })}
  ${r ? `<p><b>Thanks for checking in.</b> ${energy <= 3 ? 'Your energy is low today, so these are short and gentle.' : 'Here are a few things that might help.'}</p>` : ''}
  <div class="stack">${first.map(item).join('')}</div>
  ${more.length ? (S.ui.showMore ? `<span class="label">More options</span><div class="stack">${more.map(item).join('')}</div>` : `<button class="linkbtn" data-act="more">Show more options (${more.length})</button>`) : ''}
  <div class="grow"></div>
  ${r && r.pattern.suggest_support ? `<button class="tile" style="background:var(--plum-tint);border-color:#DDD0E3" data-act="nav" data-to="support"><span class="txt"><b>Would talking to someone help?</b><span>A counsellor who understands pregnancy loss</span></span>${I.chev}</button>` : ''}</main>`;
};

screens.breathe = () => {
  const b = (S.ui.breath ||= { phase: 'idle' });
  const text = { idle: 'Ready when you are', count: String(b.n || 3), in: 'Breathe in…', out: 'Breathe out…', done: 'Well done' }[b.phase];
  return `<main class="screen mind">${top('Slow breathing', 'Home › Feelings › Breathing', { back: 'mind', backLabel: 'Feelings' })}
  <p class="muted" data-out="breathline">${b.phase === 'idle' ? 'Tap Start, then breathe with the circle: in as it grows, out as it shrinks.' : b.phase === 'done' ? 'Two minutes done.' : `About ${Math.max(0, Math.ceil((b.left || 120) / 60))} min left`}</p>
  <div class="breath ${b.phase === 'in' ? 'in' : b.phase === 'out' ? 'out' : ''}" id="circle" role="img" aria-live="polite" aria-label="${text}">${text}</div>
  <div class="setting"><span class="txt"><b>Gentle vibration</b><span>Feel each breath with your eyes closed (where your phone supports it)</span></span><label class="switch"><input type="checkbox" data-act="haptics" ${S.state.profile.haptics ? 'checked' : ''} aria-label="Gentle vibration"><span></span></label></div>
  <div class="grow"></div>
  ${b.phase === 'idle' ? '<button class="btn plum" data-act="breathe-start">Start</button>' : '<button class="btn plum" data-act="activity-done">I\'m done</button>'}</main>`;
};

screens.music = () => {
  const m = (S.ui.music ||= { pick: 'rain', on: false, el: 0 });
  return `<main class="screen mind">${top('Calming music', 'Home › Feelings › Music', { back: 'mind', backLabel: 'Feelings' })}
  <p class="muted">Pick a sound. It plays on your phone, nothing is shared.</p>
  <div class="choice">${[['rain', 'Soft rain'], ['ocean', 'Ocean'], ['piano', 'Slow tones']].map(([k, l]) => `<button aria-pressed="${m.pick === k}" style="${m.pick === k ? 'background:var(--plum);color:#fff' : ''}" data-act="music-pick" data-k="${k}">${l}</button>`).join('')}</div>
  <div class="card center"><b style="font-size:32px;font-variant-numeric:tabular-nums" data-out="mel">${Math.floor(m.el / 60)}:${String(m.el % 60).padStart(2, '0')}</b></div>
  <button class="btn ghost" data-act="music-toggle">${m.on ? 'Pause' : 'Play'}</button>
  <div class="grow"></div><button class="btn plum" data-act="activity-done">I'm done</button></main>`;
};

screens.walk = () => {
  const w = (S.ui.walk ||= { left: 600, on: false });
  return `<main class="screen mind">${top('A short walk', 'Home › Feelings › Walk', { back: 'mind', backLabel: 'Feelings' })}
  <p class="muted">Go at an easy pace. Stop if you feel dizzy or the bleeding increases.</p>
  <div class="card center"><b style="font-size:44px;font-variant-numeric:tabular-nums" data-out="wleft">${Math.floor(w.left / 60)}:${String(w.left % 60).padStart(2, '0')}</b><span class="small muted">minutes left</span></div>
  <button class="btn ghost" data-act="walk-toggle">${w.on ? 'Pause' : 'Start walk'}</button>
  <div class="grow"></div><button class="btn plum" data-act="activity-done">I'm done</button></main>`;
};

screens.journal = () => {
  const d = S.data.journal || { entries: [] };
  return `<main class="screen mind">${top('Journal', 'Home › Feelings › Journal', { back: 'mind', backLabel: 'Feelings' })}
  <p class="small muted">Only you can see this. It is never shared, even with your clinic.</p>
  <div class="chips">${['One thing that felt hard today was ', 'Something small that helped was ', 'I wish someone knew '].map((p) => `<button class="chip" style="font-size:14px;min-height:40px" data-act="prompt" data-p="${esc(p)}">${esc(p.trim())}…</button>`).join('')}</div>
  <div class="field"><label for="jtext" class="sr">Write here</label><textarea id="jtext" class="input" placeholder="Write as much or as little as you like." data-input="jtext">${esc(S.ui.jtext || '')}</textarea></div>
  <button class="btn plum" data-act="journal-save">Save</button>
  ${d.entries.length ? `<span class="label">Earlier</span>${d.entries.slice(0, 3).map((e) => `<div class="card"><span class="small muted">${dateShort(e.created_at)} · ${clock(e.created_at)}</span><p>${esc(e.text)}</p></div>`).join('')}` : ''}</main>`;
};

screens.after = () => {
  const a = S.ui.afterAnswer;
  const msg = { better: ['Glad it helped.', 'Your plant grew a little today.'], same: ['That’s okay.', 'Some days are like this. You can try something else, or just rest.'], worse: ['Thank you for telling me.', 'You don’t have to carry this alone.'] }[a];
  return `<main class="screen mind">${top('How do you feel now?', 'Home › Feelings', { back: 'mind', backLabel: 'Feelings' })}
  ${a ? `<p class="headline">${msg[0]}</p><p>${msg[1]}</p>` : '<p class="muted">Compared with before you started.</p>'}
  <div class="choice">${[['better', 'Better'], ['same', 'The same'], ['worse', 'Worse']].map(([k, l]) => `<button aria-pressed="${a === k}" style="${a === k ? 'background:var(--plum);color:#fff' : ''}" data-act="after" data-k="${k}">${l}</button>`).join('')}</div>
  <div class="grow"></div>
  ${a === 'worse' ? '<button class="btn plum" data-act="nav" data-to="support">Talk to someone</button>' : a === 'same' ? '<button class="btn ghost" data-act="nav" data-to="mind-suggest">Try something else</button>' : ''}
  ${a ? '<button class="btn ghost" data-act="nav" data-to="home">Back to Home</button>' : ''}</main>`;
};

screens.support = () => {
  const sent = S.ui.counsellorSent;
  return `<main class="screen mind">${top('Talk to someone', 'Home › Feelings › Support', { back: 'mind', backLabel: 'Feelings' })}
  <p>If you want, you can talk to someone who understands pregnancy loss. Nothing is posted anywhere, and no one else is told.</p>
  <section class="card"><b>A counsellor who understands pregnancy loss</b><p class="small muted">Video or chat · replies within a day</p>
  ${sent ? `<div class="card tint-plum"><p>${esc(sent.reply)}</p></div>` : `<label for="cmsg" class="small muted">Write a first message (optional)</label><textarea id="cmsg" class="input" style="min-height:90px" placeholder="I would like to talk about how I have been feeling since my loss."></textarea>
  <button class="btn plum" data-act="send-counsellor">Send to counsellor</button>`}</section>
  <section class="card"><b>Peer support line</b><p class="small muted">People who have been through a loss · evenings</p></section>
  <div class="card tint-red"><p class="small"><b>If you are thinking about hurting yourself,</b> call or text 988 (Suicide &amp; Crisis Lifeline, US), or your local emergency number. You can also hold to call the nurse line from Body.</p></div></main>`;
};

// ----- DG4 weekly summary + DG5 sharing -----
function bars(values, max, cls = '') {
  return `<div class="bars">${values.map((v) => `<i class="bar ${v == null ? 'none' : cls}" style="height:${v == null ? 6 : Math.max(8, (v / max) * 100)}%" title="${v ?? 'no entry'}"></i>`).join('')}</div>`;
}
function mini(values, lo, hi, cls) {
  return `<div class="mini ${cls}">${values.map((v) => `<i style="height:${v == null ? 4 : Math.max(10, ((v - lo) / (hi - lo)) * 100)}%;${v == null ? 'background:#E4E8EE' : ''}"></i>`).join('')}</div>`;
}
const trendPill = (t) => `<span class="pill ${t === 'Easing' || t === 'Settling' || t === 'Normal' ? 'teal' : t === 'Watch' || t === 'Rising' ? 'amber' : 'grey'}">${esc(t)}</span>`;
function summaryBody(s, opts = {}) {
  const v = s.vitals;
  return `${s.mood && !opts.clinic ? `<button class="tile" data-act="nav" data-to="mind"><span class="txt"><span class="small muted">Mood</span><b style="font-size:17px">${esc(s.mood.latest || 'No entries yet')}</b><span>See your feelings week</span></span>${I.chev}</button>` : ''}
  ${s.mood && opts.clinic ? `<section class="card"><h3>Mood (shared)</h3>${bars(s.mood.values, 10, '')}<div class="days">${s.days.map((x) => `<span>${x}</span>`).join('')}</div></section>` : ''}
  ${s.bleeding ? `<section class="card"><div class="row between"><h3>Bleeding · ${esc(s.bleeding.unit)}</h3>${trendPill(s.bleeding.trend)}</div>${bars(s.bleeding.pads, 6)}<div class="days">${s.days.map((x) => `<span>${x}</span>`).join('')}</div></section>` : ''}
  ${v ? `<section class="card"><div class="row between"><h3>From your watch · daily average</h3><span class="small muted">${s.days[0]} → ${s.days[6]}</span></div>
    <div class="vrow"><div class="stack-s"><b>Heart rate ${trendPill(v.hr.trend)}</b><span class="small muted">${v.hr.range ? v.hr.range.join(' – ') + ' bpm' : '—'} · usual ${v.hr.usual}</span></div>${mini(v.hr.values, 60, 110, '')}</div>
    <div class="vrow"><div class="stack-s"><b>Blood pressure ${trendPill(v.bp.trend)}</b><span class="small muted">${esc(v.bp.range || '—')} · usual ${esc(v.bp.usual)}</span></div>${mini(v.bp.sys, 85, 125, 'bp')}</div>
    <div class="vrow"><div class="stack-s"><b>Temperature ${trendPill(v.temp.trend)}</b><span class="small muted">${v.temp.range ? v.temp.range.join(' – ') + ' °F' : '—'} · usual ${v.temp.usual}</span></div>${mini(v.temp.values, 97.5, 100.5, 'temp')}</div></section>` : ''}
  ${s.medicine ? `<section class="card"><div class="row between"><h3>Medicine</h3><b>${s.medicine.taken} of ${s.medicine.total} doses</b></div><div class="meter"><i style="width:${s.medicine.total ? (s.medicine.taken / s.medicine.total) * 100 : 0}%"></i></div>
    ${s.medicine.missed.length ? `<p class="small muted">Missed: ${s.medicine.missed.slice(0, 3).map((m) => `${esc(m.name)} on ${new Date(m.due_at).toLocaleDateString(undefined, { weekday: 'long' })} ${clock(m.due_at)}`).join('; ')}</p>` : '<p class="small muted">No missed doses.</p>'}</section>` : ''}`;
}
screens.weekly = () => {
  const d = S.data.summary; if (!d) return loading();
  const s = d.summary; const shared = d.sharing.find((x) => x.kind === 'clinic');
  return `<main class="screen">${top('Weekly summary', 'Home › Weekly summary')}
  <span class="muted" style="margin-top:-8px">${dateShort(s.from)} – ${dateShort(s.to)} · your first week</span>
  ${summaryBody(s)}
  <div class="card tint-teal"><p><b>One small step for next week:</b> ${esc(s.step)}</p></div>
  <section class="stack"><h3>Who can see this?</h3>
  ${shared ? `<div class="card tint-teal" role="status"><b>Shared with your clinic · ends ${dateShort(shared.expires_at)}</b><p class="small muted">They see bleeding, watch readings and medicine${shared.scope.mood ? ', and mood' : ', not your mood or journal'}.</p>
    <div class="dialog-actions"><button class="btn small ghost" style="width:100%" data-act="nav" data-to="clinic-${shared.token}">See what they see</button><button class="btn small red" style="width:100%" data-act="stop-share" data-id="${shared.id}">Stop sharing</button></div></div>`
    : `<div class="dialog-actions"><button class="btn ghost" aria-pressed="true" style="border:2px solid var(--ink)">Only me</button><button class="btn primary" data-act="share">Share with my clinic</button></div><p class="small muted">Right now only you can see this summary.</p>`}
  <button class="linkbtn" data-act="nav" data-to="privacy">Privacy settings</button></section>
  <button class="linkbtn" style="padding-top:0" data-act="nav" data-to="journey">See your full journey</button></main>`;
};

function openShareDialog() {
  // C9: confirm what is shared, with whom, for how long. Cancel is the safe default (focused).
  sheet(`<h2>Share this week with your clinic?</h2>
  <p>They'll see <b>bleeding, watch readings and medicine</b> for <b>7 days</b>. Your mood and journal stay private.</p>
  <div class="setting"><span class="txt"><b>Also share my mood</b><span>Never your journal</span></span><label class="switch"><input type="checkbox" id="share-mood" aria-label="Also share my mood"><span></span></label></div>
  <p class="small muted">You can stop sharing at any time from this summary or from Privacy.</p>
  <div class="dialog-actions"><button class="btn ghost" data-s="cancel" autofocus>Cancel</button><button class="btn primary" data-s="share">Share</button></div>`, (el) => {
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      if (b.dataset.s === 'cancel') return closeSheet();
      const s = await api('POST', 'shares', { kind: 'clinic', scope: { mood: el.querySelector('#share-mood').checked } });
      closeSheet(); vibrate(30); toast(`Shared with your clinic until ${dateShort(s.expires_at)}`); render();
    });
  });
}

screens.clinic = (tok) => {
  const d = S.data.clinic; if (!d) return loading();
  if (d.error) return `<main class="screen center" style="justify-content:center"><h1>Link ended</h1><p class="muted">${esc(d.error)}</p><button class="btn ghost" data-act="nav" data-to="weekly">Back to the summary</button></main>`;
  return `<main class="screen"><div class="top"><button class="back" data-act="nav" data-to="weekly">${I.back}Back</button></div>
  <div class="card tint-teal"><b>Clinic view · view only</b><p class="small">Shared by your patient. Ends ${dateShort(d.expires_at)}. ${d.scope.mood ? 'Includes mood.' : 'Mood and journal are not shared.'}</p></div>
  <h1>Patient week summary</h1>${summaryBody(d.summary, { clinic: true })}</main>`;
};

screens.journey = () => {
  const d = S.data.journey; if (!d) return loading();
  const col = { body: 'var(--red)', mind: 'var(--plum)', medicine: 'var(--teal)', privacy: 'var(--ink)', care: '#C99A2E' };
  let last = '';
  return `<main class="screen">${top('Your journey', 'Home › Journey')}
  <p class="muted">Everything you logged, in one place, so you don't have to remember it for your follow-up.</p>
  <div class="timeline">${d.items.map((x) => { const day = new Date(x.at).toDateString(); const head = day !== last ? `<span class="label" style="padding-top:12px">${new Date(x.at).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>` : ''; last = day; return `${head}<div class="tl"><i style="background:${col[x.type]}"></i><div class="stack-s"><span><b>${esc(x.title)}</b> <span class="small muted">${clock(x.at)}</span></span><span class="small">${esc(x.detail)}</span></div></div>`; }).join('')}</div></main>`;
};

screens.privacy = () => {
  const p = S.state.profile; const share = S.state.home.sharing;
  const sw = (key, title, sub) => `<div class="setting"><span class="txt"><b>${title}</b><span>${sub}</span></span><label class="switch"><input type="checkbox" data-act="pref" data-k="${key}" ${p[key] ? 'checked' : ''} aria-label="${esc(title)}"><span></span></label></div>`;
  return `<main class="screen">${top('Privacy', 'Home › Privacy')}
  <section class="card"><span class="label">On this phone</span>
  ${sw('pin', 'App lock', p.has_pin ? 'PIN is on' : 'Ask for a 4-digit PIN to open')}
  ${sw('disguise', 'Disguise the app', 'Shows "Daily notes" instead of Bloom Again')}
  ${sw('private_notif', 'Private notifications', 'Only "Your daily check", no health words')}
  <button class="linkbtn" data-act="nav" data-to="start">See how a notification looks</button></section>
  <section class="card"><span class="label">What the app reads from your watch</span>
  ${sw('watch_hr', 'Heart rate', 'Used to check bleeding safely')}${sw('watch_bp', 'Blood pressure', 'Used to check bleeding safely')}${sw('watch_temp', 'Temperature', 'Used to spot infection')}${sw('watch_sleep', 'Sleep', 'Shown on Home only')}</section>
  <section class="card"><span class="label">Sharing</span>
  ${share.length ? share.map((s) => `<div class="row between"><span><b>${s.kind === 'clinic' ? 'Clinic' : 'View-only link'}</b><br><span class="small muted">Ends ${s.kind === 'link' ? clock(s.expires_at) : dateShort(s.expires_at)}</span></span><button class="btn small red" data-act="stop-share" data-id="${s.id}">Stop</button></div>`).join('') : '<p class="small muted">Nothing is shared. Your clinic sees your data only if you share it.</p>'}
  ${S.ui.newLink ? `<div class="card tint-teal"><span class="small">Give this code to your clinic. It works for 1 hour.</span><b style="font-size:20px;letter-spacing:.08em;user-select:all">${esc(S.ui.newLink.token)}</b></div>` : ''}
  <button class="btn ghost" data-act="make-link">Make a 1-hour view-only link</button>
  ${share.length ? '<button class="btn red" data-act="stop-all">Stop all sharing now</button>' : ''}</section>
  <section class="card"><span class="label">Your data</span><p class="small muted">Saved ${getMode() === 'server' ? 'on your Bloom Again server' : 'only on this phone'}. It is never used to train AI.</p>
  <button class="btn ghost" style="color:var(--red);border-color:#F2C3BE" data-act="delete-all">Delete all my data</button></section>
  <section class="card"><span class="label">Prototype tools</span><p class="small muted">This prototype opens with example data.</p>
  <div class="dialog-actions"><button class="btn small ghost" style="width:100%" data-act="demo-reset">Reset example data</button><button class="btn small ghost" style="width:100%" data-act="sync-normal">Normal watch reading</button></div></section></main>`;
};

function loading() { return '<main class="screen center" style="justify-content:center"><p class="muted">Loading…</p></main>'; }

// ---------- routing ----------
const LOADERS = {
  result: async (id) => { S.data.checkin = await api('GET', `checkins/${id}`); },
  care: async (id) => { S.data.care = await api('GET', `care${id ? '?checkin=' + id : ''}`); },
  call: async (id) => { S.data.care = await api('GET', `care${id ? '?checkin=' + id : ''}`); },
  text: async (id) => { S.data.care = await api('GET', `care${id ? '?checkin=' + id : ''}`); },
  er: async () => { S.data.care = await api('GET', 'care'); },
  meds: async () => { S.data.meds = await api('GET', 'medicines'); },
  mind: async () => { S.data.moods = await api('GET', 'moods'); },
  journal: async () => { S.data.journal = await api('GET', 'journal'); },
  weekly: async () => { S.data.summary = await api('GET', 'summary'); },
  journey: async () => { S.data.journey = await api('GET', 'journey'); },
  clinic: async (tok) => { try { S.data.clinic = await api('GET', `clinic/${tok}`); } catch (e) { S.data.clinic = { error: e.message }; } }
};
function parse() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  const multi = ['meds-add', 'meds-scan', 'meds-check', 'meds-type', 'mind-log', 'mind-suggest'];
  if (multi.includes(h) || screens[h]) return { name: h, arg: null };
  const i = h.indexOf('-');
  const name = i > 0 ? h.slice(0, i) : h; const arg = i > 0 ? h.slice(i + 1) : null;
  return screens[name] ? { name, arg } : { name: 'home', arg: null };
}
let lastRoute = '';
async function render() {
  S.timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); S.timers = [];
  stopAudio();
  const r = parse(); S.route = r;
  const key = r.name + ':' + (r.arg || '');
  if (key !== lastRoute) { onLeave(lastRoute.split(':')[0], r.name); lastRoute = key; window.scrollTo(0, 0); }
  if (!S.state) await refresh();
  document.title = S.state.profile.disguise ? 'Daily notes' : 'Bloom Again';
  if (S.state.profile.has_pin && !S.unlocked && r.name !== 'clinic') { root.innerHTML = screens.lock(); return; }
  if (LOADERS[r.name]) { await LOADERS[r.name](r.arg); }
  root.innerHTML = screens[r.name](r.arg);
  mount(r);
}
// Reset a flow's temporary answers when she leaves it, so a screen opens fresh next time.
function onLeave(from, to) {
  if (from === 'body' && !['result', 'body'].includes(to)) delete S.ui.body;
  if (from === 'result' && to !== 'body') delete S.ui.body;
  if (['text'].includes(from)) { delete S.ui.sent; delete S.ui.msgDraft; }
  if (from === 'breathe') delete S.ui.breath;
  if (from === 'walk') delete S.ui.walk;
  if (from === 'music') delete S.ui.music;
  if (from === 'after') delete S.ui.afterAnswer;
  if (from === 'support') delete S.ui.counsellorSent;
  if (from === 'mind-suggest' && to !== 'mind-log') delete S.ui.showMore;
  if (from === 'meds-type' && to !== 'meds-type') { delete S.ui.medForm; delete S.ui.medErr; }
  if (from === 'privacy') delete S.ui.newLink;
  if (to === 'mind-log') { delete S.ui.mood; }
}
window.addEventListener('hashchange', render);

// ---------- screen behaviour after render ----------
function mount(r) {
  if (r.name === 'care') mountHold(r.arg);
  if (r.name === 'call') { S.ui.secs = 0; every(() => { S.ui.secs++; const el = root.querySelector('[data-out="callstate"]'); if (el && S.ui.secs === 3) el.innerHTML = 'Connected · a nurse is listening <span class="small">(prototype: no real call is placed)</span>'; const c = root.querySelector('.crumb'); if (c) c.textContent = `On the call · ${Math.floor(S.ui.secs / 60)}:${String(S.ui.secs % 60).padStart(2, '0')}`; }, 1000); }
  if (r.name === 'breathe' && S.ui.breath && S.ui.breath.phase !== 'idle' && S.ui.breath.phase !== 'done') runBreath();
  if (r.name === 'walk' && S.ui.walk.on) runWalk();
  if (r.name === 'music' && S.ui.music.on) { startAudio(S.ui.music.pick); runMusic(); }
  if (r.name === 'text') { const t = root.querySelector('#msg'); if (t) t.addEventListener('input', () => { S.ui.msgDraft = t.value; }); }
}

// C2: hold-to-call with visible ring, a message on a short tap, and vibration.
function mountHold(id) {
  const btn = root.querySelector('#hold'); const msg = root.querySelector('#hold-msg');
  let start = 0; let raf = 0; const NEED = 1500;
  const set = (p) => btn.style.setProperty('--p', p);
  const tick = () => {
    const p = Math.min(1, (performance.now() - start) / NEED); set(p);
    const left = Math.max(0, (NEED - (performance.now() - start)) / 1000);
    msg.textContent = p < 1 ? `Keep holding… ${left.toFixed(1)} s` : 'Calling the nurse line';
    if (p >= 1) { vibrate([60, 40, 60]); cancelAnimationFrame(raf); go('call-' + (id || '')); return; }
    raf = requestAnimationFrame(tick);
  };
  const down = (e) => { e.preventDefault(); start = performance.now(); vibrate(20); raf = requestAnimationFrame(tick); };
  const up = () => {
    if (!start) return; cancelAnimationFrame(raf);
    const held = performance.now() - start; start = 0;
    if (held < NEED) { set(0); msg.textContent = held < 400 ? 'Keep holding to call. A short tap won’t call.' : 'Let go too soon. Hold for 1.5 seconds.'; vibrate(80); }
  };
  btn.addEventListener('pointerdown', down); btn.addEventListener('pointerup', up); btn.addEventListener('pointerleave', up); btn.addEventListener('pointercancel', up);
  btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !start && !e.repeat) down(e); });
  btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') up(); });
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

// C8: breathing starts only from the Start button, counts down, then guides in/out.
function runBreath() {
  const b = S.ui.breath; const circle = () => root.querySelector('#circle');
  const show = (phase, text) => { b.phase = phase; const c = circle(); if (!c) return; c.className = 'breath ' + (phase === 'in' ? 'in' : phase === 'out' ? 'out' : ''); c.textContent = text; c.setAttribute('aria-label', text); };
  const line = () => { const l = root.querySelector('[data-out="breathline"]'); if (l) l.textContent = `About ${Math.max(1, Math.ceil(b.left / 60))} min left`; };
  if (b.phase === 'count') {
    b.n = 3; show('count', '3');
    const t = every(() => { b.n--; if (b.n > 0) { show('count', String(b.n)); } else { clearInterval(t); cycle(); } }, 1000);
  } else cycle();
  function cycle() {
    if (b.left == null) b.left = 120;
    const inhale = () => { if (b.left <= 0) { show('done', 'Well done'); vibrate(80); return; } show('in', 'Breathe in…'); vibrate(40); line(); later(exhale, 4000); b.left -= 4; };
    const exhale = () => { show('out', 'Breathe out…'); vibrate([15, 60, 15]); later(inhale, 6000); b.left -= 6; };
    inhale();
  }
}
function runWalk() { every(() => { const w = S.ui.walk; if (!w.on || w.left <= 0) return; w.left--; const el = root.querySelector('[data-out="wleft"]'); if (el) el.textContent = `${Math.floor(w.left / 60)}:${String(w.left % 60).padStart(2, '0')}`; }, 1000); }
function runMusic() { every(() => { const m = S.ui.music; if (!m.on) return; m.el++; const el = root.querySelector('[data-out="mel"]'); if (el) el.textContent = `${Math.floor(m.el / 60)}:${String(m.el % 60).padStart(2, '0')}`; }, 1000); }

// Gentle generated sounds (no files, works offline).
let audio = null;
function startAudio(kind) {
  stopAudio();
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(); const out = ctx.createGain(); out.gain.value = 0.0001; out.connect(ctx.destination);
    out.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 1.5);
    if (kind === 'piano') {
      [220, 277.2, 329.6].forEach((f, i) => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.12 / (i + 1); const lfo = ctx.createOscillator(); lfo.frequency.value = 0.1 + i * 0.05; const lg = ctx.createGain(); lg.gain.value = 0.05; lfo.connect(lg).connect(g.gain); o.connect(g).connect(out); o.start(); lfo.start(); });
    } else {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const data = buf.getChannelData(0); let last = 0;
      for (let i = 0; i < data.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; data[i] = last * 3.5; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'rain' ? 1200 : 500;
      src.connect(f).connect(out);
      if (kind === 'ocean') { const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12; const lg = ctx.createGain(); lg.gain.value = 0.18; lfo.connect(lg).connect(out.gain); lfo.start(); }
      src.start();
    }
    audio = ctx;
  } catch { audio = null; }
}
function stopAudio() { if (audio) { try { audio.close(); } catch { /* ignore */ } audio = null; } }

// ---------- actions ----------
const moved = { x: 0, y: 0, far: false };
document.addEventListener('pointerdown', (e) => { moved.x = e.clientX; moved.y = e.clientY; moved.far = false; }, true);
document.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - moved.x, e.clientY - moved.y) > 10) moved.far = true; }, true);

const A = {
  nav: (el) => go(el.dataset.to),
  pin: async (el) => {
    const k = el.dataset.k; S.ui.pin = S.ui.pin || '';
    if (k === '⌫') S.ui.pin = S.ui.pin.slice(0, -1); else if (S.ui.pin.length < 4) S.ui.pin += k;
    S.ui.pinErr = '';
    if (S.ui.pin.length === 4) {
      const ok = (await api('POST', 'lock/verify', { pin: S.ui.pin })).ok;
      if (ok) { S.unlocked = true; S.ui.pin = ''; return render(); }
      S.ui.pin = ''; S.ui.pinErr = 'That PIN didn’t match. Try again.'; vibrate(120);
    }
    root.innerHTML = screens.lock();
  },
  'edit-reading': (el) => openEditReading(el.dataset.kind),
  sync: async () => { S.state.vitals = (await api('POST', 'watch/sync', {})).vitals; toast('New reading from your watch'); render(); },
  'sync-normal': async () => { S.state.vitals = (await api('POST', 'watch/sync', { preset: 'normal' })).vitals; toast('Normal reading added from the watch'); },
  sym: (el) => { const u = bodyUi(); const k = el.dataset.k; u.sym[k] = !u.sym[k]; if (k === 'bleeding' && !u.sym[k]) u.pads = 0; render(); },
  pads: (el) => { const u = bodyUi(); const n = Number(el.dataset.n); u.pads = u.pads === n ? n - 1 : n; vibrate(15); render(); },
  'pads-step': (el) => { const u = bodyUi(); u.pads = Math.max(0, Math.min(6, u.pads + Number(el.dataset.d))); vibrate(15); render(); },
  check: async () => {
    const u = bodyUi(); S.ui.checking = true; render();
    try {
      const c = await api('POST', 'checkins', { symptoms: u.sym, pads: u.pads, pain: u.pain, dizziness: u.dizz });
      S.ui.checking = false; vibrate(c.level === 'get_care' ? [80, 60, 80] : 30); await refresh(); go('result-' + c.id);
    } catch (e) { S.ui.checking = false; toast(e.message); render(); }
  },
  recheck: async (el) => { const c = await api('POST', `checkins/${el.dataset.id}/recheck`, { answer: el.dataset.a }); await refresh(); go(c.level === 'get_care' ? 'care-' + c.id : 'result-' + c.id); },
  emergency: () => sheet(`<h2>Call emergency services?</h2><p>Call 911 if you have fainted, are soaking 4 or more pads in 2 hours, or have severe pain.</p><p class="small muted">Prototype: no real call is placed.</p><div class="dialog-actions"><button class="btn ghost" data-e="no" autofocus>Cancel</button><button class="btn red" data-e="yes">Call 911</button></div>`, (el) => el.addEventListener('click', (e) => { const b = e.target.closest('[data-e]'); if (!b) return; closeSheet(); if (b.dataset.e === 'yes') toast('Calling 911 (prototype: no real call)'); })),
  'send-nurse': async () => { const t = root.querySelector('#msg').value; try { S.ui.sent = await api('POST', 'messages', { to: 'nurse', text: t }); render(); } catch (e) { toast(e.message); } },
  'send-counsellor': async () => { const t = root.querySelector('#cmsg').value || 'I would like to talk about how I have been feeling since my loss.'; S.ui.counsellorSent = await api('POST', 'messages', { to: 'counsellor', text: t }); render(); },
  take: async (el) => {
    if (moved.far) return; // C6: a scroll that ends on the box is not a tap
    const id = el.dataset.id; await api('POST', `doses/${id}/take`); vibrate(20);
    toast(`${el.dataset.name} marked taken`, { label: 'Undo', fn: async () => { await api('POST', `doses/${id}/undo`); await refresh(); render(); } });
    await refresh(); render();
  },
  untake: async (el) => { if (moved.far) return; await api('POST', `doses/${el.dataset.id}/undo`); toast(`${el.dataset.name} marked not taken`); await refresh(); render(); },
  snooze: () => toast('I’ll remind you again in 10 minutes'),
  why: (el) => { S.ui.why = Number(el.dataset.id); render(); },
  'scan-example': async () => { S.ui.reading = true; render(); const r = await api('GET', 'medicines/scan'); later(() => { S.ui.reading = false; S.ui.scanned = r.items; go('meds-check'); }, 1200); },
  'scan-save': async () => { await api('POST', 'medicines', { items: S.ui.scanned }); const n = S.ui.scanned.length; delete S.ui.scanned; await refresh(); go('meds'); toast(`${n} medicines added to your schedule`); },
  'mf-time': (el) => { const f = S.ui.medForm; const v = el.dataset.v; f.times = f.times.includes(v) ? f.times.filter((x) => x !== v) : [...f.times, v].sort(); render(); },
  'mf-save': async () => {
    try { await api('POST', 'medicines', S.ui.medForm); const n = S.ui.medForm.name; delete S.ui.medForm; delete S.ui.medErr; await refresh(); go('meds'); toast(`${n} added to your schedule`); }
    catch (e) { S.ui.medErr = e.fields || {}; render(); const first = root.querySelector('[aria-invalid="true"]'); if (first) first.focus(); }
  },
  'mood-save': async () => { const u = moodUi(); S.ui.moodResult = await api('POST', 'moods', u); S.ui.showMore = false; await refresh(); go('mind-suggest'); },
  more: () => { S.ui.showMore = true; render(); },
  activity: async (el) => { const id = el.dataset.id; if (S.ui.moodResult) api('PATCH', `moods/${S.ui.moodResult.mood.id}`, { activity: id }); go(id); },
  'breathe-start': () => { S.ui.breath = { phase: 'count', left: 120 }; render(); },
  'activity-done': () => { stopAudio(); go('after'); },
  haptics: async (el) => { S.state.profile = (await api('PATCH', 'profile', { haptics: el.checked })).profile; if (el.checked) vibrate(40); },
  'music-pick': (el) => { S.ui.music.pick = el.dataset.k; if (S.ui.music.on) startAudio(el.dataset.k); render(); },
  'music-toggle': () => { const m = S.ui.music; m.on = !m.on; render(); },
  'walk-toggle': () => { const w = S.ui.walk; w.on = !w.on; render(); },
  prompt: (el) => { const t = root.querySelector('#jtext'); t.value = (t.value ? t.value + '\n' : '') + el.dataset.p; S.ui.jtext = t.value; t.focus(); },
  'journal-save': async () => { const t = root.querySelector('#jtext').value; try { await api('POST', 'journal', { text: t }); S.ui.jtext = ''; if (S.ui.moodResult) api('PATCH', `moods/${S.ui.moodResult.mood.id}`, { activity: 'journal' }); toast('Saved. Only you can see this.'); go('after'); } catch (e) { toast(e.message); } },
  after: async (el) => {
    S.ui.afterAnswer = el.dataset.k;
    const id = S.ui.moodResult ? S.ui.moodResult.mood.id : (await api('GET', 'moods')).latest?.id;
    if (id) await api('PATCH', `moods/${id}`, { after: el.dataset.k });
    render();
  },
  share: () => openShareDialog(),
  'stop-share': async (el) => { await api('DELETE', `shares/${el.dataset.id}`); await refresh(); toast('Sharing stopped. The link no longer works.'); render(); },
  'stop-all': async () => { await api('DELETE', 'shares'); await refresh(); delete S.ui.newLink; toast('All sharing stopped'); render(); },
  'make-link': async () => { S.ui.newLink = await api('POST', 'shares', { kind: 'link' }); await refresh(); render(); },
  pref: async (el) => {
    const k = el.dataset.k;
    if (k === 'pin') {
      if (!el.checked) { S.state.profile = (await api('PATCH', 'profile', { pin: null })).profile; toast('App lock is off'); return render(); }
      el.checked = false;
      return sheet(`<h2>Choose a 4-digit PIN</h2><div class="field"><label for="newpin">PIN</label><input id="newpin" class="input" inputmode="numeric" maxlength="4" autocomplete="off" aria-describedby="pin-e" autofocus><span id="pin-e" class="error"></span></div><div class="dialog-actions"><button class="btn ghost" data-p="no">Cancel</button><button class="btn primary" data-p="yes">Turn on</button></div>`, (s) => s.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-p]'); if (!b) return; if (b.dataset.p === 'no') return closeSheet();
        const v = s.querySelector('#newpin').value;
        try { S.state.profile = (await api('PATCH', 'profile', { pin: v })).profile; S.unlocked = true; closeSheet(); toast('App lock is on'); render(); } catch (x) { s.querySelector('#pin-e').textContent = x.message; }
      }));
    }
    const out = await api('PATCH', 'profile', { [k]: el.checked });
    S.state.profile = out.profile; S.state.vitals = out.vitals;
    if (k === 'disguise') document.title = el.checked ? 'Daily notes' : 'Bloom Again';
  },
  'delete-all': () => sheet(`<h2>Delete all your data?</h2><p>This removes every check-in, mood, journal entry, medicine and share link. It cannot be undone.</p>
    <div class="field"><label for="del">Type DELETE to confirm</label><input id="del" class="input" autocomplete="off" autocapitalize="characters"></div>
    <div class="dialog-actions"><button class="btn ghost" data-d="no" autofocus>Cancel</button><button class="btn red" data-d="yes">Delete</button></div>`, (s) => s.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-d]'); if (!b) return; if (b.dataset.d === 'no') return closeSheet();
    if (s.querySelector('#del').value.trim().toUpperCase() !== 'DELETE') { s.querySelector('#del').setAttribute('aria-invalid', 'true'); return; }
    await api('DELETE', 'data'); S.ui = {}; closeSheet(); await refresh(); toast('All your data was deleted'); go('home');
  })),
  'demo-reset': async () => { await api('POST', 'demo/reset'); S.ui = {}; S.unlocked = false; await refresh(); toast('Example data restored'); go('home'); }
};

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  if (el.tagName === 'INPUT') return; // switches are handled on change
  e.preventDefault();
  const fn = A[el.dataset.act]; if (fn) fn(el, e);
});
root.addEventListener('change', (e) => {
  const el = e.target;
  if (el.matches('input[type=checkbox][data-act]')) { const fn = A[el.dataset.act]; if (fn) fn(el, e); }
  if (el.dataset.input === 'cardphoto' && el.files && el.files[0]) A['scan-example']();
});
root.addEventListener('input', (e) => {
  const el = e.target; const k = el.dataset.input; if (!k) return;
  const out = (name, html) => { const o = root.querySelector(`[data-out="${name}"]`); if (o) o.innerHTML = html; };
  if (k === 'pain' || k === 'dizz') { bodyUi()[k] = Number(el.value); out(k, `${el.value} / 10`); }
  if (['mood', 'settled', 'energy'].includes(k)) {
    const u = moodUi(); u[k] = Number(el.value);
    out(k, k === 'mood' ? moodWord(u.mood) : `${el.value} / 10`);
    const p = plantFor(u.mood, u.energy); out('plant', plantSvg(p.stage, 72)); out('plantlabel', esc(p.label)); out('plantnote', esc(p.note));
  }
  if (k.startsWith('mf-')) S.ui.medForm[k.slice(3)] = el.value;
  if (k.startsWith('scan-')) { const [, i, f] = k.split('-'); S.ui.scanned[Number(i)][f] = el.value; }
  if (k === 'jtext') S.ui.jtext = el.value;
});

render().catch((e) => { root.innerHTML = `<main class="screen"><h1>Something went wrong</h1><p>${esc(e.message)}</p></main>`; });
