// Archivio degli errori: cosa sbagli, perché, quando torna, esercizi mirati.
import { h, quiz, run, confirm, toast } from '../ui.js';
import { getState, update } from '../store.js';
import { p } from '../prompts.js';
import { ERROR_KINDS, kindLabel, topicById } from '../syllabus.js';
import { localDate, focusErrors } from '../srs.js';
import { applyResults, level } from '../learn.js';

const STATES = [['active', 'Da superare'], ['due', 'Da ripassare oggi'], ['mastered', 'Superati'], ['all', 'Tutti']];
const fmt = d => (d ? d.split('-').reverse().slice(0, 2).join('/') : '');

export function render(el) {
  const f = { state: 'active', kind: '', topic: '' };

  const draw = () => {
    const { errors } = getState();
    const today = localDate();
    const active = errors.filter(e => !e.mastered);
    const due = active.filter(e => e.due <= today);
    const mastered = errors.filter(e => e.mastered);
    const byKind = ERROR_KINDS.map(k => ({ ...k, n: active.filter(e => e.kind === k.id).length })).filter(k => k.n).sort((a, b) => b.n - a.n);
    const maxK = Math.max(1, ...byKind.map(k => k.n));
    const topics = [...new Set(errors.map(e => e.topic).filter(Boolean))].map(topicById).filter(Boolean);
    const shown = errors.filter(e =>
      (f.state === 'all' || (f.state === 'mastered' ? e.mastered : f.state === 'due' ? !e.mastered && e.due <= today : !e.mastered)) &&
      (!f.kind || e.kind === f.kind) && (!f.topic || e.topic === f.topic))
      .sort((a, b) => b.count - a.count || String(b.last).localeCompare(String(a.last)));

    el.innerHTML = h`
      <h1>I tuoi errori</h1>
      <p class="lead">Ogni errore torna a intervalli crescenti (1, 3, 7, 14, 30 giorni) ed è superato dopo 3 risposte giuste in giorni diversi.</p>
      ${!errors.length ? h`<div class="empty"><p><strong>Nessun errore salvato.</strong></p><p>Quando sbagli in un esercizio, l’errore arriva qui con la sua spiegazione.</p></div>` : h`
      <div class="grid kpis" style="margin-bottom:18px">
        <div class="card"><div class="kpi">${active.length}</div><div class="muted">da superare</div></div>
        <div class="card"><div class="kpi" style="color:var(--red)">${due.length}</div><div class="muted">da ripassare oggi</div></div>
        <div class="card"><div class="kpi" style="color:var(--ok)">${mastered.length}</div><div class="muted">superati</div></div>
      </div>
      ${active.length ? h`<div class="card stack" style="margin-bottom:18px">
        <div class="row between"><h2 style="margin:0">Le tue abitudini da correggere</h2><button class="btn" id="drill" type="button">Esercizi mirati</button></div>
        ${byKind.map(k => h`<div><div class="row between small"><span>${k.label}</span><span class="num">${k.n}</span></div><div class="bar red"><span style="width:${(k.n / maxK) * 100}%"></span></div></div>`)}
      </div>` : ''}
      <div id="drillbox"></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr));margin-bottom:6px">
        <div class="field"><label for="fstate">Mostra</label><select id="fstate">${STATES.map(([k, l]) => h`<option value="${k}" ${f.state === k ? 'selected' : ''}>${l}</option>`)}</select></div>
        <div class="field"><label for="fkind">Tipo</label><select id="fkind"><option value="">Tutti i tipi</option>${ERROR_KINDS.map(k => h`<option value="${k.id}" ${f.kind === k.id ? 'selected' : ''}>${k.label}</option>`)}</select></div>
        <div class="field"><label for="ftopic">Argomento</label><select id="ftopic"><option value="">Tutti gli argomenti</option>${topics.map(t => h`<option value="${t.id}" ${f.topic === t.id ? 'selected' : ''}>${t.title}</option>`)}</select></div>
      </div>
      ${shown.length ? h`<ul class="list">${shown.map(e => h`<li data-id="${e.id}">
        <div><s class="wrong">${e.wrong}</s></div>
        <div><span class="hl">${e.correct}</span></div>
        ${e.why ? h`<div class="small" style="margin-top:4px">${e.why}</div>` : ''}
        <div class="row small muted" style="margin-top:6px">
          <span class="badge red">${kindLabel(e.kind)}</span>
          ${e.topic && topicById(e.topic) ? h`<a href="#topic/${e.topic}">${topicById(e.topic).title}</a>` : ''}
          <span>${e.count === 1 ? '1 volta' : `${e.count} volte`}</span>
          <span>${e.mastered ? 'superato' : `prossimo ripasso ${e.due <= today ? 'oggi' : fmt(e.due)}`}</span>
          <span>${'●'.repeat(e.winDays?.length || 0)}${'○'.repeat(Math.max(0, 3 - (e.winDays?.length || 0)))}</span>
          <button type="button" class="link del" style="margin-left:auto">Elimina</button>
        </div></li>`)}</ul>` : h`<div class="empty">Nessun errore con questi filtri.</div>`}`}`;
  };

  el.addEventListener('change', e => {
    if (e.target.id === 'fstate') f.state = e.target.value;
    else if (e.target.id === 'fkind') f.kind = e.target.value;
    else if (e.target.id === 'ftopic') f.topic = e.target.value;
    else return;
    draw();
  });

  el.addEventListener('click', async e => {
    const del = e.target.closest('.del');
    if (del) {
      const id = del.closest('li').dataset.id;
      if (await confirm('Eliminare questo errore dall’archivio?', { ok: 'Elimina', danger: true })) {
        update(d => { d.errors = d.errors.filter(x => x.id !== id); });
        toast('Errore eliminato');
        draw();
      }
      return;
    }
    if (e.target.closest('#drill')) {
      const box = el.querySelector('#drillbox');
      const focus = focusErrors(getState().errors, 8);
      const out = await run(box, p.exercises({ level: level(), count: Math.min(8, Math.max(4, focus.length)), focus, topics: [...new Set(focus.map(x => x.topic).filter(Boolean))] }), 'Preparo esercizi sui tuoi errori…');
      box.innerHTML = h`<div class="card" style="margin-bottom:18px"><h2 style="margin-top:0">Esercizi mirati</h2><div id="qz"></div></div>`;
      quiz(box.querySelector('#qz'), out.items, {
        level: level(),
        onDone: results => {
          applyResults(results, 'drill');
          draw();
          toast('Ripasso registrato');
          el.querySelector('#drillbox').innerHTML = h`<div class="alert info">Ripasso registrato: gli errori ripassati tornano più avanti.</div>`;
        },
      });
    }
  });
  draw();
}
