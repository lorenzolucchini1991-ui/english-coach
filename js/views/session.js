// Sessione giornaliera guidata: test d'ingresso → grammatica → vocabolario → attività → riepilogo.
import { h, quiz, run, toast } from '../ui.js';
import { getState, update, bumpStreak } from '../store.js';
import { p } from '../prompts.js';
import { nextTopic, topicById } from '../syllabus.js';
import { localDate, addDays, dueErrors, focusErrors } from '../srs.js';
import { applyResults, level } from '../learn.js';
import { reviewDeck } from './vocab.js';
import { runActivity, ACTIVITIES } from './practice.js';
import { conversation, teachPicker } from './talk.js';
import { go } from '../main.js';

const STEPS = ['Test d’ingresso', 'Grammatica', 'Vocabolario', 'Attività', 'Riepilogo'];
const ACTS = [
  ...ACTIVITIES.filter(a => a.id !== 'film').slice(0, 3),
  { id: 'talk', title: 'Conversazione' },
  { id: 'teach', title: 'Spiegalo tu' },
  ACTIVITIES.find(a => a.id === 'journal'),
  ACTIVITIES.find(a => a.id === 'film'),
];

const cur = () => getState().current;
const setCur = fn => update(d => { fn(d.current); });

function ensureSession() {
  const s = getState();
  const today = localDate();
  if (s.current && s.current.date === today) return;
  update(d => {
    d.current = {
      date: today, step: 0, warmup: null, topicId: nextTopic(d.topics, d.profile.book)?.id || null,
      activity: ACTS[d.sessions.length % 6].id, activityDone: false, reviewed: 0, startErrors: d.errors.length,
    };
  });
}

export function render(el) {
  ensureSession();
  const draw = () => {
    const c = cur();
    el.innerHTML = h`<h1>Sessione di oggi</h1>
      <ol class="steps">${STEPS.map((s, i) => h`<li class="${i === c.step ? 'now' : i < c.step ? 'done' : ''}">${i < c.step ? '✓ ' : ''}${s}</li>`)}</ol>
      <div id="body"></div>`;
    const body = el.querySelector('#body');
    [warmup, grammar, vocab, activity, summary][c.step](body, next);
  };
  const next = () => { setCur(c => { c.step = Math.min(c.step + 1, STEPS.length - 1); }); draw(); window.scrollTo(0, 0); };
  draw();
}

const skipBtn = h`<button class="btn ghost" id="skip" type="button">Salta questo passo</button>`;
const onSkip = (body, next) => body.querySelector('#skip')?.addEventListener('click', next);

function warmup(body, next) {
  const s = getState();
  const due = dueErrors(s.errors, localDate(), 4);
  body.innerHTML = h`<p class="lead">Dieci domande veloci: ${due.length ? `${due.length} errori da ripassare, ` : ''}gli ultimi argomenti studiati e qualche domanda del tuo livello.</p>
    <div class="row"><button class="btn" id="go" type="button">Inizia il test</button>${skipBtn}</div><div id="qz"></div>`;
  onSkip(body, next);
  body.querySelector('#go').addEventListener('click', async () => {
    const box = body.querySelector('#qz');
    body.querySelector('.row').remove();
    const recent = Object.entries(s.topics).filter(([, t]) => t.lastAt).sort((a, b) => b[1].lastAt.localeCompare(a[1].lastAt)).slice(0, 2).map(([id]) => id);
    const focus = due.length ? due : focusErrors(s.errors, 2);
    const out = await run(box, p.exercises({ level: level(), count: 10, focus, topics: recent }), 'Preparo il test d’ingresso…');
    quiz(box, out.items, {
      level: level(),
      onDone: results => {
        applyResults(results, 'warmup');
        const score = results.filter(r => r.ok || r.disputed).length;
        const today = localDate();
        update(d => {
          d.tests.push({ date: today, kind: 'warmup', score, total: results.length });
          d.current.warmup = { score, total: results.length };
        });
        next();
      },
    });
  });
}

function grammar(body, next) {
  const t = topicById(cur().topicId);
  if (!t) {
    body.innerHTML = h`<div class="alert info">Hai completato tutti gli argomenti di questo libro. Scegline uno da ripassare in <a href="#grammar">Grammatica</a>.</div><button class="btn" id="skip" type="button">Avanti</button>`;
    onSkip(body, next);
    return;
  }
  body.innerHTML = h`<div class="card stack">
      <div class="small muted">Argomento di oggi</div><h2 style="margin:0">${t.title}</h2>
      <p>Studia l’unità sul libro, poi apri la pagina dell’argomento per la spiegazione, la correzione degli esercizi del libro e “spiegalo tu”. Oppure fai subito qualche esercizio qui.</p>
      <div class="row"><a class="btn ghost" href="#topic/${t.id}">Apri l’argomento</a><button class="btn" id="ex" type="button">Esercizi qui</button>${skipBtn}</div>
    </div><div id="qz" style="margin-top:16px"></div>`;
  onSkip(body, next);
  body.querySelector('#ex').addEventListener('click', async () => {
    const box = body.querySelector('#qz');
    const focus = focusErrors(getState().errors.filter(e => e.topic === t.id), 3);
    const out = await run(box, p.exercises({ topics: [t.id], level: level(), count: 6, focus }), 'Preparo gli esercizi…');
    quiz(box, out.items.map(i => ({ ...i, topic: i.topic || t.id })), { level: level(), onDone: r => { applyResults(r, 'session'); next(); } });
  });
}

function vocab(body, next) {
  body.innerHTML = h`<div id="deck"></div>`;
  reviewDeck(body.querySelector('#deck'), { limit: 20, onDone: n => { setCur(c => { c.reviewed = n; }); next(); } });
}

function activity(body, next) {
  const c = cur();
  body.innerHTML = h`<div class="row" style="align-items:flex-end;margin-bottom:10px">
      <div class="field" style="flex:1 1 240px;margin:0"><label for="activity">Attività di oggi</label>
        <select id="activity">${ACTS.map(a => h`<option value="${a.id}" ${a.id === c.activity ? 'selected' : ''}>${a.title}</option>`)}</select></div>
      ${skipBtn}</div><div id="act"></div>`;
  onSkip(body, next);
  const done = () => { setCur(x => { x.activityDone = true; }); next(); };
  const start = id => {
    const box = body.querySelector('#act');
    box.innerHTML = '';
    if (id === 'talk') conversation(box, { onDone: done });
    else if (id === 'teach') teachPicker(box, { onDone: done });
    else runActivity(id, box, { onDone: done });
  };
  body.querySelector('#activity').addEventListener('change', e => { setCur(x => { x.activity = e.target.value; }); start(e.target.value); });
  start(c.activity);
}

function summary(body) {
  const s = getState();
  const c = s.current;
  const t = topicById(c.topicId);
  const newErrors = Math.max(0, s.errors.length - c.startErrors);
  const tomorrow = dueErrors(s.errors, addDays(localDate(), 1), 999).length;
  const act = ACTS.find(a => a.id === c.activity);
  body.innerHTML = h`<div class="card stack ruled">
      <h2 style="margin-top:0">Riepilogo</h2>
      <ul class="list">
        <li class="row between"><span>Test d’ingresso</span><strong>${c.warmup ? `${c.warmup.score} / ${c.warmup.total}` : 'saltato'}</strong></li>
        <li class="row between"><span>Argomento</span><strong>${t ? t.title : '—'}</strong></li>
        <li class="row between"><span>Parole ripassate</span><strong>${c.reviewed}</strong></li>
        <li class="row between"><span>Attività</span><strong>${c.activityDone ? act?.title : 'saltata'}</strong></li>
        <li class="row between"><span>Nuovi errori nell’archivio</span><strong>${newErrors}</strong></li>
        <li class="row between"><span>Errori da ripassare domani</span><strong>${tomorrow}</strong></li>
      </ul>
      <div><button class="btn" id="end" type="button">Concludi la sessione</button></div>
      <div id="msg"></div></div>`;
  body.querySelector('#end').addEventListener('click', async () => {
    const today = localDate();
    update(d => {
      const x = d.current;
      d.sessions.push({ date: today, warmup: x.warmup, topicId: x.topicId, activity: x.activityDone ? x.activity : null, reviewed: x.reviewed, newErrors });
      bumpStreak(d, today);
      d.current = null;
    });
    try {
      const ob = await import('../obsidian.js');
      if (await ob.isConnected()) { await ob.writeNotes(ob.buildNotes(getState(), getState().settings.obsidianFolder)); toast('Note di Obsidian aggiornate'); }
    } catch (e) { console.warn('Sincronizzazione Obsidian non riuscita', e); }
    go('#today');
  });
}
