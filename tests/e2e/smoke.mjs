// Test end-to-end: avvia un server statico, apre Chromium e simula Gemini.
// Uso: node tests/e2e/smoke.mjs [filtro]
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { installMock } from './mock-gemini.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 8765 + Math.floor(Math.random() * 500);
const URL = `http://127.0.0.1:${PORT}/`;
const filter = process.argv[2] || '';

const tests = [];
const t = (name, fn) => tests.push({ name, fn });

// ---------- helpers ----------
const TODAY = (() => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; })();
function baseState(extra = {}) {
  return { v: 1, profile: { level: 'B1', placedAt: TODAY, book: 'grammar', lastLevelTestAt: TODAY }, ...extra };
}
async function open(browser, { state, key = 'TEST-KEY', hash = '', width = 1280, height = 900, init } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g/.test(m.text())) errors.push(m.text()); });
  await page.addInitScript(([s, k]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    if (k) localStorage.setItem('ec.apiKey', k);
    if (s) localStorage.setItem('ec.state', JSON.stringify(s));
  }, [state || null, key]);
  if (init) await page.addInitScript(init);
  const mock = await installMock(page);
  await page.goto(URL + (hash ? '#' + hash : ''));
  await page.waitForSelector('main[data-ready]');
  return { ctx, page, errors, mock };
}
const stateOf = page => page.evaluate(() => JSON.parse(localStorage.getItem('ec.state')));
async function noOverflow(page) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(w <= 1, `overflow orizzontale di ${w}px`);
}
const QUIZ = `
  const ui = await import('/js/ui.js');
  const host = document.querySelector('main');
  host.innerHTML = '<div id="qz"></div>';
  window.__done = null;
  ui.quiz(host.querySelector('#qz'), [
    { id: 'a', type: 'gap', prompt: 'I ___ him yesterday.', answer: 'saw', why: 'past', topic: 'e26' },
    { id: 'b', type: 'mc', prompt: 'Pick', options: ['x', 'y'], answer: 'y', why: 'y!', topic: 'e26', kind: 'vocabulary' },
    { id: 'c', type: 'gap', prompt: 'She ___ there.', answer: 'has been', why: 'pp', topic: 'e23' },
  ], { level: 'B1', onDone: r => { window.__done = r; } });
`;

// ---------- Task 5: shell e quiz ----------
t('first run shows the welcome screen', async b => {
  const { page, errors } = await open(b, { key: '', state: null });
  await page.getByRole('heading', { name: /Benvenut/ }).waitFor();
  assert.deepEqual(errors, []);
});

t('with key and level the app opens on Oggi', async b => {
  const { page, errors } = await open(b, { state: baseState() });
  await page.getByRole('heading', { name: /Oggi/ }).first().waitFor();
  assert.deepEqual(errors, []);
});

for (const [w, h] of [[1280, 900], [390, 844]]) {
  t(`every nav view renders at ${w}px`, async b => {
    const { page, errors } = await open(b, { state: baseState(), width: w, height: h });
    for (const v of ['today', 'grammar', 'vocab', 'practice', 'talk', 'errors', 'progress', 'settings']) {
      await page.click(`nav a[href="#${v}"]:visible`);
      await page.waitForFunction(v => document.querySelector('main').dataset.view === v, v);
      await page.waitForTimeout(150);
      await noOverflow(page);
    }
    assert.deepEqual(errors, []);
  });
}

t('no horizontal overflow at 360px', async b => {
  const { page } = await open(b, { state: baseState(), width: 360, height: 740 });
  await noOverflow(page);
});

t('quiz grades locally and with the judge, then reports results', async b => {
  const { page, errors, mock } = await open(b, { state: baseState() });
  await page.evaluate(`(async () => { ${QUIZ} })()`);
  await page.fill('[data-id="a"] input', 'have seen');
  await page.click('[data-id="b"] button:has-text("x")');
  await page.fill('[data-id="c"] input', 'Has  been.');
  await page.click('button:has-text("Correggi")');
  await page.waitForSelector('.quiz.graded');
  assert.equal(mock.calls.length, 1, 'una sola chiamata al giudice');
  assert.match(await page.textContent('[data-id="a"]'), /Qui serve un altro tempo verbale/);
  assert.match(await page.textContent('.quiz-score'), /1\s*\/\s*3/);
  await page.click('[data-id="b"] button:has-text("Gemini ha sbagliato")');
  assert.match(await page.textContent('.quiz-score'), /2\s*\/\s*3/);
  await page.click('button:has-text("Continua")');
  const done = await page.evaluate(() => window.__done);
  assert.equal(done.length, 3);
  assert.equal(done.find(r => r.item.id === 'b').disputed, true);
  assert.equal(done.find(r => r.item.id === 'b').kind, 'vocabulary', 'il tipo di errore arriva dall’esercizio');
  assert.deepEqual(errors, []);
});

t('quota error keeps the typed answers', async b => {
  const { page, mock } = await open(b, { state: baseState() });
  await page.evaluate(`(async () => { ${QUIZ} })()`);
  await page.fill('[data-id="a"] input', 'have seen');
  await page.click('[data-id="b"] button:has-text("y")');
  await page.fill('[data-id="c"] input', 'has been');
  mock.failNext.push(429, 429, 429, 429); // tutti i modelli senza quota
  await page.click('button:has-text("Correggi")');
  await page.getByText(/limite gratuito/).waitFor();
  assert.equal(await page.inputValue('[data-id="a"] input'), 'have seen');
  await page.click('button:has-text("Riprova")');
  await page.waitForSelector('.quiz.graded');
});

t('garbage JSON twice shows a clear message', async b => {
  const { page, mock } = await open(b, { state: baseState() });
  await page.evaluate(`(async () => { ${QUIZ} })()`);
  await page.fill('[data-id="a"] input', 'have seen');
  mock.garbage = 2;
  await page.click('button:has-text("Correggi")');
  await page.getByText(/incomprensibile/).waitFor();
});

// ---------- Task 6: benvenuto e test di livello ----------
async function answerPlacement(page, rightUpTo) {
  for (let i = 1; i <= 25; i++) await page.click(`[data-id="${i}"] button:has-text("${i <= rightUpTo ? 'right' : 'wrong'}")`);
}
t('onboarding: key, placement and writing set level and book', async b => {
  const { page, errors } = await open(b, { key: '', state: null });
  await page.fill('#key', 'MY-NEW-KEY');
  await page.click('button:has-text("Prova chiave")');
  await page.click('button:has-text("Inizia il test")');
  await page.waitForSelector('.quiz');
  await answerPlacement(page, 15);
  await page.click('button:has-text("Correggi")');
  await page.click('button:has-text("Continua")');
  const boxes = page.locator('textarea.wr');
  for (let i = 0; i < 3; i++) await boxes.nth(i).fill('I have gone to London last year.');
  await page.click('button:has-text("Correggi i testi")');
  await page.getByText('I went to London last year').first().waitFor();
  await page.click('button:has-text("Vedi il risultato")');
  await page.getByText(/Intermedio/).first().waitFor();
  await page.click('button:has-text("Inizia")');
  await page.getByRole('heading', { name: /Oggi/ }).first().waitFor();
  const s = await stateOf(page);
  assert.equal(s.profile.level, 'B1');
  assert.equal(s.profile.book, 'grammar');
  assert.equal(s.topics.e01.status, 'known');
  assert.equal(s.topics.g01, undefined);
  assert.equal(s.tests.at(-1).kind, 'placement');
  assert.equal(s.tests.at(-1).score, 15);
  assert.equal(s.errors.length, 1, 'errore dai testi scritti');
  assert.equal(await page.evaluate(() => localStorage.getItem('ec.apiKey')), 'MY-NEW-KEY');
  assert.ok(!JSON.stringify(s).includes('MY-NEW-KEY'));
  assert.deepEqual(errors, []);
});

t('onboarding: skip the test and choose a level', async b => {
  const { page } = await open(b, { key: 'K', state: null });
  await page.click('button:has-text("Salta")');
  await page.selectOption('#lvl', 'A2');
  await page.click('button:has-text("Conferma")');
  await page.getByRole('heading', { name: /Oggi/ }).first().waitFor();
  const s = await stateOf(page);
  assert.equal(s.profile.level, 'A2');
  assert.equal(s.profile.book, 'essential');
  assert.equal(s.topics.e01.status, 'known');
  assert.notEqual(s.topics.e30?.status, 'known');
});

t('bad key shows an error and stays', async b => {
  const { page, mock } = await open(b, { key: '', state: null });
  mock.failNext.push(403);
  await page.fill('#key', 'WRONG');
  await page.click('button:has-text("Prova chiave")');
  await page.getByText(/non è valida/).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('ec.apiKey')), null);
});

t('monthly level test updates level without touching topics', async b => {
  const { page } = await open(b, { state: baseState({ topics: { g01: { status: 'done', unit: '', right: 0, total: 0 } } }), hash: 'welcome/level' });
  await page.click('button:has-text("Inizia il test")');
  await page.waitForSelector('.quiz');
  await answerPlacement(page, 20);
  await page.click('button:has-text("Correggi")');
  await page.click('button:has-text("Continua")');
  await page.click('button:has-text("Salta questa parte")');
  await page.getByText(/B2/).first().waitFor();
  await page.click('button:has-text("Inizia")');
  const s = await stateOf(page);
  assert.equal(s.profile.level, 'B2');
  assert.equal(s.profile.book, 'grammar');
  assert.equal(s.topics.g01.status, 'done');
  assert.equal(s.tests.at(-1).kind, 'level');
});

// ---------- Task 7: grammatica ----------
t('grammar list opens a topic and marks it in progress', async b => {
  const { page, errors } = await open(b, { state: baseState(), hash: 'grammar' });
  await page.getByRole('tab', { name: /English Grammar in Use/ }).waitFor();
  await page.click('a[href="#topic/g04"]');
  await page.waitForFunction(() => location.hash === '#topic/g04');
  await page.getByText('Il present perfect collega').waitFor();
  assert.equal((await stateOf(page)).topics.g04.status, 'doing');
  await page.click('nav a[href="#grammar"]');
  await page.getByRole('tab', { name: /Essential/ }).click();
  await page.waitForSelector('a[href="#topic/e01"]');
  assert.deepEqual(errors, []);
});

t('topic explanation is cached', async b => {
  const { page, mock } = await open(b, { state: baseState(), hash: 'topic/e23' });
  await page.getByText('Il present perfect collega').waitFor();
  assert.match(await page.innerHTML('main'), /<strong>have\/has<\/strong>/);
  const n = mock.calls.length;
  await page.click('nav a[href="#today"]');
  await page.evaluate(() => { location.hash = '#topic/e23'; });
  await page.getByText('Il present perfect collega').waitFor();
  assert.equal(mock.calls.length, n);
});

t('topic exercises update topic stats', async b => {
  const { page } = await open(b, { state: baseState(), hash: 'topic/e23' });
  await page.getByRole('tab', { name: 'Esercizi', exact: true }).click();
  await page.click('button:has-text("Nuovi esercizi")');
  await page.waitForSelector('.quiz');
  await page.fill('[data-id="1"] input', 'saw');
  await page.click('[data-id="2"] button:has-text("has lived")');
  await page.fill('[data-id="3"] textarea', "I've never seen it.");
  await page.click('button:has-text("Correggi")');
  await page.waitForSelector('.quiz.graded');
  assert.match(await page.textContent('.quiz-score'), /3\s*\/\s*3/);
  await page.click('button:has-text("Continua")');
  const s = await stateOf(page);
  assert.equal(s.topics.e23.total, 3);
  assert.equal(s.errors.length, 0);
});

t('book exercises are checked line by line and errors saved', async b => {
  const { page } = await open(b, { state: baseState(), hash: 'topic/e26' });
  await page.getByRole('tab', { name: /libro/ }).click();
  await page.fill('#unit', '19');
  await page.fill('#lines', 'She has lived here since 2010.\nI have seen him yesterday.\n\nWe went home.');
  await page.click('button:has-text("Correggi le frasi")');
  await page.getByText('I saw him yesterday.').waitFor();
  const s = await stateOf(page);
  assert.equal(s.topics.e26.unit, '19');
  assert.equal(s.errors.length, 1);
  assert.equal(s.errors[0].source, 'book');
  assert.equal(s.errors[0].correct, 'I saw him yesterday.');
});

t('teach-back stores a score', async b => {
  const { page } = await open(b, { state: baseState(), hash: 'topic/e23' });
  await page.getByRole('tab', { name: /Spiegalo tu/ }).click();
  await page.fill('#teach', 'Il present perfect si usa per esperienze senza tempo preciso...');
  await page.click('button:has-text("Valuta la spiegazione")');
  await page.getByText('Buona spiegazione.').waitFor();
  const s = await stateOf(page);
  assert.equal(s.topics.e23.teach[0].score, 7);
});

// ---------- Task 8: archivio errori ----------
const mkErr = (id, count, extra = {}) => ({ id, topic: 'e26', kind: 'tense', wrong: `wrong ${id}`, correct: `right ${id}`, why: `why ${id}`, count, first: TODAY, last: TODAY, due: TODAY, box: 0, winDays: [], mastered: false, source: 'quiz', ...extra });
t('targeted practice reviews the linked errors', async b => {
  const errs = [mkErr('err1', 3), mkErr('err2', 2), mkErr('err3', 1, { kind: 'preposition' }), mkErr('old', 5, { mastered: true })];
  const { page, errors } = await open(b, { state: baseState({ errors: errs }), hash: 'errors' });
  await page.getByText('wrong err1').waitFor();
  assert.match(await page.textContent('main'), /Calco|Tempo verbale/);
  await page.click('button:has-text("Esercizi mirati")');
  await page.waitForSelector('.quiz');
  await page.fill('[data-id="1"] input', 'saw');
  await page.click('[data-id="2"] button:has-text("has lived")');
  await page.fill('[data-id="3"] textarea', "I've never seen it.");
  await page.click('button:has-text("Correggi")');
  await page.waitForSelector('.quiz.graded');
  await page.click('button:has-text("Continua")');
  await page.locator(".alert.info", { hasText: /ripasso registrato/i }).waitFor();
  const s = await stateOf(page);
  for (const id of ['err1', 'err2', 'err3']) {
    const e = s.errors.find(x => x.id === id);
    assert.deepEqual(e.winDays, [TODAY], id);
    assert.ok(e.due > TODAY, id);
  }
  assert.deepEqual(errors, []);
});

t('an error can be deleted and filters work', async b => {
  const errs = [mkErr('err1', 3), mkErr('err2', 2, { kind: 'preposition' }), mkErr('old', 5, { mastered: true })];
  const { page } = await open(b, { state: baseState({ errors: errs }), hash: 'errors' });
  await page.getByText('wrong err1').waitFor();
  assert.equal(await page.getByText('wrong old').count(), 0, 'i superati non si vedono di default');
  await page.selectOption('#fkind', 'preposition');
  assert.equal(await page.getByText('wrong err1').count(), 0);
  await page.selectOption('#fstate', 'mastered');
  await page.selectOption('#fkind', '');
  await page.getByText('wrong old').waitFor();
  await page.selectOption('#fstate', 'active');
  await page.click('li[data-id="err1"] button:has-text("Elimina")');
  await page.click('.modal button:has-text("Elimina")');
  await page.waitForFunction(() => !document.querySelector('li[data-id="err1"]'));
  const s = await stateOf(page);
  assert.deepEqual(s.errors.map(e => e.id).sort(), ['err2', 'old']);
});

t('errors page shows an empty state', async b => {
  const { page, errors } = await open(b, { state: baseState(), hash: 'errors' });
  await page.getByText(/Nessun errore/).waitFor();
  assert.deepEqual(errors, []);
});

// ---------- Task 9: vocabolario e voce ----------
const mkCard = (id, en, extra = {}) => ({ id, en, it: `it-${en}`, pos: 'noun', ipa: '', example: `An ${en}.`, box: 0, due: TODAY, added: TODAY, source: 'manual', ...extra });
t('add a word to the deck with Gemini', async b => {
  const { page, errors } = await open(b, { state: baseState(), hash: 'vocab' });
  await page.getByRole('tab', { name: 'Mazzo' }).click();
  await page.fill('#newword', 'eventually');
  await page.click('button:has-text("Aggiungi")');
  await page.getByText('alla fine').first().waitFor();
  const s = await stateOf(page);
  assert.equal(s.vocab.length, 1);
  assert.equal(s.vocab[0].en, 'eventually');
  assert.equal(s.vocab[0].due, TODAY);
  assert.deepEqual(errors, []);
});

t('review a due card', async b => {
  const { page } = await open(b, { state: baseState({ vocab: [mkCard('c1', 'apple'), mkCard('c2', 'pear', { due: '2999-01-01' })] }), hash: 'vocab' });
  await page.getByText('apple').first().waitFor();
  await page.click('button:has-text("Mostra")');
  await page.getByText('it-apple').waitFor();
  await page.click('button:text-is("Sapevo")');
  await page.getByText(/Ripasso finito/).waitFor();
  const s = await stateOf(page);
  assert.equal(s.vocab.find(c => c.id === 'c1').box, 1);
  assert.equal(s.vocab.find(c => c.id === 'c2').box, 0);
});

t('theme lesson adds chosen words', async b => {
  const { page } = await open(b, { state: baseState(), hash: 'vocab' });
  await page.getByRole('tab', { name: 'Temi' }).click();
  await page.click('[data-theme="v14"]');
  await page.getByText('boarding pass').first().waitFor();
  await page.uncheck('input[data-w="1"]');
  await page.click('button:has-text("Aggiungi al mazzo")');
  await page.waitForSelector('.quiz');
  const s = await stateOf(page);
  assert.deepEqual(s.vocab.map(c => c.en), ['boarding pass']);
  assert.equal(s.vocab[0].source, 'theme');
});

t('without speech support the app degrades quietly', async b => {
  const { page, errors } = await open(b, {
    state: baseState({ vocab: [mkCard('c1', 'apple')] }), hash: 'vocab',
    init: () => { delete window.speechSynthesis; delete window.SpeechSynthesisUtterance; delete window.SpeechRecognition; delete window.webkitSpeechRecognition; },
  });
  await page.getByText('apple').first().waitFor();
  assert.equal(await page.locator('.say').first().isVisible().catch(() => false), false);
  assert.deepEqual(errors, []);
});

// ---------- Task 10: attività, conversazione, sessione ----------
const NO_SPEECH = () => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; };
async function warmup(page) {
  await page.click('button:has-text("Inizia il test")');
  await page.waitForSelector('.quiz');
  await page.fill('[data-id="1"] input', 'saw');
  await page.click('[data-id="2"] button:has-text("has lived")');
  await page.fill('[data-id="3"] textarea', "I've never seen it.");
  await page.click('button:has-text("Correggi")');
  await page.waitForSelector('.quiz.graded');
  await page.click('button:has-text("Continua")');
}
t('a full daily session is recorded', async b => {
  const st = baseState({ errors: [mkErr('err1', 2, { due: '2000-01-01' })], vocab: [mkCard('c1', 'apple')] });
  const { page, errors } = await open(b, { state: st, hash: 'today' });
  await page.click('a:has-text("Inizia la sessione")');
  await warmup(page);
  await page.waitForSelector('.steps li.now:has-text("Grammatica")');
  await page.click('button:has-text("Salta")');
  await page.click('button:has-text("Mostra")');
  await page.click('button:text-is("Sapevo")');
  await page.click('button:has-text("Continua")');
  await page.waitForSelector('.steps li.now:has-text("Attività")');
  await page.selectOption('#activity', 'dictation');
  await page.waitForSelector('input.dict');
  await page.locator('input.dict').nth(0).fill("I'm going out tonight");
  await page.locator('input.dict').nth(1).fill('She has been to London');
  await page.click('button:has-text("Controlla")');
  await page.click('button:has-text("Continua")');
  await page.waitForSelector('.steps li.now:has-text("Riepilogo")');
  await page.click('button:has-text("Concludi la sessione")');
  await page.getByRole('heading', { name: /Oggi/ }).first().waitFor();
  const s = await stateOf(page);
  assert.equal(s.sessions.length, 1);
  assert.equal(s.sessions[0].warmup.total, 3);
  assert.equal(s.sessions[0].reviewed, 1);
  assert.equal(s.streak.count, 1);
  assert.equal(s.tests.at(-1).kind, 'warmup');
  assert.equal(s.current, null);
  assert.ok(s.errors.some(e => e.kind === 'listening'), 'errore di ascolto dal dettato');
  assert.deepEqual(s.errors.find(e => e.id === 'err1').winDays, [TODAY]);
  assert.match(await page.textContent('main'), /completata/);
  assert.deepEqual(errors, []);
});

t('a session resumes after reload', async b => {
  const { page } = await open(b, { state: baseState(), hash: 'session' });
  await warmup(page);
  await page.waitForSelector('.steps li.now:has-text("Grammatica")');
  await page.reload();
  await page.waitForSelector('main[data-ready]');
  await page.evaluate(() => { location.hash = '#today'; });
  await page.click('a:has-text("Riprendi la sessione")');
  await page.waitForSelector('.steps li.now:has-text("Grammatica")');
});

t('translation records mistakes', async b => {
  const { page, errors } = await open(b, { state: baseState(), hash: 'practice/translation' });
  await page.click('button:has-text("Nuovo testo")');
  await page.waitForSelector('textarea.tr');
  await page.locator('textarea.tr').nth(0).fill('Yesterday I have gone to the cinema.');
  await page.locator('textarea.tr').nth(1).fill('The film was beautiful.');
  await page.click('button:has-text("Correggi")');
  await page.getByText('Yesterday I went to the cinema.').first().waitFor();
  const s = await stateOf(page);
  assert.equal(s.errors.length, 1);
  assert.equal(s.errors[0].source, 'translation');
  assert.deepEqual(errors, []);
});

t('micro-reading highlights deck words and saves the reading', async b => {
  const { page, errors } = await open(b, { state: baseState({ vocab: [mkCard('c1', 'eventually')] }), hash: 'practice/reading' });
  await page.click('button:has-text("Nuova lettura")');
  await page.waitForSelector('.reading mark');
  assert.equal((await page.textContent('.reading mark')).toLowerCase(), 'eventually');
  await page.click('.reading .w:text-is("taxi.")');
  await page.getByText('alla fine').first().waitFor();
  await page.click('button:has-text("Aggiungi al mazzo")');
  await page.click('[data-id="1"] button:has-text("the train")');
  await page.click('button:has-text("Correggi")');
  await page.click('button:has-text("Continua")');
  const s = await stateOf(page);
  assert.equal(s.readings.length, 1);
  assert.equal(s.vocab.length, 2);
  assert.deepEqual(errors, []);
});

t('film line explained and words added', async b => {
  const { page } = await open(b, { state: baseState(), hash: 'practice/film' });
  await page.fill('#line', 'Dude, just chill out.');
  await page.click('button:has-text("Spiega")');
  await page.getByText('Calmati, amico.').waitFor();
  await page.click('button[data-add="0"]');
  assert.equal((await stateOf(page)).vocab[0].en, 'chill out');
});

t('reading journal corrects the summary and saves words', async b => {
  const { page, mock } = await open(b, { state: baseState(), hash: 'practice/journal' });
  await page.fill('#book', 'The Old Man and the Sea');
  await page.fill('#chapter', '1');
  await page.fill('#words', 'harpoon, reluctant, to sail');
  await page.fill('#summary', 'I have gone to London last year.');
  await page.click('button:has-text("Salva e correggi")');
  await page.getByText('I went to London last year.').first().waitFor();
  assert.ok(mock.calls.length <= 2, `una chiamata per il riassunto e una per le parole, non ${mock.calls.length}`);
  const s = await stateOf(page);
  assert.equal(s.journal.length, 1);
  assert.equal(s.journal[0].book, 'The Old Man and the Sea');
  assert.equal(s.errors.length, 1);
  assert.deepEqual(s.vocab.map(v => v.en), ['harpoon', 'reluctant', 'to sail']);
});

t('conversation works by typing when there is no microphone', async b => {
  const { page, errors } = await open(b, { state: baseState(), hash: 'talk', init: NO_SPEECH });
  await page.click('[data-scenario="bar"]');
  await page.getByText('Hi! What can I get you?').waitFor();
  assert.equal(await page.locator('.mic').count(), 0);
  await page.fill('#say', 'I want a beer please');
  await page.click('button:has-text("Invia")');
  await page.waitForFunction(() => document.querySelectorAll('.bubble').length >= 3);
  await page.click('button:has-text("Fine e correzioni")');
  await page.getByText("I'd like a beer, please").first().waitFor();
  const s = await stateOf(page);
  assert.equal(s.errors.length, 1);
  assert.equal(s.errors[0].source, 'talk');
  assert.deepEqual(errors, []);
});

t('today shows the monthly level test reminder', async b => {
  const st = baseState();
  st.profile.lastLevelTestAt = '2026-01-01';
  const { page } = await open(b, { state: st, hash: 'today' });
  await page.click('a[href="#welcome/level"]');
  await page.getByRole('heading', { name: /Test di livello del mese/ }).waitFor();
});

// ---------- Task 11: progressi, impostazioni, Obsidian ----------
t('without folder access Obsidian falls back to links', async b => {
  const { page, errors } = await open(b, { state: baseState({ errors: [mkErr('err1', 1)] }), hash: 'settings', init: () => { delete window.showDirectoryPicker; } });
  await page.fill('#vault', 'Il mio vault');
  await page.dispatchEvent('#vault', 'change');
  await page.waitForSelector('a[href^="obsidian://new?vault=Il%20mio%20vault&file=English%2FErrori"]');
  assert.equal(await page.locator('#connect').count(), 0);
  assert.equal((await stateOf(page)).settings.vaultName, 'Il mio vault');
  assert.deepEqual(errors, []);
});

t('backup export then import restores data', async b => {
  const { page } = await open(b, { state: baseState({ errors: [mkErr('err1', 1)] }), hash: 'settings' });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Esporta backup")')]);
  const text = await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8');
  assert.ok(!text.includes('TEST-KEY'));
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('ec.state')); s.errors = []; localStorage.setItem('ec.state', JSON.stringify(s)); location.reload(); });
  await page.waitForSelector('main[data-ready]');
  assert.equal((await stateOf(page)).errors.length, 0);
  await page.setInputFiles('#import', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.click('.modal button:has-text("Importa")');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ec.state')).errors.length === 1);
});

t('an invalid backup is rejected and data is kept', async b => {
  const { page } = await open(b, { state: baseState({ errors: [mkErr('err1', 1)] }), hash: 'settings' });
  await page.setInputFiles('#import', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await page.getByText('Backup non valido').waitFor();
  assert.equal((await stateOf(page)).errors.length, 1);
});

t('settings change voice and model', async b => {
  const { page } = await open(b, { state: baseState(), hash: 'settings' });
  await page.selectOption('#voice', 'en-US');
  await page.click('button:has-text("Carica elenco")');
  await page.selectOption('#model', 'gemini-2.5-pro');
  const s = await stateOf(page);
  assert.equal(s.settings.voice, 'en-US');
  assert.equal(s.settings.model, 'gemini-2.5-pro');
});

t('progress page draws the chart on a phone', async b => {
  const tests = [3, 5, 8].map((score, i) => ({ date: `2026-12-0${i + 1}`, kind: 'warmup', score, total: 10 }));
  const st = baseState({ tests, errors: [mkErr('err1', 2)], vocab: [mkCard('c1', 'apple')], sessions: [{ date: TODAY, warmup: { score: 8, total: 10 }, reviewed: 1, newErrors: 0 }], topics: { g01: { status: 'done', right: 4, total: 5, unit: '' } } });
  const { page, errors } = await open(b, { state: st, hash: 'progress', width: 360, height: 740 });
  await page.waitForSelector('.fig svg polyline');
  await noOverflow(page);
  assert.match(await page.textContent('main'), /Tempo verbale/);
  assert.deepEqual(errors, []);
});

// ---------- Revisione finale ----------
t('re-entering a removed key keeps the existing level', async b => {
  const { page } = await open(b, { key: '', state: baseState() });
  await page.fill('#key', 'AGAIN');
  await page.click('button:has-text("Prova chiave")');
  await page.getByRole('heading', { name: /Oggi/ }).first().waitFor();
});

// ---------- Revisione indipendente ----------
// Vault finto in memoria: sostituisce showDirectoryPicker.
const FAKE_VAULT = seed => `
  (() => {
    const mkFile = (name, text = '') => { const f = { kind: 'file', name, text,
      async createWritable() { let buf = ''; return { write: async c => { buf += c; }, close: async () => { f.text = buf; } }; },
      async getFile() { return { text: async () => f.text }; } }; return f; };
    const mkDir = name => { const d = { kind: 'directory', name, entries: {},
      async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; },
      async getDirectoryHandle(n, o = {}) { if (!d.entries[n]) { if (!o.create) throw new DOMException('nf', 'NotFoundError'); d.entries[n] = mkDir(n); } return d.entries[n]; },
      async getFileHandle(n, o = {}) { if (!d.entries[n]) { if (!o.create) throw new DOMException('nf', 'NotFoundError'); d.entries[n] = mkFile(n); } return d.entries[n]; } }; return d; };
    const root = mkDir('Vault');
    const seed = ${JSON.stringify(seed)};
    if (seed) { const en = mkDir('English'); root.entries.English = en; en.entries['english-coach-backup.json'] = mkFile('english-coach-backup.json', seed); }
    window.__vault = root;
    window.showDirectoryPicker = async () => root;
  })();`;
const vaultBackup = page => page.evaluate(() => window.__vault.entries.English?.entries['english-coach-backup.json']?.text ?? null);
const OLD_BACKUP = JSON.stringify({ app: 'english-coach', v: 1, savedAt: '2026-12-01T10:00:00Z', profile: { level: 'C1', book: 'advanced' }, errors: [] });

t('connecting a vault with a backup offers to load it and keeps it', async b => {
  const { page, errors } = await open(b, { state: baseState(), hash: 'settings', init: FAKE_VAULT(OLD_BACKUP) });
  await page.click('#connect');
  await page.locator('.modal').waitFor();
  assert.equal(await vaultBackup(page), OLD_BACKUP, 'il backup non va sovrascritto prima della scelta');
  await page.click('.modal button[data-v="1"]');
  await page.getByText('Dati caricati dal vault').first().waitFor();
  const s = await stateOf(page);
  assert.equal(s.profile.level, 'C1');
  assert.equal(JSON.parse(await vaultBackup(page)).profile.level, 'C1');
  assert.deepEqual(errors, []);
});

t('connecting a vault and declining the backup leaves it untouched', async b => {
  const { page } = await open(b, { state: baseState(), hash: 'settings', init: FAKE_VAULT(OLD_BACKUP) });
  await page.click('#connect');
  await page.click('.modal button[data-v="0"]');
  await page.locator('#sync').waitFor();
  assert.equal(await vaultBackup(page), OLD_BACKUP);
  assert.equal((await stateOf(page)).profile.level, 'B1');
});

t('connecting an empty vault writes the notes', async b => {
  const { page } = await open(b, { state: baseState(), hash: 'settings', init: FAKE_VAULT(null) });
  await page.click('#connect');
  await page.getByText('Cartella collegata e note scritte').first().waitFor();
  assert.equal(JSON.parse(await vaultBackup(page)).profile.level, 'B1');
});

// ---------- runner ----------
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', ROOT], { stdio: 'ignore' });
let failed = 0, passed = 0;
try {
  for (let i = 0; i < 50; i++) { try { await fetch(URL); break; } catch { await new Promise(r => setTimeout(r, 100)); } }
  const browser = await chromium.launch();
  for (const { name, fn } of tests.filter(x => x.name.includes(filter))) {
    try {
      await Promise.race([fn(browser), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 30s')), 30000))]);
      passed++; console.log('ok   ' + name);
    } catch (e) {
      failed++; console.log('FAIL ' + name + '\n     ' + String(e.message || e).split('\n').slice(0, 6).join('\n     '));
    }
    for (const c of browser.contexts()) await c.close();
  }
  await browser.close();
} finally {
  server.kill();
}
console.log(`\n# pass ${passed}\n# fail ${failed}`);
process.exit(failed ? 1 : 0);
