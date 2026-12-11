// Ripasso dilazionato: errori (1-3-7-14-30 giorni) e schede di vocabolario (Leitner).
import { uid } from './store.js';
import { normalize } from './grade.js';

export const ERROR_INTERVALS = [1, 3, 7, 14, 30];
export const VOCAB_INTERVALS = [0, 1, 3, 7, 16];

const pad = n => String(n).padStart(2, '0');
export const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + n, 12));
}

const sameError = (a, b) => normalize(a.wrong) === normalize(b.wrong) && normalize(a.correct) === normalize(b.correct);

export function recordError(errors, { topic = null, kind = 'other', wrong, correct, why = '', source = '' }, today) {
  const list = errors.map(e => ({ ...e }));
  const hit = list.find(e => sameError(e, { wrong, correct }));
  if (hit) {
    Object.assign(hit, { count: (hit.count || 1) + 1, box: 0, winDays: [], mastered: false, due: addDays(today, 1), last: today });
    if (why) hit.why = why;
    return list;
  }
  list.push({ id: uid(), topic, kind, wrong, correct, why, count: 1, first: today, last: today, due: addDays(today, 1), box: 0, winDays: [], mastered: false, source });
  return list;
}

export function reviewError(err, ok, today) {
  const e = { ...err, winDays: [...(err.winDays || [])] };
  if (ok) {
    if (!e.winDays.includes(today)) e.winDays.push(today);
    e.box = Math.min((e.box || 0) + 1, ERROR_INTERVALS.length - 1);
    e.due = addDays(today, ERROR_INTERVALS[e.box]);
    e.mastered = e.winDays.length >= 3;
  } else {
    Object.assign(e, { box: 0, winDays: [], count: (e.count || 1) + 1, due: addDays(today, 1), mastered: false, last: today });
  }
  return e;
}

export const dueErrors = (errors, today, limit = 10) =>
  errors.filter(e => !e.mastered && e.due <= today)
    .sort((a, b) => a.due.localeCompare(b.due) || b.count - a.count)
    .slice(0, limit);

export const focusErrors = (errors, limit = 8) =>
  errors.filter(e => !e.mastered)
    .sort((a, b) => b.count - a.count || String(b.last).localeCompare(String(a.last)))
    .slice(0, limit);

export function newCard(fields, today) {
  return { id: uid(), en: '', it: '', pos: '', ipa: '', example: '', source: '', ...fields, box: 0, due: today, added: today };
}

export function reviewCard(card, knew, today) {
  const box = knew ? Math.min(card.box + 1, VOCAB_INTERVALS.length - 1) : 0;
  return { ...card, box, due: knew ? addDays(today, VOCAB_INTERVALS[box]) : today };
}

export const dueCards = (cards, today) => cards.filter(c => c.due <= today);
