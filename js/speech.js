// Sintesi vocale (l'app legge l'inglese). Il riconoscimento vocale si aggiunge nella tappa 9.
import { getState } from './store.js';

export const canSpeak = () => 'speechSynthesis' in globalThis && typeof globalThis.SpeechSynthesisUtterance === 'function';

export function speak(text, { rate } = {}) {
  if (!canSpeak() || !text) return false;
  const s = getState().settings;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = s.voice || 'en-GB';
  u.rate = rate ?? s.rate ?? 1;
  const voices = speechSynthesis.getVoices();
  u.voice = voices.find(v => v.lang === u.lang && /natural|google|neural/i.test(v.name)) || voices.find(v => v.lang === u.lang) || voices.find(v => v.lang?.startsWith('en')) || null;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
  return true;
}
