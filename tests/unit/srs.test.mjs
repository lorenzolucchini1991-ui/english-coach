import test from 'node:test';
import assert from 'node:assert/strict';
import { ERROR_INTERVALS, VOCAB_INTERVALS, localDate, addDays, recordError, reviewError, dueErrors,
  focusErrors, newCard, reviewCard, dueCards } from '../../js/srs.js';

const T = '2026-12-11';
const base = { topic: 'e23', kind: 'tense', wrong: 'I have seen him yesterday', correct: 'I saw him yesterday', why: 'yesterday → past simple', source: 'quiz' };

test('intervals are the agreed ones', () => {
  assert.deepEqual(ERROR_INTERVALS, [1, 3, 7, 14, 30]);
  assert.deepEqual(VOCAB_INTERVALS, [0, 1, 3, 7, 16]);
});
test('dates', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-28', 3), '2026-03-31');
  assert.equal(localDate(new Date(2026, 0, 5, 23, 30)), '2026-01-05');
});
test('recordError creates then merges duplicates', () => {
  let e = recordError([], base, T);
  assert.equal(e.length, 1);
  assert.equal(e[0].count, 1);
  assert.equal(e[0].due, '2026-12-12');
  e[0].box = 3; e[0].winDays = ['2026-12-01'];
  e = recordError(e, { ...base, wrong: 'I have seen him yesterday.', correct: 'i saw him yesterday' }, T);
  assert.equal(e.length, 1);
  assert.equal(e[0].count, 2);
  assert.equal(e[0].box, 0);
  assert.deepEqual(e[0].winDays, []);
  assert.equal(e[0].mastered, false);
});
test('reviewError: three wins on distinct days master it', () => {
  let [e] = recordError([], base, T);
  e = reviewError(e, true, '2026-12-12');
  assert.equal(e.box, 1); assert.equal(e.due, '2026-12-15');
  e = reviewError(e, true, '2026-12-12');
  assert.deepEqual(e.winDays, ['2026-12-12']);
  assert.equal(e.mastered, false);
  e = reviewError(e, true, '2026-12-15');
  e = reviewError(e, true, '2026-12-22');
  assert.equal(e.mastered, true);
});
test('reviewError: a miss resets', () => {
  let [e] = recordError([], base, T);
  e = reviewError(e, true, '2026-12-12');
  e = reviewError(e, false, '2026-12-15');
  assert.equal(e.box, 0); assert.deepEqual(e.winDays, []); assert.equal(e.count, 2); assert.equal(e.due, '2026-12-16');
});
test('dueErrors and focusErrors ordering', () => {
  const errs = [
    { id: 'a', due: '2026-12-10', count: 1, last: '2026-12-01', mastered: false },
    { id: 'b', due: '2026-12-10', count: 4, last: '2026-12-02', mastered: false },
    { id: 'c', due: '2026-12-09', count: 1, last: '2026-12-03', mastered: false },
    { id: 'd', due: '2026-12-20', count: 9, last: '2026-12-04', mastered: false },
    { id: 'e', due: '2026-12-01', count: 9, last: '2026-12-05', mastered: true },
  ];
  assert.deepEqual(dueErrors(errs, T).map(x => x.id), ['c', 'b', 'a']);
  assert.deepEqual(focusErrors(errs, 3).map(x => x.id), ['d', 'b', 'c']);
});
test('vocab cards move through Leitner boxes', () => {
  let c = newCard({ en: 'eventually', it: 'alla fine' }, T);
  assert.equal(c.box, 0); assert.equal(c.due, T); assert.ok(c.id);
  c = reviewCard(c, true, T);
  assert.equal(c.box, 1); assert.equal(c.due, '2026-12-12');
  c = reviewCard(c, true, '2026-12-12');
  assert.equal(c.box, 2); assert.equal(c.due, '2026-12-15');
  c = reviewCard(c, false, '2026-12-15');
  assert.equal(c.box, 0); assert.equal(c.due, '2026-12-15');
  assert.equal(dueCards([c, { ...c, id: 'z', due: '2027-01-01' }], '2026-12-15').length, 1);
});
