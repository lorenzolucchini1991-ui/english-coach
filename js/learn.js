// Azioni di dominio condivise dalle viste: registrare risultati, errori e parole.
import { update, getState } from './store.js';
import { localDate, recordError, reviewError, newCard } from './srs.js';
import { fillGap } from './ui.js';
import { normalize } from './grade.js';

export function topicState(d, id) {
  d.topics[id] ||= { status: 'todo', unit: '', right: 0, total: 0, lastAt: null, explanation: null };
  return d.topics[id];
}

// Registra i risultati di un quiz: statistiche per argomento, ripasso degli errori collegati, nuovi errori.
export function applyResults(results, source = 'quiz') {
  const today = localDate();
  let newErrors = 0;
  update(d => {
    for (const r of results) {
      const ok = r.ok || r.disputed;
      const topic = r.topic || r.item?.topic || null;
      if (topic) {
        const t = topicState(d, topic);
        t.total++; if (ok) t.right++; t.lastAt = today;
      }
      const ref = r.item?.errRef;
      const idx = ref ? d.errors.findIndex(e => e.id === ref) : -1;
      if (idx >= 0) { d.errors[idx] = reviewError(d.errors[idx], ok, today); continue; }
      if (ok || !r.given) continue;
      const it = r.item || {};
      const isSentence = it.type === 'gap' || it.type === 'mc';
      d.errors = recordError(d.errors, {
        topic, kind: r.kind || 'other',
        wrong: isSentence ? fillGap(it.prompt, r.given) : r.given,
        correct: isSentence ? fillGap(it.prompt, r.corrected || it.answer) : r.corrected,
        why: r.why || it.why || '', source,
      }, today);
      newErrors++;
    }
  });
  return newErrors;
}

// Errori già nel formato {wrong, correct, why, kind, topic} (testi, conversazioni, traduzioni).
export function addErrors(rows, source) {
  const today = localDate();
  update(d => { for (const e of rows) d.errors = recordError(d.errors, { ...e, source }, today); });
  return rows.length;
}

export function hasCard(en) {
  const n = normalize(en);
  return getState().vocab.some(c => normalize(c.en) === n);
}

export function addCards(words, source) {
  const today = localDate();
  let added = 0;
  update(d => {
    for (const w of words) {
      if (!w?.en || d.vocab.some(c => normalize(c.en) === normalize(w.en))) continue;
      d.vocab.push(newCard({ en: w.en, it: w.it || '', pos: w.pos || '', ipa: w.ipa || '', example: w.example || '', source }, today));
      added++;
    }
  });
  return added;
}

export const level = () => getState().profile.level || 'B1';
