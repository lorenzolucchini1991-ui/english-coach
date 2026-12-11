import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeStorage } from './helpers.mjs';
import { DEFAULT_MODEL, FALLBACK_MODELS, setSleep, setStorage, setFetch, getKey, setKey, hasKey, ask, parseJSON, listModels, GeminiError } from '../../js/gemini.js';

const ok = obj => ({ ok: true, status: 200, json: async () => obj });
const reply = text => ok({ candidates: [{ content: { parts: [{ text }] } }] });
const fail = (status, body = {}) => ({ ok: false, status, json: async () => body });

setSleep(async () => {});
function withKey() { setStorage(fakeStorage({ 'ec.apiKey': 'KEY-1' })); }

test('no key rejects with nokey', async () => {
  setStorage(fakeStorage());
  assert.equal(hasKey(), false);
  await assert.rejects(ask({ system: 's', prompt: 'p' }), e => e instanceof GeminiError && e.code === 'nokey');
});

test('key goes in the header, never in the URL', async () => {
  withKey();
  let seen;
  setFetch(async (url, opt) => { seen = { url, opt }; return reply('{"a":1}'); });
  assert.deepEqual(await ask({ system: 's', prompt: 'p' }), { a: 1 });
  assert.ok(!seen.url.includes('KEY-1'));
  assert.equal(seen.opt.headers['x-goog-api-key'], 'KEY-1');
  assert.ok(seen.url.endsWith(`/models/${DEFAULT_MODEL}:generateContent`));
  const body = JSON.parse(seen.opt.body);
  assert.equal(body.generationConfig.responseMimeType, 'application/json');
  assert.equal(body.systemInstruction.parts[0].text, 's');
});

test('setKey / getKey', () => {
  setStorage(fakeStorage());
  setKey('  abc  ');
  assert.equal(getKey(), 'abc');
});

test('http errors map to Italian error codes', async () => {
  withKey();
  for (const [res, code] of [
    [fail(429, { error: { status: 'RESOURCE_EXHAUSTED' } }), 'quota'],
    [fail(400, { error: { message: 'API key not valid', details: [{ reason: 'API_KEY_INVALID' }] } }), 'badkey'],
    [fail(403), 'badkey'],
    [fail(404), 'model'],
  ]) {
    setFetch(async () => res);
    await assert.rejects(ask({ system: 's', prompt: 'p' }), e => e.code === code && /\w/.test(e.message));
  }
  setFetch(async () => { throw new TypeError('Failed to fetch'); });
  await assert.rejects(ask({ system: 's', prompt: 'p' }), e => e.code === 'network');
});

test('quota message is in Italian', () => {
  assert.match(new GeminiError('quota').message, /limite gratuito/);
});

test('fenced JSON and surrounding prose are parsed', () => {
  assert.deepEqual(parseJSON('```json\n{"x":[1,2]}\n```'), { x: [1, 2] });
  assert.deepEqual(parseJSON('Ecco: {"y":"a}b"} fine'), { y: 'a}b' });
  assert.throws(() => parseJSON('niente'), e => e.code === 'badjson');
});

test('garbage once is retried; garbage twice fails', async () => {
  withKey();
  let n = 0;
  setFetch(async () => (++n === 1 ? reply('oops') : reply('{"ok":true}')));
  assert.deepEqual(await ask({ system: 's', prompt: 'p' }), { ok: true });
  assert.equal(n, 2);
  setFetch(async () => reply('oops'));
  await assert.rejects(ask({ system: 's', prompt: 'p' }), e => e.code === 'badjson');
});

test('thought parts are ignored', async () => {
  withKey();
  setFetch(async () => ok({ candidates: [{ content: { parts: [{ text: 'thinking {', thought: true }, { text: '{"z":2}' }] } }] }));
  assert.deepEqual(await ask({ system: 's', prompt: 'p' }), { z: 2 });
});

test('listModels keeps generateContent models, flash first', async () => {
  withKey();
  setFetch(async () => ok({ models: [
    { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] },
    { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
  ] }));
  assert.deepEqual(await listModels(), ['gemini-2.5-flash', 'gemini-2.5-pro']);
});

test('an overloaded model (503) is retried and then answers', async () => {
  withKey();
  let n = 0;
  setFetch(async () => (++n === 1 ? fail(503, { error: { status: 'UNAVAILABLE' } }) : reply('{"a":1}')));
  assert.deepEqual(await ask({ system: 's', prompt: 'p' }), { a: 1 });
  assert.equal(n, 2);
});

test('a model that stays overloaded or is gone falls back to another model', async () => {
  withKey();
  for (const status of [503, 404]) {
    const urls = [];
    setFetch(async url => { urls.push(url); return url.includes(`/${DEFAULT_MODEL}:`) ? fail(status) : reply('{"ok":true}'); });
    assert.deepEqual(await ask({ system: 's', prompt: 'p' }), { ok: true });
    assert.ok(urls.at(-1).includes(`/models/${FALLBACK_MODELS[0]}:`), urls.at(-1));
  }
});

test('when every model is overloaded the error says so, after a few calls only', async () => {
  withKey();
  let n = 0;
  setFetch(async () => { n++; return fail(503, { error: { status: 'UNAVAILABLE' } }); });
  await assert.rejects(ask({ system: 's', prompt: 'p' }), e => e.code === 'busy' && /sovraccaric/i.test(e.message));
  assert.ok(n <= 3 * (1 + FALLBACK_MODELS.length), `troppe chiamate: ${n}`);
});

test('listModels hides models that cannot write text', async () => {
  withKey();
  setFetch(async () => ok({ models: ['gemini-2.5-flash', 'gemini-2.5-flash-preview-tts', 'gemini-3-pro-image', 'gemini-nano-banana-3', 'gemma-3-27b-it', 'gemini-robotics-er-2-preview', 'gemini-3.5-transcribe', 'gemini-3.8-flash']
    .map(n => ({ name: 'models/' + n, supportedGenerationMethods: ['generateContent'] })) }));
  assert.deepEqual(await listModels(), ['gemini-2.5-flash', 'gemini-3.8-flash']);
});

test('a model whose free quota is used up (429) falls back to another model', async () => {
  withKey();
  const urls = [];
  setFetch(async url => { urls.push(url); return url.includes(`/${DEFAULT_MODEL}:`) ? fail(429, { error: { status: 'RESOURCE_EXHAUSTED' } }) : reply('{"ok":true}'); });
  assert.deepEqual(await ask({ system: 's', prompt: 'p' }), { ok: true });
  assert.equal(urls.filter(u => u.includes(`/${DEFAULT_MODEL}:`)).length, 1, 'niente nuovi tentativi sullo stesso modello senza quota');
});

test('when every model is out of quota the quota message is shown', async () => {
  withKey();
  let n = 0;
  setFetch(async () => { n++; return fail(429, { error: { status: 'RESOURCE_EXHAUSTED' } }); });
  await assert.rejects(ask({ system: 's', prompt: 'p' }), e => e.code === 'quota');
  assert.equal(n, 1 + FALLBACK_MODELS.length);
});
