// Vocabolario: ripasso con schede, mazzo personale, lezioni per tema.
import { h, quiz, run, speakBtn, confirm, toast } from '../ui.js';
import { getState, update } from '../store.js';
import { p } from '../prompts.js';
import { VOCAB_THEMES, LEVELS, levelIndex } from '../syllabus.js';
import { localDate, dueCards, reviewCard, VOCAB_INTERVALS } from '../srs.js';
import { applyResults, addCards, hasCard, level } from '../learn.js';

let tab = 'review';

export function render(el) {
  const draw = () => {
    const due = dueCards(getState().vocab, localDate()).length;
    el.innerHTML = h`<h1>Vocabolario</h1>
      <div class="tabs" role="tablist">
        ${[['review', `Ripasso${due ? ` (${due})` : ''}`], ['deck', 'Mazzo'], ['themes', 'Temi']].map(([k, l]) => h`<button role="tab" type="button" data-tab="${k}" aria-selected="${String(tab === k)}">${l}</button>`)}
      </div><div id="body"></div>`;
    const body = el.querySelector('#body');
    if (tab === 'review') reviewDeck(body, { onDone: () => {} });
    else if (tab === 'deck') deck(body);
    else themes(body);
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]');
    if (b) { tab = b.dataset.tab; draw(); }
  });
  draw();
}

// Ripasso delle schede in scadenza. Usato anche dalla sessione giornaliera.
export function reviewDeck(el, { limit = 30, onDone } = {}) {
  const today = localDate();
  const queue = dueCards(getState().vocab, today).slice(0, limit).map(c => c.id);
  let dir = 'en';
  let reviewed = 0;
  let shown = false;

  const card = () => getState().vocab.find(c => c.id === queue[0]);
  const draw = () => {
    const c = card();
    if (!c) {
      el.innerHTML = reviewed
        ? h`<div class="empty"><p><strong>Ripasso finito: ${reviewed} schede.</strong></p><p>Le schede che sapevi tornano tra qualche giorno.</p><button class="btn" id="fin" type="button">Continua</button></div>`
        : h`<div class="empty"><p><strong>Nessuna scheda da ripassare oggi.</strong></p><p>Aggiungi parole dal mazzo o da una lezione per tema.</p><button class="btn" id="fin" type="button">Continua</button></div>`;
      el.querySelector('#fin').addEventListener('click', () => onDone?.(reviewed));
      return;
    }
    const front = dir === 'en' ? h`<div class="word">${c.en}</div>${c.ipa ? h`<div class="muted">${c.ipa}</div>` : ''}<div style="margin-top:8px">${speakBtn(c.en)}</div>` : h`<div class="word">${c.it}</div>`;
    const back = h`<div style="margin-top:14px">
      ${dir === 'en' ? h`<div style="font-size:22px"><strong>${c.it}</strong></div>` : h`<div class="word">${c.en}</div><div>${speakBtn(c.en)}</div>`}
      ${c.pos ? h`<div class="small muted">${c.pos}${c.ipa && dir !== 'en' ? ` · ${c.ipa}` : ''}</div>` : ''}
      ${c.example ? h`<p style="margin-top:8px"><em>${c.example}</em></p>` : ''}</div>`;
    el.innerHTML = h`
      <div class="row between" style="margin-bottom:12px"><span class="muted">${queue.length} da ripassare</span>
        <button class="btn small ghost" id="dir" type="button">${dir === 'en' ? 'Inglese → italiano' : 'Italiano → inglese'}</button></div>
      <div class="flash"><div>${front}${shown ? back : ''}</div></div>
      <div class="row" style="justify-content:center;margin-top:14px">
        ${shown
          ? h`<button class="btn red" id="no" type="button">Non sapevo</button><button class="btn" id="yes" type="button">Sapevo</button>`
          : h`<button class="btn" id="show" type="button">Mostra</button>`}
      </div>`;
  };
  const grade = knew => {
    const id = queue.shift();
    update(d => { const i = d.vocab.findIndex(x => x.id === id); if (i >= 0) d.vocab[i] = reviewCard(d.vocab[i], knew, today); });
    if (!knew) queue.push(id);
    else reviewed++;
    shown = false;
    draw();
  };
  el.addEventListener('click', e => {
    if (e.target.closest('#show')) { shown = true; draw(); }
    else if (e.target.closest('#yes')) grade(true);
    else if (e.target.closest('#no')) grade(false);
    else if (e.target.closest('#dir')) { dir = dir === 'en' ? 'it' : 'en'; shown = false; draw(); }
  });
  draw();
}

function deck(body) {
  let q = '';
  const draw = () => {
    const cards = getState().vocab;
    const n = q.toLowerCase();
    const list = cards.filter(c => !n || c.en.toLowerCase().includes(n) || c.it.toLowerCase().includes(n)).sort((a, b) => a.en.localeCompare(b.en));
    body.querySelector('#cards').innerHTML = list.length
      ? h`<ul class="list">${list.map(c => h`<li data-id="${c.id}" class="row">
          <div style="flex:1 1 220px"><strong>${c.en}</strong> <span class="small muted">${c.pos}${c.ipa ? ` · ${c.ipa}` : ''}</span>
            <div>${c.it}</div>${c.example ? h`<div class="small muted"><em>${c.example}</em></div>` : ''}</div>
          <span class="badge" title="Scatola di ripasso">${'▮'.repeat(c.box + 1)}${'▯'.repeat(VOCAB_INTERVALS.length - c.box - 1)}</span>
          ${speakBtn(c.en)}<button type="button" class="link del">Elimina</button></li>`)}</ul>`
      : h`<div class="empty">${cards.length ? 'Nessuna parola trovata.' : 'Il mazzo è vuoto: aggiungi la prima parola.'}</div>`;
  };
  body.innerHTML = h`
    <div class="card" style="margin-bottom:16px">
      <label for="newword">Nuova parola o espressione</label>
      <div class="row"><input id="newword" style="flex:1 1 220px" placeholder="es. eventually, to look forward to" autocomplete="off" spellcheck="false">
        <button class="btn" id="add" type="button">Aggiungi</button></div>
      <p class="small muted" style="margin:6px 0 0">Gemini completa significato, pronuncia ed esempio.</p><div id="addmsg"></div>
    </div>
    <div class="field"><label for="q">Cerca nel mazzo (${getState().vocab.length} parole)</label><input id="q" type="search" placeholder="Cerca in inglese o in italiano"></div>
    <div id="cards"></div>`;
  const add = async () => {
    const w = body.querySelector('#newword').value.trim();
    const msg = body.querySelector('#addmsg');
    if (!w) return;
    if (hasCard(w)) { msg.innerHTML = h`<div class="alert info">È già nel mazzo.</div>`; return; }
    const out = await run(msg, p.defineWord({ word: w, level: level() }), 'Cerco la parola…');
    const n = addCards([{ ...out, en: out.en || w }], 'manual');
    msg.innerHTML = n ? h`<div class="alert info"><strong>${out.en || w}</strong>: ${out.it}</div>` : h`<div class="alert info">È già nel mazzo.</div>`;
    body.querySelector('#newword').value = '';
    draw();
  };
  body.querySelector('#add').addEventListener('click', add);
  body.querySelector('#newword').addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
  body.querySelector('#q').addEventListener('input', e => { q = e.target.value; draw(); });
  body.querySelector('#cards').addEventListener('click', async e => {
    const del = e.target.closest('.del');
    if (!del) return;
    const id = del.closest('li').dataset.id;
    if (await confirm('Eliminare questa parola dal mazzo?', { ok: 'Elimina', danger: true })) {
      update(d => { d.vocab = d.vocab.filter(c => c.id !== id); });
      toast('Parola eliminata');
      draw();
    }
  });
  draw();
}

function themes(body) {
  const my = levelIndex(level());
  body.innerHTML = h`<p>Lezioni per tema, nello stile di <em>English Vocabulary in Use</em>: parole ed espressioni utili, poi qualche esercizio.</p>
    ${LEVELS.filter(l => VOCAB_THEMES.some(v => v.level === l)).map(l => h`<h2>${l}${levelIndex(l) === my ? ' · il tuo livello' : ''}</h2>
      <div class="grid">${VOCAB_THEMES.filter(v => v.level === l).map(v => h`<button type="button" class="card" style="text-align:left;cursor:pointer;font:inherit;color:inherit" data-theme="${v.id}"><strong>${v.title}</strong><div class="small muted">Lezione</div></button>`)}</div>`)}
    <div id="lesson"></div>`;
  if (body.dataset.bound) return;
  body.dataset.bound = '1';
  body.addEventListener('click', async e => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    const theme = VOCAB_THEMES.find(v => v.id === b.dataset.theme);
    body.innerHTML = h`<p><button class="link" id="back" type="button">← Tutti i temi</button></p><h2 style="margin-top:0">${theme.title}</h2><div id="lesson"></div>`;
    body.querySelector('#back').addEventListener('click', () => themes(body));
    const box = body.querySelector('#lesson');
    const known = getState().vocab.map(c => c.en);
    const out = await run(box, p.vocabLesson({ theme: theme.title, level: level(), known }), 'Preparo la lezione…');
    box.innerHTML = h`<ul class="list">${out.words.map((w, i) => h`<li class="row">
        <input type="checkbox" data-w="${i}" ${hasCard(w.en) ? 'disabled' : 'checked'} aria-label="Aggiungi ${w.en}" style="width:22px;height:22px">
        <div style="flex:1 1 220px"><strong>${w.en}</strong> <span class="small muted">${w.pos}${w.ipa ? ` · ${w.ipa}` : ''}</span><div>${w.it}</div><div class="small muted"><em>${w.example}</em></div></div>
        ${speakBtn(w.en)}</li>`)}</ul>
      <div class="row" style="margin:14px 0"><button class="btn" id="addsel" type="button">Aggiungi al mazzo</button></div>
      <div id="qz"></div>`;
    box.querySelector('#addsel').addEventListener('click', () => {
      const chosen = [...box.querySelectorAll('input[data-w]:checked')].map(x => out.words[Number(x.dataset.w)]);
      const n = addCards(chosen, 'theme');
      toast(n ? `${n} parole aggiunte al mazzo` : 'Nessuna parola nuova');
      box.querySelector('#addsel').disabled = true;
      if (out.items.length) {
        const qz = box.querySelector('#qz');
        qz.innerHTML = h`<h2>Esercizi</h2><div id="q2"></div>`;
        quiz(qz.querySelector('#q2'), out.items, { level: level(), onDone: r => { applyResults(r, 'vocab'); qz.innerHTML = h`<div class="alert info">Lezione completata.</div>`; } });
      }
    });
  });
}
