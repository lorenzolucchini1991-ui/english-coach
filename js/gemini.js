// Client minimo per l'API Gemini, chiamata direttamente dal browser con la chiave dello studente.
import { getState } from './store.js';

export const DEFAULT_MODEL = 'gemini-2.5-flash';
const API = 'https://generativelanguage.googleapis.com/v1beta';
const KEY = 'ec.apiKey';

let storage = globalThis.localStorage;
let fetcher = (...a) => globalThis.fetch(...a);
export const setStorage = st => { storage = st; };
export const setFetch = fn => { fetcher = fn; };

export function getKey() {
  try { return (storage?.getItem(KEY) || '').trim(); } catch { return ''; }
}
export function setKey(k) {
  try { k ? storage.setItem(KEY, String(k).trim()) : storage.removeItem(KEY); } catch { /* storage non disponibile */ }
}
export const hasKey = () => !!getKey();

const MESSAGES = {
  nokey: 'Manca la chiave Gemini: aggiungila nelle Impostazioni.',
  badkey: 'La chiave Gemini non è valida.',
  quota: 'Hai raggiunto il limite gratuito di Gemini per ora. Riprova tra qualche minuto (o domani se è il limite giornaliero).',
  network: 'Connessione assente o instabile. Le tue risposte restano qui: riprova.',
  model: 'Il modello scelto non è disponibile: scegline un altro nelle Impostazioni.',
  badjson: 'Gemini ha risposto in modo incomprensibile. Riprova.',
};

export class GeminiError extends Error {
  constructor(code, detail = '') {
    super(MESSAGES[code] || MESSAGES.badjson);
    this.name = 'GeminiError';
    this.code = code;
    this.detail = detail;
  }
}

export function parseJSON(text) {
  const t = String(text ?? '').replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  try { return JSON.parse(t); } catch { /* prova a estrarre */ }
  const start = t.indexOf('{');
  if (start >= 0) {
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < t.length; i++) {
      const c = t[i];
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        try { return JSON.parse(t.slice(start, i + 1)); } catch { break; }
      }
    }
  }
  throw new GeminiError('badjson', t.slice(0, 200));
}

const model = () => getState()?.settings?.model || DEFAULT_MODEL;

async function call(path, init) {
  const key = getKey();
  if (!key) throw new GeminiError('nokey');
  let res;
  try {
    res = await fetcher(`${API}/${path}`, { ...init, headers: { 'content-type': 'application/json', 'x-goog-api-key': key, ...(init?.headers || {}) } });
  } catch (e) {
    throw new GeminiError('network', String(e?.message || e));
  }
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  if (!res.ok) {
    const err = body?.error || {};
    const reasons = JSON.stringify(err.details || '') + ' ' + (err.message || '');
    if (res.status === 429 || err.status === 'RESOURCE_EXHAUSTED') throw new GeminiError('quota');
    if (res.status === 401 || res.status === 403 || /API_KEY_INVALID|API key not valid/i.test(reasons)) throw new GeminiError('badkey');
    if (res.status === 404) throw new GeminiError('model');
    if (res.status >= 500) throw new GeminiError('network', `HTTP ${res.status}`);
    throw new GeminiError('badjson', err.message || `HTTP ${res.status}`);
  }
  return body;
}

async function generate({ system, prompt, temperature, image }) {
  const parts = [{ text: prompt }];
  if (image) parts.push({ inline_data: { mime_type: image.mimeType, data: image.data } });
  const body = await call(`models/${model()}:generateContent`, {
    method: 'POST',
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts }],
      generationConfig: { temperature, responseMimeType: 'application/json' },
    }),
  });
  const cand = body?.candidates?.[0];
  return (cand?.content?.parts || []).filter(x => !x.thought && typeof x.text === 'string').map(x => x.text).join('');
}

export async function ask({ system, prompt, temperature = 0.7, image } = {}) {
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await generate({ system, prompt, temperature, image });
    try { return parseJSON(text); } catch (e) { last = e; }
  }
  throw last;
}

export async function listModels() {
  const body = await call('models?pageSize=200', { method: 'GET' });
  const names = (body?.models || [])
    .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map(m => String(m.name).replace(/^models\//, ''));
  return names.sort((a, b) => (/flash/.test(b) - /flash/.test(a)) || a.localeCompare(b));
}

export async function testKey(key) {
  const prev = getKey();
  setKey(key);
  try {
    await ask({ system: 'Reply with JSON only.', prompt: 'Return {"ok":true}', temperature: 0 });
    return true;
  } catch (e) {
    setKey(prev);
    throw e;
  }
}
