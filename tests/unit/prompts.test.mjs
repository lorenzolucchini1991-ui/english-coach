import test from 'node:test';
import assert from 'node:assert/strict';
import { p, levelFromPlacement } from '../../js/prompts.js';

test('exercises validator drops broken items and coerces ids', () => {
  const spec = p.exercises({ topics: ['e23'], level: 'A2', count: 3, focus: [{ id: 'err1', wrong: 'I have seen him yesterday', correct: 'I saw him yesterday' }] });
  assert.match(spec.prompt, /A2/);
  assert.match(spec.prompt, /I have seen him yesterday/);
  assert.match(spec.prompt, /err1/);
  const out = spec.validate({ items: [
    { type: 'mc', prompt: 'x', options: ['a', 'b'], answer: 'c' },
    { type: 'mc', prompt: 'y', options: ['a', 'b'], answer: 'b', topic: 'zzz', errRef: 'err1' },
    { type: 'gap', prompt: 'z ___' },
    { type: 'weird', prompt: 'w', answer: 'q', topic: 'e23' },
  ] });
  assert.equal(out.items.length, 2);
  assert.equal(out.items[0].topic, null);
  assert.equal(out.items[0].errRef, 'err1');
  assert.equal(out.items[1].type, 'open');
  assert.equal(out.items[1].topic, 'e23');
  assert.ok(out.items.every(i => i.id));
});

test('judge validator tolerates empty answers and unknown kinds', () => {
  const spec = p.judge({ items: [{ id: 'a', prompt: 'x', answer: 'y', given: 'z' }], level: 'B1' });
  assert.deepEqual(spec.validate({}), { results: [] });
  const r = spec.validate({ results: [{ id: 'a', ok: 'false', kind: 'banana', topic: 'g04' }] }).results[0];
  assert.equal(r.ok, false);
  assert.equal(r.kind, 'other');
  assert.equal(r.topic, 'g04');
});

test('explain follows the language choice', () => {
  assert.match(p.explain({ topic: 'e23', level: 'C1', lang: 'it' }).system, /italiano/i);
  assert.match(p.explain({ topic: 'e23', level: 'C1', lang: 'en' }).system, /in English/);
  const v = p.explain({ topic: 'e23', level: 'A2', lang: 'it' }).validate({ summary: 's' });
  assert.deepEqual(v.examples, []);
  assert.deepEqual(v.mistakes, []);
});

test('every builder returns system, prompt and validate', () => {
  const args = { topic: 'e23', topics: ['e23'], level: 'B1', items: [], focus: [], text: 't', sentences: ['s'], unit: '12',
    theme: 'Viaggi', known: [], word: 'w', dir: 'it-en', pairs: [], words: [], line: 'l', scenario: 'bar', history: [], context: 'c' };
  for (const name of ['placement', 'exercises', 'judge', 'explain', 'bookCheck', 'teachBack', 'vocabLesson', 'defineWord', 'defineWords',
    'translation', 'checkTranslation', 'microReading', 'dictation', 'filmLine', 'chatTurn', 'chatReview', 'correctText']) {
    const s = p[name](args);
    assert.equal(typeof s.system, 'string', name);
    assert.equal(typeof s.prompt, 'string', name);
    assert.equal(typeof s.validate({}), 'object', name);
  }
});

test('teachBack and correctText clamp scores', () => {
  assert.equal(p.teachBack({ topic: 'e23', level: 'B1', text: 'x' }).validate({ score: 14 }).score, 10);
  assert.equal(p.correctText({ text: 'x', level: 'B1' }).validate({ score: -3 }).score, 0);
});

test('levelFromPlacement', () => {
  const items = ['A1', 'A1', 'A2', 'A2', 'B1', 'B1', 'B1', 'B1', 'B1', 'B2', 'B2', 'C1', 'C1'].map((level, i) => ({ id: String(i), level }));
  const all = items.map(i => ({ id: i.id, ok: true }));
  assert.equal(levelFromPlacement(items, all), 'C1');
  const toA2 = items.map(i => ({ id: i.id, ok: ['A1', 'A2'].includes(i.level) || ['4', '5'].includes(i.id) }));
  assert.equal(levelFromPlacement(items, toA2), 'A2');
  assert.equal(levelFromPlacement(items, []), 'A1');
});

test('duplicate item ids from Gemini are made unique', () => {
  const out = p.exercises({ topics: [], level: 'B1' }).validate({ items: [
    { id: '1', type: 'gap', prompt: 'a ___', answer: 'x' },
    { id: '1', type: 'gap', prompt: 'b ___', answer: 'y' },
  ] });
  assert.equal(out.items.length, 2);
  assert.notEqual(out.items[0].id, out.items[1].id);
});

test('defineWords asks for all the words in one call and drops empty entries', () => {
  const spec = p.defineWords({ words: ['harpoon', 'reluctant'], level: 'B1' });
  assert.match(spec.prompt, /harpoon/);
  assert.match(spec.prompt, /reluctant/);
  assert.deepEqual(spec.validate({ words: [{ en: 'harpoon', it: 'arpione' }, { it: 'x' }] }).words.map(w => w.en), ['harpoon']);
  assert.deepEqual(spec.validate({}).words, []);
});

test('exercise items carry a known error kind', () => {
  const spec = p.exercises({ topics: ['e23'], level: 'B1' });
  assert.match(spec.prompt, /"kind"/);
  const out = spec.validate({ items: [
    { id: '1', type: 'mc', prompt: 'a', options: ['x', 'y'], answer: 'y', kind: 'preposition' },
    { id: '2', type: 'gap', prompt: 'b', answer: 'z', kind: 'nonsense' },
  ] });
  assert.deepEqual(out.items.map(i => i.kind), ['preposition', 'other']);
});
