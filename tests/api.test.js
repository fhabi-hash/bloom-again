// Run: npm test   (uses Node's built-in test runner and an in-memory SQLite database)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSqliteStore } from '../server/store-sqlite.js';
import { createCore } from '../shared/core.js';
import { triage, validateReading, HOUR, DAY } from '../shared/logic.js';

let t = Date.parse('2026-11-30T23:40:00');
const fresh = () => createCore(createSqliteStore(':memory:'), () => t);
const ok = (r) => { assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };

test('scenario: 2 pads in an hour with HR 104 and BP 98/62 is "get care now" (UR1)', () => {
  const h = fresh();
  const c = ok(h('POST', '/api/checkins', { symptoms: { bleeding: true, cramps: true }, pads: 2, pain: 7 }));
  assert.equal(c.level, 'get_care');
  assert.match(c.result.reasons[0], /2 pads soaked/);
});

test('a red flag is never shown as safe, whatever the other answers', () => {
  const vitals = { hr: { value: '72' }, bp: { value: '115/75' }, temp: { value: '101.2' } };
  assert.equal(triage({ symptoms: {}, pads: 0 }, vitals, { usual_hr: 72 }).level, 'get_care');
  assert.equal(triage({ symptoms: { bleeding: true }, pads: 5 }, { hr: { value: '70' } }, { usual_hr: 72 }).level, 'get_care');
  assert.equal(triage({ symptoms: { dizziness: true }, dizziness: 8 }, {}, { usual_hr: 72 }).level, 'get_care');
});

test('mild bleeding with normal vitals is "wait and re-check", and re-check "worse" escalates', () => {
  const h = fresh();
  ok(h('POST', '/api/watch/sync', { preset: 'normal' }));
  const c = ok(h('POST', '/api/checkins', { symptoms: { bleeding: true }, pads: 1 }));
  assert.equal(c.level, 'watch');
  assert.ok(c.recheck_at > t);
  const r = ok(h('POST', `/api/checkins/${c.id}/recheck`, { answer: 'worse' }));
  assert.equal(r.level, 'get_care');
});

test('old watch readings are flagged and the result says so (C3)', () => {
  const h = fresh();
  t += 3 * HOUR;
  const s = ok(h('GET', '/api/state'));
  assert.equal(s.vitals.hr.stale, true);
  const c = ok(h('POST', '/api/checkins', { symptoms: { cramps: true }, pain: 3 }));
  assert.ok(c.result.notes.some((n) => /Measure again/.test(n)));
  t -= 3 * HOUR;
});

test('reading validation rejects impossible values and keeps the watch value (C4)', () => {
  assert.equal(validateReading('bp', '60/90').ok, false);
  assert.equal(validateReading('bp', '90/120').ok, false);
  assert.equal(validateReading('hr', '-5').ok, false);
  assert.equal(validateReading('temp', '80').ok, false);
  assert.equal(validateReading('bp', '112/72').ok, true);
  const h = fresh();
  assert.equal(h('POST', '/api/vitals', { kind: 'bp', value: '300/20' }).status, 422);
  const v = ok(h('POST', '/api/vitals', { kind: 'bp', value: '112/72' })).vitals;
  assert.equal(v.bp.value, '112/72');
  assert.equal(v.bp.source, 'user');
  assert.equal(v.bp.watch_value, '98/62');
  const back = ok(h('DELETE', '/api/vitals/override/bp')).vitals;
  assert.equal(back.bp.value, '98/62');
});

test('taking a dose can be undone (C6)', () => {
  const h = fresh();
  const m = ok(h('GET', '/api/medicines'));
  const d = m.today[0];
  ok(h('POST', `/api/doses/${d.id}/undo`));
  ok(h('POST', `/api/doses/${d.id}/take`));
  assert.ok(ok(h('GET', '/api/medicines')).today.find((x) => x.id === d.id).taken_at);
  ok(h('POST', `/api/doses/${d.id}/undo`));
  assert.equal(ok(h('GET', '/api/medicines')).today.find((x) => x.id === d.id).taken_at, null);
});

test('adding a medicine validates each field', () => {
  const h = fresh();
  const bad = h('POST', '/api/medicines', { name: '', dose: '', times: [] });
  assert.equal(bad.status, 422);
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['dose', 'name', 'times']);
  ok(h('POST', '/api/medicines', { name: 'Vitamin D', dose: '1 tablet', times: ['08:00'] }));
});

test('a third low mood in two weeks surfaces Specialist Connect (proposal scenario 2)', () => {
  const h = fresh();
  assert.equal(ok(h('GET', '/api/state')).home.pattern.suggest_support, false);
  const r = ok(h('POST', '/api/moods', { mood: 2, settled: 7, energy: 2 }));
  assert.equal(r.pattern.suggest_support, true);
  assert.deepEqual(r.suggestions.first.map((a) => a.id), ['breathe', 'music']); // low energy → low effort first
});

test('clinic share hides mood by default, expires after 7 days, and can be stopped (C9, DG5)', () => {
  const h = fresh();
  const s = ok(h('POST', '/api/shares', { kind: 'clinic' }));
  const view = ok(h('GET', `/api/clinic/${s.token}`));
  assert.equal(view.summary.mood, undefined);
  assert.ok(view.summary.bleeding && view.summary.vitals);
  t += 7 * DAY + 1;
  assert.equal(h('GET', `/api/clinic/${s.token}`).status, 410);
  t -= 7 * DAY + 1;
  const s2 = ok(h('POST', '/api/shares', { kind: 'link' }));
  ok(h('DELETE', `/api/shares/${s2.id}`));
  assert.equal(h('GET', `/api/clinic/${s2.token}`).status, 410);
});

test('delete all my data removes every record', () => {
  const h = fresh();
  ok(h('POST', '/api/journal', { text: 'private' }));
  ok(h('DELETE', '/api/data'));
  assert.equal(ok(h('GET', '/api/journal')).entries.length, 0);
  assert.equal(ok(h('GET', '/api/journey')).items.length, 0);
});

test('PIN lock accepts only 4 digits and is never returned to the app', () => {
  const h = fresh();
  assert.equal(h('PATCH', '/api/profile', { pin: '12' }).status, 400);
  const p = ok(h('PATCH', '/api/profile', { pin: '2468' })).profile;
  assert.equal(p.has_pin, true); assert.equal(p.pin, undefined);
  assert.equal(ok(h('POST', '/api/lock/verify', { pin: '1111' })).ok, false);
  assert.equal(ok(h('POST', '/api/lock/verify', { pin: '2468' })).ok, true);
});
