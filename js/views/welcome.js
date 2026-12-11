// Primo avvio: chiave Gemini, test di livello, scrittura. Con #welcome/level: test di livello mensile.
import { h, quiz, run, errorBox, loading } from '../ui.js';
import { getState, update } from '../store.js';
import { hasKey, testKey } from '../gemini.js';
import { p, levelFromPlacement } from '../prompts.js';
import { LEVELS, GRAMMAR, BOOKS, bookForLevel, levelIndex } from '../syllabus.js';
import { localDate } from '../srs.js';
import { addErrors } from '../learn.js';
import { go } from '../main.js';

export const LEVEL_NAMES = { A1: 'Principiante', A2: 'Elementare', B1: 'Intermedio', B2: 'Intermedio superiore', C1: 'Avanzato', C2: 'Padronanza' };
const LEVEL_TEXT = {
  A1: 'Capisci e usi frasi semplicissime. Partiamo dalle basi, con calma.',
  A2: 'Te la cavi nelle situazioni quotidiane. Consolidiamo i tempi verbali e le strutture di base.',
  B1: 'Ti fai capire in viaggio e nelle conversazioni comuni. È il momento di rendere solida la grammatica e ampliare il vocabolario.',
  B2: 'Segui conversazioni e serie con poche difficoltà. Lavoriamo su sfumature, naturalezza e ascolto veloce.',
  C1: 'Usi l’inglese con sicurezza. Puntiamo a precisione, registro e capacità di spiegarlo ad altri.',
  C2: 'Livello quasi madrelingua: affiniamo lo stile e il modo di insegnarlo.',
};

export function render(el, param) {
  const retest = param === 'level';
  if (retest) return testIntro(el, true);
  if (hasKey()) return testIntro(el, false);
  keyStep(el);
}

function keyStep(el) {
  el.innerHTML = h`
    <h1>Benvenuto nel tuo quaderno d’inglese</h1>
    <p class="lead">Qui fai esercizi, scrivi, ascolti e parli. Ogni errore viene spiegato, salvato e riproposto finché non lo superi.</p>
    <div class="card stack">
      <h2 style="margin-top:0">1. La chiave gratuita di Gemini</h2>
      <p>L’intelligenza artificiale che ti corregge è Gemini di Google. Serve una chiave personale, gratuita:</p>
      <ol>
        <li>Apri <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> e accedi con un account Google.</li>
        <li>Premi <strong>Create API key</strong> (Crea chiave API).</li>
        <li>Copia la chiave che compare.</li>
        <li>Incollala qui sotto e premi <strong>Prova chiave</strong>.</li>
      </ol>
      <div class="field"><label for="key">Chiave Gemini</label><input id="key" type="password" autocomplete="off" spellcheck="false" placeholder="Incolla qui la chiave"></div>
      <div class="row"><button class="btn" id="try" type="button">Prova chiave</button></div>
      <div id="msg"></div>
      <p class="small muted">La chiave resta solo in questo browser: non finisce nei backup né nelle note. Nel piano gratuito Google può usare i testi inviati per migliorare i suoi modelli: non scrivere dati personali negli esercizi.</p>
    </div>`;
  const msg = el.querySelector('#msg');
  const tryKey = async () => {
    const k = el.querySelector('#key').value.trim();
    if (!k) { msg.innerHTML = h`<div class="alert">Incolla prima la chiave.</div>`; return; }
    loading(msg, 'Provo la chiave…');
    try { await testKey(k); if (getState().profile.level) go('#today'); else testIntro(el, false); }
    catch (e) { errorBox(msg, e); }
  };
  el.querySelector('#try').addEventListener('click', tryKey);
  el.querySelector('#key').addEventListener('keydown', e => { if (e.key === 'Enter') tryKey(); });
}

function testIntro(el, retest) {
  const cur = getState().profile.level;
  el.innerHTML = h`
    <h1>${retest ? 'Test di livello del mese' : 'Il tuo punto di partenza'}</h1>
    <p class="lead">${retest ? `Livello attuale: ${cur}. Vediamo quanto sei cresciuto.` : 'Un test di 25 domande (dal livello A1 al C1) e tre frasi da scrivere. Circa 10 minuti. Non preoccuparti delle domande difficili: servono a capire dove sei.'}</p>
    <div class="row"><button class="btn" id="start" type="button">Inizia il test</button>
    ${retest ? h`<a class="btn ghost" href="#today">Non ora</a>` : h`<button class="btn ghost" id="skip" type="button">Salta: scelgo io il livello</button>`}</div>
    <div id="skipbox"></div>`;
  el.querySelector('#start').addEventListener('click', () => placement(el, retest));
  el.querySelector('#skip')?.addEventListener('click', () => {
    const box = el.querySelector('#skipbox');
    box.innerHTML = h`<div class="card" style="margin-top:18px"><div class="field"><label for="lvl">Il tuo livello</label>
      <select id="lvl">${LEVELS.slice(0, 5).map(l => h`<option value="${l}" ${l === 'B1' ? 'selected' : ''}>${l} · ${LEVEL_NAMES[l]}</option>`)}</select></div>
      <button class="btn" id="ok" type="button">Conferma</button></div>`;
    box.querySelector('#ok').addEventListener('click', () => { finish({ level: box.querySelector('#lvl').value, retest: false }); go('#today'); });
  });
}

async function placement(el, retest) {
  el.innerHTML = h`<h1>Test di livello</h1><p class="muted">Rispondi a tutto quello che puoi. Se non sai, lascia vuoto o tira a indovinare.</p><div id="q"></div>`;
  const box = el.querySelector('#q');
  const out = await run(box, p.placement(), 'Preparo il test…');
  quiz(box, out.items, {
    level: 'B1',
    onDone: results => {
      const level = levelFromPlacement(out.items, results.map(r => ({ id: r.item.id, ok: r.ok || r.disputed })));
      const score = results.filter(r => r.ok || r.disputed).length;
      writing(el, { level, score, total: results.length, prompts: out.writing, retest });
    },
  });
}

function writing(el, ctx) {
  el.innerHTML = h`<h1>Ora scrivi</h1><p class="lead">Rispondi in inglese con 1–3 frasi. Ti correggo gli errori e li salvo nel tuo archivio.</p>
    ${ctx.prompts.map((pr, i) => h`<div class="field"><label for="w${i}">${pr}</label><textarea class="wr" id="w${i}" rows="3" spellcheck="false"></textarea></div>`)}
    <div class="row"><button class="btn" id="fix" type="button">Correggi i testi</button><button class="btn ghost" id="skipw" type="button">Salta questa parte</button></div>
    <div id="res"></div>`;
  const res = el.querySelector('#res');
  el.querySelector('#skipw').addEventListener('click', () => result(el, ctx));
  el.querySelector('#fix').addEventListener('click', async () => {
    const parts = ctx.prompts.map((pr, i) => ({ pr, txt: el.querySelector(`#w${i}`).value.trim() })).filter(x => x.txt);
    if (!parts.length) return result(el, ctx);
    const text = parts.map(x => x.txt).join('\n\n');
    const out = await run(res, p.correctText({ text, level: ctx.level, context: 'risposte brevi del test di livello' }), 'Correggo…');
    addErrors(out.errors, 'placement');
    res.innerHTML = h`<div class="card stack" style="margin-top:18px">
      <h3>Correzione</h3>
      ${out.errors.length ? h`<ul class="list">${out.errors.map(e => h`<li><s class="wrong">${e.wrong}</s> → <span class="pen">${e.correct}</span><p class="small muted">${e.why}</p></li>`)}</ul>` : h`<p>Nessun errore: ottimo!</p>`}
      <p>${out.comment}</p>
      <button class="btn" id="next" type="button">Vedi il risultato</button></div>`;
    res.querySelector('#next').addEventListener('click', () => result(el, ctx));
  });
}

function result(el, { level, score, total, retest }) {
  const book = BOOKS.find(b => b.id === bookForLevel(level));
  const prev = getState().profile.level;
  el.innerHTML = h`<h1>Il tuo livello: ${level}</h1>
    <div class="card stack">
      <div class="row"><span class="kpi">${level}</span><strong>${LEVEL_NAMES[level]}</strong><span class="muted">· ${score} risposte giuste su ${total}</span></div>
      <p>${LEVEL_TEXT[level]}</p>
      ${retest
        ? h`<p>${prev && levelIndex(level) > levelIndex(prev) ? `Sei passato da ${prev} a ${level}: complimenti!` : prev === level ? 'Livello confermato: continua così.' : ''}</p>`
        : h`<p>Partiamo da <strong>${book.title}</strong>. Gli argomenti dei livelli precedenti sono segnati come “già noti”: puoi sempre riaprirli.</p>`}
      <div><button class="btn" id="go" type="button">Inizia</button></div>
    </div>`;
  el.querySelector('#go').addEventListener('click', () => { finish({ level, score, total, retest }); go('#today'); });
}

export function finish({ level, score = null, total = null, retest }) {
  const today = localDate();
  update(d => {
    d.profile.level = level;
    d.profile.lastLevelTestAt = today;
    if (score !== null) d.tests.push({ date: today, kind: retest ? 'level' : 'placement', score, total, level });
    if (retest) return;
    d.profile.placedAt = today;
    const book = bookForLevel(level);
    d.profile.book = book;
    const bookIdx = BOOKS.findIndex(b => b.id === book);
    for (const t of GRAMMAR) {
      const earlierBook = BOOKS.findIndex(b => b.id === t.book) < bookIdx;
      const lowerLevel = t.book === book && levelIndex(t.level) < levelIndex(level);
      if (earlierBook || lowerLevel) {
        const st = d.topics[t.id] ||= { status: 'todo', unit: '', right: 0, total: 0, lastAt: null, explanation: null };
        if (st.status === 'todo') st.status = 'known';
      }
    }
  });
}
