// Conversazione (a voce o scritta) e "spiegalo tu".
import { h, md, run, toast } from '../ui.js';
import { getState } from '../store.js';
import { p } from '../prompts.js';
import { SCENARIOS, GRAMMAR, topicById } from '../syllabus.js';
import { addErrors, level } from '../learn.js';
import { speak, canListen, listen } from '../speech.js';
import { teach } from './topic.js';

export function render(el, param) {
  if (param === 'teach') {
    el.innerHTML = h`<p class="small muted"><a href="#talk">Parla</a></p><h1>Spiegalo tu</h1><p class="lead">Il modo migliore per capire davvero una regola, e per allenarti a insegnarla.</p><div id="tb"></div>`;
    teachPicker(el.querySelector('#tb'), {});
    return;
  }
  el.innerHTML = h`<h1>Parla</h1><p class="lead">Scegli una situazione. ${canListen() ? 'Premi il microfono e parla, oppure scrivi.' : 'Scrivi le tue risposte: in questo browser il microfono non è disponibile (funziona con Chrome o Edge).'} Alla fine ricevi le correzioni.</p>
    <p><a href="#talk/teach">Oppure: spiega tu una regola, come a un tuo studente →</a></p><div id="cv"></div>`;
  conversation(el.querySelector('#cv'), {});
}

export function conversation(el, { onDone } = {}) {
  el.innerHTML = h`<div class="grid">${SCENARIOS.map(s => h`<button type="button" class="card" style="text-align:left;cursor:pointer;font:inherit;color:inherit" data-scenario="${s.id}"><strong>${s.title}</strong><div class="small muted">${s.brief}</div></button>`)}</div>`;
  const pickScenario = e => {
    const b = e.target.closest('[data-scenario]');
    if (!b) return;
    el.removeEventListener('click', pickScenario);
    chat(el, SCENARIOS.find(s => s.id === b.dataset.scenario), onDone);
  };
  el.addEventListener('click', pickScenario);
}

async function chat(el, scenario, onDone) {
  const history = [];
  const brief = `${scenario.title}: ${scenario.brief}`;
  let stop = null;
  el.innerHTML = h`<div class="row between"><h2 style="margin:0">${scenario.title}</h2><span class="muted small">${scenario.brief}</span></div>
    <div class="chat" id="chat" aria-live="polite" style="margin-top:14px"></div><div id="msg"></div>
    <div class="field"><label for="say">La tua risposta</label><textarea id="say" rows="2" spellcheck="false"></textarea></div>
    <div class="row">
      ${canListen() ? h`<button class="icon-btn mic" id="mic" type="button" aria-label="Parla" title="Parla"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>` : ''}
      <button class="btn" id="send" type="button">Invia</button>
      <button class="btn ghost" id="end" type="button">Fine e correzioni</button>
    </div><div id="review"></div>`;
  const box = el.querySelector('#chat');
  const msg = el.querySelector('#msg');
  const say = el.querySelector('#say');
  const paint = () => { box.innerHTML = h`${history.map(m => h`<div class="bubble ${m.role === 'me' ? 'me' : ''}">${m.text}</div>`)}`; };

  const botTurn = async () => {
    const out = await run(msg, p.chatTurn({ scenario: brief, level: level(), history }), 'Sta scrivendo…');
    msg.innerHTML = '';
    history.push({ role: 'bot', text: out.reply });
    paint();
    speak(out.reply);
  };

  const send = async () => {
    stop?.(); stop = null;
    const text = say.value.trim();
    if (!text) return;
    history.push({ role: 'me', text });
    say.value = '';
    paint();
    await botTurn();
  };
  el.querySelector('#send').addEventListener('click', send);
  say.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  el.querySelector('#mic')?.addEventListener('click', e => {
    const btn = e.currentTarget;
    if (stop) { stop(); stop = null; btn.classList.remove('on'); return; }
    btn.classList.add('on');
    stop = listen({
      onText: t => { say.value = t; },
      onEnd: () => { btn.classList.remove('on'); stop = null; },
      onError: m => toast(m),
    });
    if (!stop) { btn.classList.remove('on'); toast('Microfono non disponibile'); }
  });
  el.querySelector('#end').addEventListener('click', async () => {
    stop?.();
    const review = el.querySelector('#review');
    if (!history.some(m => m.role === 'me')) { onDone?.(); return; }
    const out = await run(review, p.chatReview({ scenario: brief, level: level(), history }), 'Rileggo la conversazione…');
    addErrors(out.errors, 'talk');
    review.innerHTML = h`<div class="card stack" style="margin-top:16px"><h3>Correzioni</h3>
      <div>${md(out.comment)}</div>
      ${out.errors.length ? h`<ul class="list">${out.errors.map(e => h`<li><s class="wrong">${e.wrong}</s> → <span class="pen">${e.correct}</span><div class="small muted">${e.why}</div></li>`)}</ul>` : h`<p>Nessun errore vero: ottimo!</p>`}
      ${out.better.length ? h`<h3>Più naturale</h3><ul class="list">${out.better.map(b => h`<li><span class="muted">${b.said}</span> → <span class="hl">${b.natural}</span></li>`)}</ul>` : ''}
      <div class="row"><button class="btn" id="fin" type="button">${onDone ? 'Continua' : 'Nuova conversazione'}</button></div></div>`;
    review.querySelector('#fin').addEventListener('click', () => (onDone ? onDone() : conversation(el, {})));
  });
  await botTurn();
}

export function teachPicker(el, { onDone } = {}) {
  const s = getState();
  const studied = GRAMMAR.filter(t => ['doing', 'done'].includes(s.topics[t.id]?.status));
  const recent = Object.entries(s.topics).filter(([, t]) => t.lastAt).sort((a, b) => b[1].lastAt.localeCompare(a[1].lastAt)).map(([id]) => id)[0];
  const options = studied.length ? studied : GRAMMAR.filter(t => t.book === s.profile.book);
  el.innerHTML = h`<div class="field"><label for="tp">Argomento da spiegare</label><select id="tp">${options.map(t => h`<option value="${t.id}" ${t.id === recent ? 'selected' : ''}>${t.title}</option>`)}</select></div><div id="tbody"></div>`;
  const draw = () => teach(el.querySelector('#tbody'), topicById(el.querySelector('#tp').value), onDone);
  el.querySelector('#tp').addEventListener('change', draw);
  draw();
}
