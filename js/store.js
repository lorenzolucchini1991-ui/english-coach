// Stato dell'app: un unico oggetto JSON versionato in localStorage.
// La chiave Gemini NON sta qui (vedi gemini.js): non finisce mai nei backup.

export const SCHEMA_VERSION = 1;
export const STATE_KEY = 'ec.state';

export function defaultState() {
  return {
    v: SCHEMA_VERSION,
    savedAt: null,
    profile: { level: null, placedAt: null, book: 'essential', lastLevelTestAt: null },
    settings: { model: '', voice: 'en-GB', rate: 1, obsidianFolder: 'English', vaultName: '', explainLang: 'auto' },
    topics: {},
    errors: [],
    vocab: [],
    tests: [],
    sessions: [],
    journal: [],
    readings: [],
    current: null,
    streak: { last: null, count: 0 },
  };
}

const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

function fill(def, got) {
  if (Array.isArray(def)) return Array.isArray(got) ? got : def;
  if (isObj(def)) {
    const out = isObj(got) ? { ...got } : {};
    for (const k of Object.keys(def)) out[k] = fill(def[k], isObj(got) ? got[k] : undefined);
    return out;
  }
  if (def === null) return got === undefined ? null : got;
  return got === undefined || typeof got !== typeof def ? def : got;
}

export function migrate(obj) {
  const s = fill(defaultState(), isObj(obj) ? obj : {});
  if (!isObj(s.topics)) s.topics = {};
  delete s.settings.apiKey;
  delete s.app;
  s.v = SCHEMA_VERSION;
  return s;
}

let storage = null;
let state = defaultState();
const listeners = new Set();

export function initStore(st = globalThis.localStorage) {
  storage = st;
  let raw = null;
  try { raw = storage?.getItem(STATE_KEY); } catch { raw = null; }
  try { state = migrate(raw ? JSON.parse(raw) : null); } catch { state = defaultState(); }
  return state;
}

export const getState = () => state;

export function replaceState(next) {
  state = migrate(next);
  persist();
  return state;
}

function persist() {
  state.savedAt = new Date().toISOString();
  try { storage?.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) { console.warn('Salvataggio non riuscito', e); }
  for (const fn of [...listeners]) fn(state);
}

export function update(fn) {
  const draft = structuredClone(state);
  fn(draft);
  state = migrate(draft);
  persist();
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function exportBackup(s) {
  const copy = structuredClone(s);
  if (copy.settings) delete copy.settings.apiKey;
  return JSON.stringify({ app: 'english-coach', ...copy }, null, 2);
}

export function importBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error('Backup non valido'); }
  if (!isObj(obj) || obj.app !== 'english-coach') throw new Error('Backup non valido');
  return migrate(obj);
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const dayNum = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5;

export function bumpStreak(s, today) {
  const last = s.streak.last;
  if (last === today) return s;
  s.streak.count = last && dayNum(today) - dayNum(last) === 1 ? s.streak.count + 1 : 1;
  s.streak.last = today;
  return s;
}
