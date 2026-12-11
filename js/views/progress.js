// Progressi: livello, test d'ingresso nel tempo, libri, vocabolario, tipi di errore.
import { h } from '../ui.js';
import { getState } from '../store.js';
import { BOOKS, GRAMMAR, ERROR_KINDS, topicById } from '../syllabus.js';
import { VOCAB_INTERVALS } from '../srs.js';
import { LEVEL_NAMES } from './welcome.js';

const bars = rows => {
  const max = Math.max(1, ...rows.map(r => r.max ?? r.n));
  return h`${rows.map(r => h`<div style="margin-bottom:10px"><div class="row between small"><span>${r.label}</span><span class="num">${r.text ?? r.n}</span></div><div class="bar ${r.red ? 'red' : ''}"><span style="width:${(r.n / (r.max ?? max)) * 100}%"></span></div></div>`)}`;
};

export function render(el) {
  const s = getState();
  const warm = s.tests.filter(t => t.kind === 'warmup' && t.total).slice(-30);
  const levelTests = s.tests.filter(t => t.kind !== 'warmup');
  const active = s.errors.filter(e => !e.mastered);
  const weak = Object.entries(s.topics).filter(([id, t]) => t.total >= 3 && topicById(id)).map(([id, t]) => ({ id, pct: t.right / t.total, t })).sort((a, b) => a.pct - b.pct).slice(0, 5);
  const avg = warm.length ? Math.round((warm.reduce((a, t) => a + t.score / t.total, 0) / warm.length) * 100) : null;

  el.innerHTML = h`
    <h1>Progressi</h1>
    <div class="grid kpis" style="margin-bottom:22px">
      <div class="card"><div class="kpi">${s.profile.level || '—'}</div><div class="muted">${LEVEL_NAMES[s.profile.level] || ''}</div></div>
      <div class="card"><div class="kpi">${s.streak.count}</div><div class="muted">giorni di fila</div></div>
      <div class="card"><div class="kpi">${s.sessions.length}</div><div class="muted">sessioni fatte</div></div>
      <div class="card"><div class="kpi">${s.vocab.length}</div><div class="muted">parole nel mazzo</div></div>
      <div class="card"><div class="kpi" style="color:var(--ok)">${s.errors.filter(e => e.mastered).length}</div><div class="muted">errori superati</div></div>
    </div>

    <section class="card">
      <div class="row between"><h2 style="margin:0">Test d’ingresso</h2>${avg !== null ? h`<span class="muted">media ${avg}%</span>` : ''}</div>
      ${warm.length ? h`<div class="fig" id="chart" role="img" aria-label="Percentuale di risposte giuste nei test d’ingresso"></div><p class="legend">Percentuale di risposte giuste, ultime ${warm.length} sessioni.</p>`
        : h`<div class="empty">Fai la prima sessione per vedere l’andamento.</div>`}
    </section>

    <div class="grid" style="margin-top:16px;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))">
      <section class="card"><h2 style="margin-top:0">Libri</h2>
        ${bars(BOOKS.map(b => { const all = GRAMMAR.filter(t => t.book === b.id); const n = all.filter(t => ['done', 'known'].includes(s.topics[t.id]?.status)).length; return { label: b.title, n, max: all.length, text: `${n}/${all.length}` }; }))}</section>
      <section class="card"><h2 style="margin-top:0">Vocabolario</h2>
        ${s.vocab.length ? bars(VOCAB_INTERVALS.map((_, i) => ({ label: ['Nuove', 'In apprendimento', 'Quasi', 'Sicure', 'Imparate'][i], n: s.vocab.filter(c => c.box === i).length }))) : h`<p class="muted">Ancora nessuna parola.</p>`}</section>
      <section class="card"><h2 style="margin-top:0">Errori da superare</h2>
        ${active.length ? bars(ERROR_KINDS.map(k => ({ label: k.label, n: active.filter(e => e.kind === k.id).length, red: true })).filter(r => r.n).sort((a, b) => b.n - a.n)) : h`<p class="muted">Nessun errore attivo.</p>`}</section>
      <section class="card"><h2 style="margin-top:0">Argomenti più difficili</h2>
        ${weak.length ? h`<ul class="list">${weak.map(w => h`<li class="row between"><a href="#topic/${w.id}">${topicById(w.id).title}</a><span class="num">${Math.round(w.pct * 100)}%</span></li>`)}</ul>` : h`<p class="muted">Servono almeno 3 esercizi per argomento.</p>`}</section>
    </div>

    <h2>Test di livello</h2>
    ${levelTests.length ? h`<ul class="list">${levelTests.map(t => h`<li class="row between"><span>${t.date.split('-').reverse().join('/')} · ${t.kind === 'placement' ? 'iniziale' : 'mensile'}</span><strong>${t.level || ''} <span class="muted">(${t.score}/${t.total})</span></strong></li>`)}</ul>` : h`<p class="muted">Nessun test ancora.</p>`}
    <p><a class="btn ghost" href="#welcome/level">Fai il test di livello</a></p>`;

  const fig = el.querySelector('#chart');
  if (!fig) return;
  const pts = warm.map(t => t.score / t.total);
  const draw = () => {
    const W = fig.clientWidth, H = fig.clientHeight, padL = 40, padR = 14, padT = 22, padB = 22;
    const x = i => padL + (pts.length === 1 ? (W - padL - padR) / 2 : (i / (pts.length - 1)) * (W - padL - padR));
    const y = v => padT + (1 - v) * (H - padT - padB);
    const grid = [0, 0.5, 1].map(v => `<line x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${v * 100}%</text>`).join('');
    const line = pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const dots = pts.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="${W < 520 ? 3 : 4}" fill="var(--paper)" stroke="var(--blue)" stroke-width="2"/>`).join('');
    const lastLbl = `<text x="${x(pts.length - 1)}" y="${y(pts.at(-1)) - 10}" text-anchor="${pts.length === 1 ? 'middle' : 'end'}" font-size="13" font-weight="700" fill="var(--blue)">${Math.round(pts.at(-1) * 100)}%</text>`;
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${grid}<polyline points="${line}" fill="none" stroke="var(--blue)" stroke-width="2.5" stroke-linejoin="round"/>${dots}${lastLbl}</svg>`;
  };
  const ro = new ResizeObserver(draw);
  ro.observe(fig);
}
