// Pagina di un argomento: spiegazione, esercizi, esercizi del libro, "spiegalo tu".
import { h, md, quiz, run, speakBtn, toast } from '../ui.js';
import { getState, update } from '../store.js';
import { p, explainLangFor } from '../prompts.js';
import { topicById, BOOKS } from '../syllabus.js';
import { localDate, focusErrors } from '../srs.js';
import { applyResults, addErrors, topicState, level } from '../learn.js';
import { STATUS } from './grammar.js';

const TABS = [['explain', 'Spiegazione'], ['practice', 'Esercizi'], ['book', 'Esercizi del libro'], ['teach', 'Spiegalo tu']];

export function render(el, id) {
  const t = topicById(id);
  if (!t) { el.innerHTML = h`<h1>Argomento non trovato</h1><a href="#grammar">Torna alla grammatica</a>`; return; }
  update(d => { const ts = topicState(d, id); if (ts.status === 'todo' || ts.status === 'known') ts.status = 'doing'; });
  let tab = 'explain';
  const book = BOOKS.find(b => b.id === t.book);

  const head = () => {
    const ts = getState().topics[id];
    return h`<p class="small muted"><a href="#grammar">Grammatica</a> · ${book.title}</p>
      <h1>${t.title}</h1>
      <div class="row" style="margin-bottom:6px"><span class="badge">${t.level}</span><span class="badge ${ts.status === 'done' ? 'ok' : ''}">${STATUS[ts.status]}</span>
        ${ts.total ? h`<span class="small muted">${Math.round((ts.right / ts.total) * 100)}% giuste su ${ts.total}</span>` : ''}
        <button class="btn small ${ts.status === 'done' ? 'ghost' : ''}" id="done" type="button">${ts.status === 'done' ? 'Segna come da ripassare' : 'Segna come fatto'}</button></div>
      <div class="tabs" role="tablist">${TABS.map(([k, l]) => h`<button role="tab" type="button" data-tab="${k}" aria-selected="${String(k === tab)}">${l}</button>`)}</div>
      <div id="body"></div>`;
  };

  const draw = () => {
    el.innerHTML = head();
    const body = el.querySelector('#body');
    ({ explain, practice, book: bookTab, teach })[tab](body, t);
  };

  el.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) { tab = b.dataset.tab; draw(); return; }
    if (e.target.closest('#done')) {
      update(d => { const ts = topicState(d, id); ts.status = ts.status === 'done' ? 'doing' : 'done'; });
      toast(getState().topics[id].status === 'done' ? 'Argomento completato' : 'Argomento riaperto');
      draw();
    }
  });
  draw();
}

async function explain(body, t, force = false) {
  const s = getState();
  const lang = explainLangFor(level(), s.settings.explainLang);
  let ex = s.topics[t.id]?.explanation;
  if (!ex || force) {
    ex = await run(body, p.explain({ topic: t.id, level: level(), lang }), 'Preparo la spiegazione…');
    update(d => { topicState(d, t.id).explanation = { ...ex, lang, at: localDate() }; });
  }
  body.innerHTML = h`
    <div class="stack">
      <p class="lead">${ex.summary}</p>
      ${ex.rules.length ? h`<h2>Le regole</h2><ul>${ex.rules.map(r => h`<li>${md(r)}</li>`)}</ul>` : ''}
      ${ex.examples.length ? h`<h2>Esempi</h2><ul class="list">${ex.examples.map(e => h`<li class="row"><div style="flex:1"><strong>${e.en}</strong><div class="small muted">${e.it}</div></div>${speakBtn(e.en)}</li>`)}</ul>` : ''}
      ${ex.mistakes.length ? h`<h2>Errori tipici degli italiani</h2><ul class="list">${ex.mistakes.map(m => h`<li><s class="wrong">${m.wrong}</s> → <span class="pen">${m.right}</span><div class="small muted">${m.why}</div></li>`)}</ul>` : ''}
      <div class="row"><button class="btn ghost small" id="regen" type="button">Rigenera la spiegazione</button></div>
    </div>`;
  body.querySelector('#regen').addEventListener('click', () => explain(body, t, true));
}

function practice(body, t) {
  body.innerHTML = h`<p>Esercizi nuovi su questo argomento, al tuo livello. Se hai già fatto errori qui, li ritrovi.</p>
    <button class="btn" id="gen" type="button">Nuovi esercizi</button><div id="qz" style="margin-top:14px"></div>`;
  body.querySelector('#gen').addEventListener('click', async () => {
    const box = body.querySelector('#qz');
    const focus = focusErrors(getState().errors.filter(e => e.topic === t.id), 3);
    const out = await run(box, p.exercises({ topics: [t.id], level: level(), count: 8, focus }), 'Preparo gli esercizi…');
    quiz(box, out.items.map(i => ({ ...i, topic: i.topic || t.id })), {
      level: level(),
      onDone: results => {
        const n = applyResults(results, 'topic');
        box.innerHTML = h`<div class="alert info">Fatto! ${n ? `${n} nuovi errori salvati nell’archivio.` : 'Nessun nuovo errore.'}</div>`;
      },
    });
  });
}

function bookTab(body, t) {
  const ts = getState().topics[t.id];
  body.innerHTML = h`<p>Hai fatto gli esercizi sul libro? Scrivi qui le <strong>frasi complete</strong> come le hai risolte, una per riga. Te le correggo una per una.</p>
    <div class="field" style="max-width:220px"><label for="unit">Unità del libro</label><input id="unit" inputmode="numeric" value="${ts.unit || ''}" placeholder="es. 23"></div>
    <div class="field"><label for="lines">Le tue frasi</label><textarea id="lines" rows="8" spellcheck="false" placeholder="She has lived in Rome since 2020.&#10;I've never been to London."></textarea></div>
    <button class="btn" id="check" type="button">Correggi le frasi</button><div id="res" style="margin-top:14px"></div>`;
  const unit = body.querySelector('#unit');
  unit.addEventListener('change', () => update(d => { topicState(d, t.id).unit = unit.value.trim(); }));
  body.querySelector('#check').addEventListener('click', async () => {
    update(d => { topicState(d, t.id).unit = unit.value.trim(); });
    const sentences = body.querySelector('#lines').value.split('\n').map(x => x.trim()).filter(Boolean);
    const res = body.querySelector('#res');
    if (!sentences.length) { res.innerHTML = h`<div class="alert">Scrivi almeno una frase.</div>`; return; }
    const out = await run(res, p.bookCheck({ topic: t.id, unit: unit.value.trim(), sentences, level: level() }), 'Correggo le frasi…');
    const wrong = out.results.filter(r => !r.ok && r.corrected);
    addErrors(wrong.map(r => ({ wrong: r.sentence, correct: r.corrected, why: r.why, kind: r.kind, topic: r.topic || t.id })), 'book');
    update(d => { const ts2 = topicState(d, t.id); ts2.total += out.results.length; ts2.right += out.results.length - wrong.length; ts2.lastAt = localDate(); });
    res.innerHTML = h`<div class="row" style="margin-bottom:8px"><span class="quiz-score">${out.results.length - wrong.length} / ${out.results.length}</span>${wrong.length ? h`<span class="muted">${wrong.length} errori salvati nell’archivio</span>` : ''}</div>
      <ul class="list">${out.results.map(r => r.ok
        ? h`<li><span class="hl">${r.sentence}</span> <span class="badge ok">giusta</span></li>`
        : h`<li><s class="wrong">${r.sentence}</s><div class="pen">${r.corrected}</div><div class="small muted">${r.why}</div></li>`)}</ul>`;
  });
}

export function teach(body, t, onDone) {
  const past = getState().topics[t.id]?.teach || [];
  body.innerHTML = h`<p>Immagina di avere davanti un tuo studente. Spiegagli questa regola (in italiano o in inglese), con un paio di esempi. Ti dico se è corretta e chiara, e ti mostro come la spiegherebbe un insegnante esperto.</p>
    ${past.length ? h`<p class="small muted">Tentativi precedenti: ${past.map(x => `${x.score}/10`).join(', ')}</p>` : ''}
    <div class="field"><label for="teach">La tua spiegazione</label><textarea id="teach" rows="8"></textarea></div>
    <button class="btn" id="eval" type="button">Valuta la spiegazione</button><div id="res" style="margin-top:14px"></div>`;
  body.querySelector('#eval').addEventListener('click', async () => {
    const text = body.querySelector('#teach').value.trim();
    const res = body.querySelector('#res');
    if (text.length < 20) { res.innerHTML = h`<div class="alert">Scrivi una spiegazione un po’ più lunga.</div>`; return; }
    const out = await run(res, p.teachBack({ topic: t.id, level: level(), text }), 'Leggo la tua spiegazione…');
    update(d => { const ts = topicState(d, t.id); ts.teach = [...(ts.teach || []), { date: localDate(), score: out.score }]; });
    res.innerHTML = h`<div class="card stack">
      <div class="row"><span class="quiz-score">${out.score}/10</span><span class="badge ${out.accurate ? 'ok' : 'red'}">${out.accurate ? 'Corretta' : 'Contiene imprecisioni'}</span><span class="small muted">Chiarezza ${out.clarity}/10</span></div>
      <div>${md(out.feedback)}</div>
      ${out.missing.length ? h`<div><strong>Cosa manca</strong><ul>${out.missing.map(m => h`<li>${m}</li>`)}</ul></div>` : ''}
      <details><summary><strong>Come la spiegherebbe un insegnante esperto</strong></summary><div style="margin-top:8px">${md(out.model)}</div></details>
      ${onDone ? h`<div><button class="btn" id="fin" type="button">Continua</button></div>` : ''}
    </div>`;
    res.querySelector('#fin')?.addEventListener('click', () => onDone({ score: out.score }));
  });
}
