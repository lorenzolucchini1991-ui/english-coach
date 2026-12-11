import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeStorage } from './helpers.mjs';
import { SCHEMA_VERSION, STATE_KEY, defaultState, migrate, initStore, getState, update, subscribe,
  exportBackup, importBackup, uid, bumpStreak } from '../../js/store.js';

test('default state has the agreed shape', () => {
  const s = defaultState();
  assert.equal(s.v, SCHEMA_VERSION);
  assert.equal(s.profile.book, 'essential');
  assert.deepEqual(s.settings, { model: '', voice: 'en-GB', rate: 1, obsidianFolder: 'English', vaultName: '', explainLang: 'auto' });
  for (const k of ['errors', 'vocab', 'tests', 'sessions', 'journal', 'readings']) assert.deepEqual(s[k], []);
  assert.deepEqual(s.topics, {});
  assert.equal(s.current, null);
  assert.deepEqual(s.streak, { last: null, count: 0 });
});

test('migrate keeps data and fills missing fields', () => {
  const s = migrate({ v: 1, errors: [{ id: 'x' }], profile: { level: 'B1' }, extra: 5 });
  assert.equal(s.errors[0].id, 'x');
  assert.equal(s.profile.level, 'B1');
  assert.equal(s.profile.book, 'essential');
  assert.equal(s.settings.voice, 'en-GB');
  assert.deepEqual(s.vocab, []);
  assert.equal(s.extra, 5);
});

test('migrate drops any api key', () => {
  assert.equal(migrate({ settings: { apiKey: 'k' } }).settings.apiKey, undefined);
});

test('migrate survives garbage', () => {
  assert.deepEqual(migrate(null), defaultState());
  assert.deepEqual(migrate({ errors: 'nope' }).errors, []);
});

test('update persists and notifies; reload reads it', () => {
  const st = fakeStorage();
  initStore(st);
  let seen = 0;
  const off = subscribe(() => seen++);
  update(d => { d.profile.level = 'A2'; });
  off();
  update(d => { d.profile.level = 'B1'; });
  assert.equal(seen, 1);
  assert.equal(JSON.parse(st.getItem(STATE_KEY)).profile.level, 'B1');
  initStore(st);
  assert.equal(getState().profile.level, 'B1');
  assert.ok(getState().savedAt);
});

test('corrupt stored state falls back to default', () => {
  initStore(fakeStorage({ [STATE_KEY]: '{oops' }));
  assert.equal(getState().v, SCHEMA_VERSION);
});

test('export never contains the API key', () => {
  const st = fakeStorage({ 'ec.apiKey': 'SECRET-KEY-123' });
  initStore(st);
  update(d => { d.settings.apiKey = 'SECRET-KEY-123'; });
  const txt = exportBackup(getState());
  assert.ok(!txt.includes('SECRET-KEY-123'));
  assert.equal(JSON.parse(txt).app, 'english-coach');
});

test('import rejects invalid backups', () => {
  assert.throws(() => importBackup('nope'), /Backup non valido/);
  assert.throws(() => importBackup('{"app":"other"}'), /Backup non valido/);
});

test('export then import round-trips', () => {
  initStore(fakeStorage());
  update(d => { d.errors.push({ id: 'e1', wrong: 'a', correct: 'b' }); d.profile.level = 'B2'; });
  const back = importBackup(exportBackup(getState()));
  const { savedAt: a, app, ...x } = back;
  const { savedAt: b, ...y } = getState();
  assert.deepEqual(x, y);
});

test('uid gives distinct ids', () => {
  assert.notEqual(uid(), uid());
});

test('bumpStreak', () => {
  const s = defaultState();
  bumpStreak(s, '2026-12-10');
  assert.deepEqual(s.streak, { last: '2026-12-10', count: 1 });
  bumpStreak(s, '2026-12-10');
  assert.equal(s.streak.count, 1);
  bumpStreak(s, '2026-12-11');
  assert.equal(s.streak.count, 2);
  bumpStreak(s, '2026-12-14');
  assert.deepEqual(s.streak, { last: '2026-12-14', count: 1 });
});
