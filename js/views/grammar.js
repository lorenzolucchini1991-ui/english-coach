// Percorso di grammatica: i tre libri, argomento per argomento.
import { h } from '../ui.js';
import { getState, update } from '../store.js';
import { BOOKS, topicsOfBook, nextTopic } from '../syllabus.js';

export const STATUS = { todo: 'Da fare', doing: 'In corso', done: 'Fatto', known: 'Già noto' };
const STATUS_CLASS = { todo: '', doing: '', done: 'ok', known: 'ok' };
let tab = null;
let filter = 'all';

export function render(el) {
  const s = getState();
  tab ||= s.profile.book;
  const draw = () => {
    const st = getState();
    const topics = topicsOfBook(tab);
    const next = nextTopic(st.topics, tab);
    const doneN = topics.filter(t => ['done', 'known'].includes(st.topics[t.id]?.status)).length;
    const shown = topics.filter(t => {
      const status = st.topics[t.id]?.status || 'todo';
      return filter === 'all' || (filter === 'todo' ? !['done', 'known'].includes(status) : ['done', 'known'].includes(status));
    });
    el.innerHTML = h`
      <h1>Grammatica</h1>
      <p class="lead">Segui l’ordine del libro. Per ogni argomento: spiegazione, esercizi, correzione degli esercizi del libro e “spiegalo tu”.</p>
      <div class="tabs" role="tablist">${BOOKS.map(b => h`<button role="tab" type="button" data-book="${b.id}" aria-selected="${String(b.id === tab)}">${b.title}</button>`)}</div>
      <div class="row between" style="margin-bottom:14px">
        <div><strong>${doneN}</strong> su ${topics.length} argomenti fatti
          <div class="bar" style="width:min(320px,70vw);margin-top:6px"><span style="width:${Math.round((doneN / topics.length) * 100)}%"></span></div></div>
        ${tab !== st.profile.book ? h`<button class="btn small ghost" id="use" type="button">Usa come libro attuale</button>` : h`<span class="badge">Libro attuale</span>`}
      </div>
      ${next ? h`<div class="card row between" style="margin-bottom:18px"><div><div class="small muted">Prossimo argomento</div><strong>${next.title}</strong></div><a class="btn" href="#topic/${next.id}">Studia</a></div>` : h`<div class="alert info">Hai completato questo libro. Grande!</div>`}
      <div class="row" role="group" aria-label="Filtro">
        ${[['all', 'Tutti'], ['todo', 'Da fare'], ['done', 'Fatti']].map(([k, l]) => h`<button type="button" class="btn small ${filter === k ? '' : 'ghost'}" data-filter="${k}">${l}</button>`)}
      </div>
      <ul class="list">${shown.map(t => {
        const ts = st.topics[t.id] || {};
        const status = ts.status || 'todo';
        const pct = ts.total ? Math.round((ts.right / ts.total) * 100) : null;
        return h`<li class="row between">
          <div style="flex:1 1 260px"><a href="#topic/${t.id}"><strong>${t.title}</strong></a>
            <div class="small muted">${ts.unit ? `Unità ${ts.unit} · ` : ''}${pct !== null ? `${pct}% giuste su ${ts.total}` : 'nessun esercizio ancora'}</div></div>
          <div class="row"><span class="badge">${t.level}</span><span class="badge ${STATUS_CLASS[status]}">${STATUS[status]}</span></div>
        </li>`;
      })}</ul>`;
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-book]');
    if (b) { tab = b.dataset.book; draw(); return; }
    const f = e.target.closest('[data-filter]');
    if (f) { filter = f.dataset.filter; draw(); return; }
    if (e.target.closest('#use')) { update(d => { d.profile.book = tab; }); draw(); }
  });
  draw();
}
