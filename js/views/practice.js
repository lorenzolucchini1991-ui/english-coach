// Esercizi: traduzione, micro-lettura, dettato, battute dei film, diario di lettura.
import { h, md, quiz, run, speakBtn, toast, esc, raw } from '../ui.js';
import { getState, update } from '../store.js';
import { p } from '../prompts.js';
import { READING_THEMES } from '../syllabus.js';
import { localDate, focusErrors } from '../srs.js';
import { wordDiff, diffScore, normalize } from '../grade.js';
import { applyResults, addErrors, addCards, hasCard, level } from '../learn.js';
import { canSpeak } from '../speech.js';

export const ACTIVITIES = [
  { id: 'translation', title: 'Traduzione', text: 'Un breve testo da tradurre, costruito sui tuoi errori.' },
  { id: 'reading', title: 'Micro-lettura', text: 'Un testo di 5 minuti con le parole che stai imparando.' },
  { id: 'dictation', title: 'Dettato', text: 'Ascolta e scrivi: allena l’orecchio per film e serie.' },
  { id: 'film', title: 'Battuta di un film', text: 'Una frase che non hai capito? Te la spiego.' },
  { id: 'journal', title: 'Diario di lettura', text: 'Parole nuove e riassunto dei tuoi graded readers.' },
];
const RUNNERS = { translation, reading, dictation, film, journal };

export function render(el, kind) {
  if (RUNNERS[kind]) {
    const a = ACTIVITIES.find(x => x.id === kind);
    el.innerHTML = h`<p class="small muted"><a href="#practice">Esercizi</a></p><h1>${a.title}</h1><p class="lead">${a.text}</p><div id="act"></div>`;
    RUNNERS[kind](el.querySelector('#act'), { onDone: () => toast('Salvato') });
    return;
  }
  el.innerHTML = h`<h1>Esercizi</h1><p class="lead">Scegli un’attività. Nella sessione giornaliera ne trovi una a rotazione.</p>
    <div class="grid">${ACTIVITIES.map(a => h`<a class="card" style="text-decoration:none;color:inherit" href="#practice/${a.id}"><h3 style="color:var(--blue)">${a.title}</h3><p class="muted" style="margin:0">${a.text}</p></a>`)}
      <a class="card" style="text-decoration:none;color:inherit" href="#talk"><h3 style="color:var(--blue)">Conversazione</h3><p class="muted" style="margin:0">Parla (o scrivi) in situazioni reali, poi ricevi le correzioni.</p></a>
      <a class="card" style="text-decoration:none;color:inherit" href="#talk/teach"><h3 style="color:var(--blue)">Spiegalo tu</h3><p class="muted" style="margin:0">Spiega una regola come a un tuo studente.</p></a>
      <a class="card" style="text-decoration:none;color:inherit" href="#errors"><h3 style="color:var(--blue)">Esercizi sui tuoi errori</h3><p class="muted" style="margin:0">Una serie costruita su quello che sbagli più spesso.</p></a>
    </div>`;
}

export const runActivity = (id, el, opts) => RUNNERS[id]?.(el, opts);

const themeSelect = (id, withRandom = true) => h`<select id="${id}">${withRandom ? h`<option value="">Tema a caso</option>` : ''}${READING_THEMES.map(t => h`<option>${t}</option>`)}</select>`;
const pick = list => list[Math.floor(Math.random() * list.length)];

// ---------- traduzione ----------
export function translation(el, { onDone } = {}) {
  el.innerHTML = h`<div class="row">
      <div class="field" style="flex:1 1 200px"><label for="dir">Direzione</label><select id="dir"><option value="it-en">Italiano → inglese</option><option value="en-it">Inglese → italiano</option></select></div>
      <div class="field" style="flex:1 1 200px"><label for="theme">Tema</label>${themeSelect('theme')}</div></div>
    <button class="btn" id="gen" type="button">Nuovo testo</button><div id="tx" style="margin-top:16px"></div>`;
  el.querySelector('#gen').addEventListener('click', async () => {
    const dir = el.querySelector('#dir').value;
    const theme = el.querySelector('#theme').value || pick(READING_THEMES);
    const box = el.querySelector('#tx');
    const out = await run(box, p.translation({ level: level(), dir, theme, focus: dir === 'it-en' ? focusErrors(getState().errors, 5) : [] }), 'Scrivo il testo…');
    box.innerHTML = h`<h2 style="margin-top:0">${out.title}</h2>
      ${out.sentences.map((s, i) => h`<div class="field"><label for="tr${i}" style="font-weight:400">${i + 1}. ${s.src} ${dir === 'en-it' ? speakBtn(s.src) : ''}</label><textarea class="tr" id="tr${i}" rows="2" spellcheck="false"></textarea><div class="fix" id="fx${i}"></div></div>`)}
      <button class="btn" id="chk" type="button">Correggi</button><div id="res"></div>`;
    box.querySelector('#chk').addEventListener('click', async () => {
      const pairs = out.sentences.map((s, i) => ({ src: s.src, ref: s.ref, given: box.querySelector(`#tr${i}`).value.trim() }));
      const res = await run(box.querySelector('#res'), p.checkTranslation({ dir, level: level(), pairs }), 'Correggo…');
      box.querySelector('#res').innerHTML = '';
      let right = 0;
      const errs = [];
      res.results.forEach((r, i) => {
        const fx = box.querySelector(`#fx${i}`);
        if (!fx) return;
        const given = pairs[i].given;
        if (r.ok && given) { right++; fx.innerHTML = h`<span class="badge ok">giusta</span> ${r.why ? h`<span class="small muted">${r.why}</span>` : ''}`; return; }
        fx.innerHTML = h`<div class="pen">${r.corrected || pairs[i].ref}</div>${r.why ? h`<div class="small muted">${r.why}</div>` : ''}`;
        if (given && dir === 'it-en') errs.push({ wrong: given, correct: r.corrected || pairs[i].ref, why: r.why, kind: r.kind, topic: r.topic });
      });
      addErrors(errs, 'translation');
      box.querySelector('#chk').outerHTML = h`<p class="quiz-score">${right} / ${pairs.length}</p>${errs.length ? h`<p class="muted">${errs.length} errori salvati nell’archivio.</p>` : ''}<button class="btn" id="fin" type="button">Continua</button>`.toString();
      box.querySelector('#fin').addEventListener('click', () => onDone?.({ score: right, total: pairs.length }));
    });
  });
}

// ---------- micro-lettura ----------
export function reading(el, { onDone } = {}) {
  el.innerHTML = h`<div class="field" style="max-width:320px"><label for="rtheme">Tema</label>${themeSelect('rtheme')}</div>
    <button class="btn" id="gen" type="button">Nuova lettura</button><div id="rd" style="margin-top:16px"></div>`;
  el.querySelector('#gen').addEventListener('click', async () => {
    const s = getState();
    const box = el.querySelector('#rd');
    const words = s.vocab.filter(c => c.box <= 2).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 12).map(c => c.en);
    const recent = Object.entries(s.topics).filter(([, t]) => t.lastAt).sort((a, b) => b[1].lastAt.localeCompare(a[1].lastAt))[0]?.[0];
    const theme = el.querySelector('#rtheme').value || pick(READING_THEMES);
    const out = await run(box, p.microReading({ level: level(), words, topic: recent, theme }), 'Scrivo la lettura…');
    const known = new Set([...words, ...out.used].map(w => normalize(w)));
    const para = t => t.split(/(\s+)/).map(tok => {
      if (/^\s+$/.test(tok) || !tok) return esc(tok);
      const bare = normalize(tok.replace(/^[^\p{L}']+|[^\p{L}']+$/gu, ''));
      const inner = known.has(bare) ? `<mark>${esc(tok)}</mark>` : esc(tok);
      return `<span class="w" data-w="${esc(bare)}">${inner}</span>`;
    }).join('');
    box.innerHTML = h`<div class="row between"><h2 style="margin:0">${out.title}</h2>${speakBtn(out.text, 'Ascolta il testo')}</div>
      <p class="small muted">Tocca una parola per vedere cosa significa. Le parole evidenziate sono quelle che stai imparando.</p>
      <div class="reading">${raw(out.text.split(/\n\s*\n/).map(x => `<p>${para(x)}</p>`).join(''))}</div>
      <div id="pop"></div>
      ${out.questions.length ? h`<h2>Domande</h2><div id="qz"></div>` : h`<button class="btn" id="fin" type="button">Fatto</button>`}`;
    const save = (score, total) => update(d => { d.readings.push({ date: localDate(), title: out.title, theme, score, total }); });
    box.querySelector('.reading').addEventListener('click', async e => {
      const w = e.target.closest('.w');
      if (!w || !w.dataset.w) return;
      const pop = box.querySelector('#pop');
      const def = await run(pop, p.defineWord({ word: w.dataset.w, level: level() }), 'Cerco la parola…');
      pop.innerHTML = h`<div class="card row" style="margin:12px 0"><div style="flex:1 1 220px"><strong>${def.en}</strong> <span class="small muted">${def.pos}${def.ipa ? ` · ${def.ipa}` : ''}</span><div>${def.it}</div><div class="small muted"><em>${def.example}</em></div></div>${speakBtn(def.en)}
        ${hasCard(def.en) ? h`<span class="badge ok">nel mazzo</span>` : h`<button class="btn small" id="addw" type="button">Aggiungi al mazzo</button>`}</div>`;
      pop.querySelector('#addw')?.addEventListener('click', () => { addCards([def], 'reading'); toast('Aggiunta al mazzo'); pop.querySelector('#addw').outerHTML = '<span class="badge ok">nel mazzo</span>'; });
    });
    if (out.questions.length) {
      quiz(box.querySelector('#qz'), out.questions, {
        level: level(),
        onDone: r => { applyResults(r, 'reading'); save(r.filter(x => x.ok || x.disputed).length, r.length); onDone?.(); },
      });
    } else box.querySelector('#fin').addEventListener('click', () => { save(0, 0); onDone?.(); });
  });
}

// ---------- dettato ----------
export function dictation(el, { onDone } = {}) {
  if (!canSpeak()) {
    el.innerHTML = h`<div class="alert">Questo browser non sa leggere ad alta voce, quindi il dettato non è disponibile qui. Prova con Chrome o Edge.</div><button class="btn" id="fin" type="button">Continua</button>`;
    el.querySelector('#fin').addEventListener('click', () => onDone?.());
    return;
  }
  el.innerHTML = h`<p>Ascolta ogni frase (anche più volte, anche lenta) e scrivila.</p><div id="dc"></div>`;
  const box = el.querySelector('#dc');
  (async () => {
    const out = await run(box, p.dictation({ level: level() }), 'Preparo il dettato…');
    box.innerHTML = h`${out.sentences.map((s, i) => h`<div class="field"><div class="row"><span class="badge">${i + 1}</span>${speakBtn(s, 'Ascolta')}<button class="icon-btn say" type="button" data-say="${s}" data-rate="0.7" aria-label="Ascolta lento" title="Lento">½</button>
        <input class="dict" id="d${i}" style="flex:1 1 220px" autocomplete="off" spellcheck="false" autocapitalize="off" aria-label="Frase ${i + 1}"></div><div class="fix" id="dx${i}"></div></div>`)}
      <button class="btn" id="chk" type="button">Controlla</button><div id="res"></div>`;
    box.querySelector('#chk').addEventListener('click', () => {
      const errs = [];
      let sum = 0;
      out.sentences.forEach((s, i) => {
        const given = box.querySelector(`#d${i}`).value.trim();
        const d = wordDiff(s, given);
        const sc = diffScore(d);
        sum += sc;
        box.querySelector(`#dx${i}`).innerHTML = sc === 1
          ? h`<span class="badge ok">perfetta</span>`
          : h`<div>${d.map(x => (x.ok ? h`${x.word} ` : h`<strong class="pen">${x.word}</strong> `))}</div>`;
        if (sc < 1) errs.push({ wrong: given || '(vuoto)', correct: s, why: `Non hai sentito: ${d.filter(x => !x.ok).map(x => x.word).join(' ')}`, kind: 'listening', topic: null });
      });
      addErrors(errs, 'dictation');
      const pct = Math.round((sum / out.sentences.length) * 100);
      box.querySelector('#chk').remove();
      box.querySelector('#res').innerHTML = h`<p class="quiz-score">${pct}%</p><button class="btn" id="fin" type="button">Continua</button>`;
      box.querySelector('#fin').addEventListener('click', () => onDone?.({ score: pct }));
    });
  })();
}

// ---------- battuta di un film ----------
export function film(el, { onDone } = {}) {
  el.innerHTML = h`<div class="field"><label for="line">La battuta (copiala dai sottotitoli o scrivila come l’hai sentita)</label><textarea id="line" rows="3" spellcheck="false" placeholder="You gotta be kidding me, I'm not gonna sit around waiting."></textarea></div>
    <button class="btn" id="go" type="button">Spiega</button><div id="res" style="margin-top:16px"></div>`;
  el.querySelector('#go').addEventListener('click', async () => {
    const line = el.querySelector('#line').value.trim();
    const res = el.querySelector('#res');
    if (!line) return;
    const out = await run(res, p.filmLine({ line, level: level() }), 'Ascolto la battuta…');
    res.innerHTML = h`<div class="card stack">
      <div class="row"><strong style="flex:1">${line}</strong>${speakBtn(line)}</div>
      <div>${md(out.meaning)}</div>
      ${out.notes.length ? h`<ul class="list">${out.notes.map(n => h`<li><strong>${n.phrase}</strong>: ${n.explain}</li>`)}</ul>` : ''}
      ${out.sound ? h`<p><strong>Come suona:</strong> ${out.sound}</p>` : ''}
      ${out.words.length ? h`<h3>Da imparare</h3><ul class="list">${out.words.map((w, i) => h`<li class="row"><div style="flex:1 1 200px"><strong>${w.en}</strong> · ${w.it}<div class="small muted"><em>${w.example}</em></div></div>
        ${hasCard(w.en) ? h`<span class="badge ok">nel mazzo</span>` : h`<button class="btn small" type="button" data-add="${i}">Aggiungi</button>`}</li>`)}</ul>` : ''}
      <div><button class="btn ghost" id="fin" type="button">Fatto</button></div></div>`;
    res.addEventListener('click', e => {
      const b = e.target.closest('[data-add]');
      if (b) { addCards([out.words[Number(b.dataset.add)]], 'film'); b.outerHTML = '<span class="badge ok">nel mazzo</span>'; toast('Aggiunta al mazzo'); }
      if (e.target.closest('#fin')) onDone?.();
    });
  });
}

// ---------- diario di lettura ----------
export function journal(el, { onDone } = {}) {
  const entries = getState().journal;
  const books = [...new Set(entries.map(e => e.book))];
  const last = entries.at(-1);
  el.innerHTML = h`<div class="row">
      <div class="field" style="flex:2 1 240px"><label for="book">Libro</label><input id="book" list="books" value="${last?.book || ''}" placeholder="Titolo del graded reader"><datalist id="books">${books.map(b => h`<option value="${b}">`)}</datalist></div>
      <div class="field" style="flex:1 1 100px"><label for="chapter">Capitolo</label><input id="chapter" inputmode="numeric"></div></div>
    <div class="field"><label for="words">Parole nuove (separate da virgola)</label><input id="words" spellcheck="false" placeholder="harbour, to sail, reluctant"></div>
    <div class="field"><label for="summary">Riassunto del capitolo in inglese (3–6 frasi)</label><textarea id="summary" rows="6" spellcheck="false"></textarea></div>
    <button class="btn" id="save" type="button">Salva e correggi</button><div id="res" style="margin-top:16px"></div>
    ${books.length ? h`<h2>I tuoi libri</h2><ul class="list">${books.map(b => { const n = entries.filter(e => e.book === b); return h`<li class="row between"><strong>${b}</strong><span class="muted small">${n.length} capitoli · ultimo ${n.at(-1).date.split('-').reverse().join('/')}</span></li>`; })}</ul>` : ''}`;
  el.querySelector('#save').addEventListener('click', async () => {
    const book = el.querySelector('#book').value.trim();
    const chapter = el.querySelector('#chapter').value.trim();
    const words = el.querySelector('#words').value.split(',').map(w => w.trim()).filter(Boolean);
    const summary = el.querySelector('#summary').value.trim();
    const res = el.querySelector('#res');
    if (!book) { res.innerHTML = h`<div class="alert">Scrivi il titolo del libro.</div>`; return; }
    let out = null;
    if (summary) {
      out = await run(res, p.correctText({ text: summary, level: level(), context: `riassunto del capitolo ${chapter} di "${book}"` }), 'Correggo il riassunto…');
      addErrors(out.errors, 'journal');
    }
    const added = [];
    const fresh = words.filter(x => !hasCard(x));
    if (fresh.length) {
      const defs = (await run(res, p.defineWords({ words: fresh, level: level() }), 'Cerco le parole nuove…')).words;
      addCards(defs, 'journal');
      added.push(...defs);
    }
    update(d => { d.journal.push({ date: localDate(), book, chapter, words, summary, score: out?.score ?? null, corrected: out?.corrected || '' }); });
    res.innerHTML = h`<div class="card stack">
      ${out ? h`<div class="row"><span class="quiz-score">${out.score}/10</span></div>
        <div><strong>Testo corretto</strong><p>${out.corrected}</p></div>
        ${out.errors.length ? h`<ul class="list">${out.errors.map(e => h`<li><s class="wrong">${e.wrong}</s> → <span class="pen">${e.correct}</span><div class="small muted">${e.why}</div></li>`)}</ul>` : ''}
        <div>${md(out.comment)}</div>` : h`<p>Capitolo salvato.</p>`}
      ${added.length ? h`<p><strong>Aggiunte al mazzo:</strong> ${added.map(a => `${a.en} (${a.it})`).join(', ')}</p>` : ''}
      <div><button class="btn" id="fin" type="button">Continua</button></div></div>`;
    res.querySelector('#fin').addEventListener('click', () => onDone?.());
  });
}
