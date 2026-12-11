import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNotes, safeName, uriFor, cell } from '../../js/obsidian.js';
import { defaultState } from '../../js/store.js';

function sample() {
  const s = defaultState();
  s.profile.level = 'B1';
  s.topics = { e23: { status: 'doing', unit: '14', right: 3, total: 4, explanation: { summary: 'Collega passato e presente.', rules: ['have + participio'], examples: [{ en: "I've eaten.", it: 'Ho mangiato.' }], mistakes: [] } }, e01: { status: 'known' } };
  s.errors = [
    { id: 'a', topic: 'e23', kind: 'tense', wrong: 'I have seen him | yesterday', correct: 'I saw him yesterday', why: 'tempo\ndefinito', count: 2, due: '2026-12-12', mastered: false, winDays: [] },
    { id: 'b', topic: null, kind: 'false-friend', wrong: 'actually', correct: 'currently', why: 'falso amico', count: 1, due: '2026-12-20', mastered: true, winDays: [] },
  ];
  s.vocab = [{ id: 'c', en: 'eventually', it: 'alla fine', pos: 'adv', ipa: '', example: 'Eventually he left.', box: 1, due: '2026-12-12' }];
  s.sessions = [{ date: '2026-12-10', warmup: { score: 7, total: 10 }, topicId: 'e23', activity: 'dictation', reviewed: 5, newErrors: 1 }, { date: '2026-12-10', warmup: null, topicId: null, activity: null, reviewed: 0, newErrors: 0 }];
  s.journal = [{ date: '2026-12-09', book: 'The Lost Key', chapter: '2', words: ['harbour'], summary: 'x', score: 7 }];
  return s;
}

test('buildNotes produces the agreed files', () => {
  const n = buildNotes(sample(), 'English');
  const paths = Object.keys(n).sort();
  assert.deepEqual(paths, [
    'English/Errori.md', 'English/Grammatica/Present perfect (I have done).md', 'English/Letture.md', 'English/Progressi.md',
    'English/Sessioni/2026-12-10.md', 'English/Vocabolario.md', 'English/english-coach-backup.json',
  ].sort());
});

test('notes never contain the api key', () => {
  const s = sample();
  s.settings.apiKey = 'SECRET-KEY-XYZ';
  for (const txt of Object.values(buildNotes(s))) assert.ok(!txt.includes('SECRET-KEY-XYZ'));
});

test('errors note escapes table cells, links topics and separates mastered', () => {
  const t = buildNotes(sample())['English/Errori.md'];
  assert.match(t, /I have seen him \\\| yesterday/);
  assert.match(t, /tempo definito/);
  assert.match(t, /\[\[Grammatica\/Present perfect \(I have done\)\|Present perfect \(I have done\)\]\]/);
  const mastered = t.indexOf('## Superati');
  assert.ok(mastered > 0 && t.indexOf('actually') > mastered);
  assert.match(t, /^---\ntags: \[english\]/);
});

test('sessions on the same day share one note', () => {
  const t = buildNotes(sample())['English/Sessioni/2026-12-10.md'];
  assert.equal((t.match(/## Sessione/g) || []).length, 2);
});

test('helpers', () => {
  assert.equal(safeName('a/b:c?'), 'a b c');
  assert.equal(cell('a|b\nc'), 'a\\|b c');
  const u = uriFor('My Vault', 'English/Errori.md', 'riga 1\nriga 2');
  assert.ok(u.startsWith('obsidian://new?vault=My%20Vault&file=English%2FErrori&content=riga%201%0Ariga%202'));
  assert.ok(u.endsWith('&overwrite=true'));
});
