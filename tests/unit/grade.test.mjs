import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, checkLocal, wordDiff, diffScore } from '../../js/grade.js';

test('normalize folds case, quotes, spaces and final punctuation', () => {
  assert.equal(normalize('  I’ve  BEEN there. '), "i've been there");
  assert.equal(normalize('“Hi!”'), '"hi!"');
  assert.equal(normalize('Yes?!'), 'yes');
  assert.equal(normalize(null), '');
});

const gap = { id: '1', type: 'gap', prompt: 'She ___ to Paris.', answer: 'has been', accept: ["'s been"] };

test('gap: equivalent spellings are accepted locally', () => {
  assert.equal(checkLocal(gap, 'Has  been.'), true);
  assert.equal(checkLocal(gap, '’s been'), true);
});
test('gap: a mismatch is never marked wrong locally', () => {
  assert.equal(checkLocal(gap, 'was'), null);
});
test('empty answers are wrong', () => {
  assert.equal(checkLocal(gap, '   '), false);
});
test('multiple choice is graded locally', () => {
  const mc = { id: '2', type: 'mc', options: ['a', 'b'], answer: 'b' };
  assert.equal(checkLocal(mc, 'b'), true);
  assert.equal(checkLocal(mc, 'a'), false);
});
test('open answers always go to the judge', () => {
  assert.equal(checkLocal({ id: '3', type: 'open', answer: 'x' }, 'x'), null);
});

test('wordDiff marks missing and wrong words', () => {
  const d = wordDiff('I have never been to London.', 'i have been to london');
  assert.deepEqual(d.map(x => [x.word, x.ok]), [['I', true], ['have', true], ['never', false], ['been', true], ['to', true], ['London.', true]]);
  assert.equal(diffScore(d), 5 / 6);
  assert.equal(diffScore(wordDiff('Hello there', 'hello there')), 1);
});
