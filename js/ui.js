// Piccolo kit di interfaccia: html sicuro, messaggi, caricamento e il componente quiz.
import { ask, GeminiError } from './gemini.js';
import { p } from './prompts.js';
import { checkLocal } from './grade.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s ?? ''));
const val = v => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : v === null || v === undefined || v === false ? '' : esc(v));
// Template HTML: i valori interpolati sono sempre escapati, tranne raw(...) e altri h`...`.
export function h(strings, ...vals) {
  let out = strings[0];
  vals.forEach((v, i) => { out += val(v) + strings[i + 1]; });
  return new Raw(out);
}

// Markdown minimo e sicuro: **grassetto**, *corsivo*, `codice`, elenchi "- ", paragrafi.
export function md(text) {
  const inline = s => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
  const blocks = String(text ?? '').trim().split(/\n\s*\n/);
  return raw(blocks.map(b => {
    const lines = b.split('\n');
    if (lines.every(l => /^\s*[-•*]\s+/.test(l))) return `<ul>${lines.map(l => `<li>${inline(l.replace(/^\s*[-•*]\s+/, ''))}</li>`).join('')}</ul>`;
    return `<p>${lines.map(inline).join('<br>')}</p>`;
  }).join(''));
}

export function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2600);
}

export function confirm(msg, { ok = 'Sì', cancel = 'Annulla', danger = false } = {}) {
  return new Promise(resolve => {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = h`<div class="modal" role="dialog" aria-modal="true"><p>${msg}</p><div class="row" style="justify-content:flex-end"><button class="btn ghost" data-v="0">${cancel}</button><button class="btn ${danger ? 'red' : ''}" data-v="1">${ok}</button></div></div>`;
    const done = v => { back.remove(); resolve(v); };
    back.addEventListener('click', e => {
      if (e.target === back) return done(false);
      const b = e.target.closest('button[data-v]');
      if (b) done(b.dataset.v === '1');
    });
    document.body.append(back);
    back.querySelector('button[data-v="1"]').focus();
  });
}

export function loading(el, msg = 'Un attimo…') {
  el.innerHTML = h`<div class="loading" role="status">${msg}</div>`;
}

export function errorBox(el, err, retry) {
  const msg = err instanceof GeminiError ? err.message : 'Qualcosa è andato storto. Riprova.';
  if (!(err instanceof GeminiError)) console.warn(err);
  el.innerHTML = h`<div class="alert" role="alert"><p>${msg}</p>${retry ? h`<button class="btn small" type="button">Riprova</button>` : ''}${err?.code === 'nokey' || err?.code === 'badkey' || err?.code === 'model' ? h` <a href="#settings">Apri Impostazioni</a>` : ''}</div>`;
  el.querySelector('button')?.addEventListener('click', retry);
}

// Esegue una richiesta a Gemini mostrando caricamento ed errori dentro el.
export async function run(el, spec, msg) {
  loading(el, msg);
  try {
    return spec.validate(await ask(spec));
  } catch (e) {
    await new Promise(resolve => errorBox(el, e, resolve));
    return run(el, spec, msg);
  }
}

export const speakBtn = (text, label = 'Ascolta') =>
  h`<button class="icon-btn say" type="button" data-say="${text}" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg></button>`;

export const fillGap = (prompt, answer) => (String(prompt).includes('___') ? String(prompt).replace(/_{3,}/, answer || '…') : answer);

// ---------- quiz ----------
// items: [{id,type,prompt,options?,answer,accept?,why,topic,instruction?,errRef?}]
// onDone(results): [{item, given, ok, corrected, why, kind, topic, disputed}]
export function quiz(el, items, { onDone, level = 'B1', submitLabel = 'Correggi', doneLabel = 'Continua' } = {}) {
  const answers = new Map();
  el.innerHTML = h`<div class="quiz">
    ${items.map(it => h`<div class="q" data-id="${it.id}">
      ${it.instruction ? h`<div class="instr">${it.instruction}</div>` : ''}
      <div class="prompt">${it.prompt}</div>
      ${it.type === 'mc'
        ? h`<div class="opts" role="group">${it.options.map(o => h`<button type="button" class="opt" aria-pressed="false" data-v="${o}">${o}</button>`)}</div>`
        : it.type === 'open'
          ? h`<textarea rows="2" aria-label="Risposta" spellcheck="false" autocapitalize="off"></textarea>`
          : h`<input type="text" aria-label="Risposta" autocomplete="off" spellcheck="false" autocapitalize="off">`}
      <div class="fix" aria-live="polite"></div>
    </div>`)}
    <div class="quiz-msg"></div>
    <div class="quiz-foot"><button class="btn go" type="button">${submitLabel}</button><span class="quiz-score"></span></div>
  </div>`;
  const root = el.querySelector('.quiz');
  const qEl = id => root.querySelector(`.q[data-id="${CSS.escape(id)}"]`);

  root.addEventListener('click', e => {
    const opt = e.target.closest('.opt');
    if (opt && !root.classList.contains('graded')) {
      const q = opt.closest('.q');
      q.querySelectorAll('.opt').forEach(b => b.setAttribute('aria-pressed', String(b === opt)));
      answers.set(q.dataset.id, opt.dataset.v);
    }
  });
  root.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const inputs = [...root.querySelectorAll('input,textarea')];
    const next = inputs[inputs.indexOf(e.target) + 1];
    next ? next.focus() : root.querySelector('.go').focus();
  });

  const given = it => (it.type === 'mc' ? answers.get(it.id) || '' : qEl(it.id).querySelector('input,textarea').value);
  let results = null;

  const score = () => {
    const n = results.filter(r => r.ok || r.disputed).length;
    root.querySelector('.quiz-score').textContent = `${n} / ${results.length}`;
  };

  function paint() {
    root.classList.add('graded');
    root.querySelectorAll('input,textarea').forEach(i => { i.readOnly = true; });
    for (const r of results) {
      const q = qEl(r.item.id);
      const good = r.ok || r.disputed;
      q.classList.toggle('ok', good);
      q.classList.toggle('ko', !good);
      q.querySelector('.fix').innerHTML = good
        ? (r.disputed ? h`<p class="why">Segnata come giusta: non finisce tra i tuoi errori.</p>` : '')
        : h`<div>${r.given ? h`<s class="wrong">${r.given}</s> → ` : ''}<span class="pen">${r.corrected}</span></div>
            ${r.why ? h`<p class="why">${r.why}</p>` : ''}
            ${r.given ? h`<button type="button" class="link dispute">Gemini ha sbagliato</button>` : ''}`;
    }
    score();
    const go = root.querySelector('.go');
    go.textContent = doneLabel;
    go.disabled = false;
  }

  root.addEventListener('click', e => {
    const d = e.target.closest('.dispute');
    if (!d) return;
    const id = d.closest('.q').dataset.id;
    const r = results.find(x => x.item.id === id);
    r.disputed = true;
    paint();
  });

  async function grade() {
    const go = root.querySelector('.go');
    const msg = root.querySelector('.quiz-msg');
    msg.innerHTML = '';
    const local = items.map(it => ({ item: it, given: given(it).trim(), ok: checkLocal(it, given(it)) }));
    const pending = local.filter(r => r.ok === null);
    let judged = new Map();
    if (pending.length) {
      go.disabled = true;
      go.textContent = 'Correggo…';
      try {
        const spec = p.judge({ level, items: pending.map(r => ({ id: r.item.id, prompt: r.item.prompt, instruction: r.item.instruction, answer: r.item.answer, given: r.given })) });
        const out = spec.validate(await ask(spec));
        judged = new Map(out.results.map(x => [x.id, x]));
      } catch (e) {
        go.disabled = false;
        go.textContent = submitLabel;
        errorBox(msg, e, grade);
        return;
      }
    }
    results = local.map(r => {
      if (r.ok !== null) return { ...r, corrected: r.item.answer, why: r.item.why, kind: r.item.kind || 'other', topic: r.item.topic || null, disputed: false };
      const j = judged.get(r.item.id);
      if (!j) return { ...r, ok: false, corrected: r.item.answer, why: r.item.why, kind: r.item.kind || 'other', topic: r.item.topic || null, disputed: false };
      return { ...r, ok: j.ok, corrected: j.ok ? r.given : (j.corrected || r.item.answer), why: j.ok ? '' : (j.why || r.item.why), kind: j.kind, topic: j.topic || r.item.topic || null, disputed: false };
    });
    paint();
  }

  root.querySelector('.go').addEventListener('click', () => {
    if (!results) return grade();
    onDone?.(results);
  });
  return root;
}
