import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, BOOKS, GRAMMAR, VOCAB_THEMES, ERROR_KINDS, SCENARIOS, READING_THEMES,
  topicById, topicsOfBook, bookForLevel, levelIndex, nextTopic, compactTopicList } from '../../js/syllabus.js';

test('grammar ids are unique', () => {
  const ids = GRAMMAR.map(t => t.id);
  assert.equal(new Set(ids).size, ids.length);
});
test('every topic has a known book and level', () => {
  const books = BOOKS.map(b => b.id);
  for (const t of GRAMMAR) {
    assert.ok(books.includes(t.book), t.id);
    assert.ok(LEVELS.includes(t.level), t.id);
    assert.ok(t.title.length > 3, t.id);
  }
});
test('book sizes meet minimums', () => {
  assert.ok(topicsOfBook('essential').length >= 55);
  assert.ok(topicsOfBook('grammar').length >= 50);
  assert.ok(topicsOfBook('advanced').length >= 30);
});
test('levels never decrease inside a book', () => {
  for (const b of BOOKS) {
    const lv = topicsOfBook(b.id).map(t => levelIndex(t.level));
    for (let i = 1; i < lv.length; i++) assert.ok(lv[i] >= lv[i - 1], `${b.id} at ${i}`);
  }
});
test('vocab themes, scenarios and reading themes exist', () => {
  assert.ok(VOCAB_THEMES.length >= 40);
  assert.equal(new Set(VOCAB_THEMES.map(v => v.id)).size, VOCAB_THEMES.length);
  assert.ok(SCENARIOS.length >= 8);
  assert.ok(SCENARIOS.some(s => s.id === 'free'));
  assert.ok(READING_THEMES.length >= 8);
});
test('error kinds are exactly the agreed list', () => {
  assert.deepEqual(ERROR_KINDS.map(k => k.id),
    ['calque', 'false-friend', 'word-order', 'preposition', 'tense', 'article', 'spelling', 'vocabulary', 'listening', 'other']);
});
test('bookForLevel maps levels to books', () => {
  assert.equal(bookForLevel('A1'), 'essential');
  assert.equal(bookForLevel('A2'), 'essential');
  assert.equal(bookForLevel('B1'), 'grammar');
  assert.equal(bookForLevel('B2'), 'grammar');
  assert.equal(bookForLevel('C1'), 'advanced');
  assert.equal(bookForLevel('C2'), 'advanced');
});
test('nextTopic skips done and known topics', () => {
  assert.equal(nextTopic({ e01: { status: 'done' } }, 'essential').id, 'e02');
  assert.equal(nextTopic({ e01: { status: 'known' }, e02: { status: 'doing' } }, 'essential').id, 'e02');
  const all = Object.fromEntries(topicsOfBook('advanced').map(t => [t.id, { status: 'done' }]));
  assert.equal(nextTopic(all, 'advanced'), null);
});
test('topicById and compactTopicList', () => {
  assert.equal(topicById('e01').book, 'essential');
  assert.equal(topicById('zzz'), undefined);
  const list = compactTopicList();
  assert.ok(list.split('\n').length === GRAMMAR.length);
  assert.ok(list.startsWith('e01: '));
});
