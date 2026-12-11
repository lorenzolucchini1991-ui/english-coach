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

// Riconoscimento vocale (Chrome, Edge, Chrome Android). Restituisce una funzione per fermarlo, o null.
export const canListen = () => !!(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition);

export function listen({ lang, onText, onEnd, onError } = {}) {
  const Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!Rec) return null;
  const rec = new Rec();
  rec.lang = lang || getState().settings.voice || 'en-GB';
  rec.interimResults = true;
  rec.continuous = true;
  let finalText = '';
  rec.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript + ' '; else interim += r[0].transcript;
    }
    onText?.((finalText + interim).trim());
  };
  rec.onerror = e => onError?.(e.error === 'not-allowed' ? 'Il browser non ha il permesso di usare il microfono.' : 'Non ho sentito bene: riprova o scrivi.');
  rec.onend = () => onEnd?.(finalText.trim());
  try { rec.start(); } catch { return null; }
  return () => { try { rec.stop(); } catch { /* già fermo */ } };
}
