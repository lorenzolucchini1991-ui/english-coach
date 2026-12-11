// Pagina "Oggi": cosa c'è da fare, sessione giornaliera, scorciatoie.
import { h } from '../ui.js';
import { getState } from '../store.js';
import { localDate, addDays, dueErrors, dueCards } from '../srs.js';
import { nextTopic, BOOKS } from '../syllabus.js';
import { ACTIVITIES } from './practice.js';

const dateIt = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

export function render(el) {
  const s = getState();
  const today = localDate();
  const errs = dueErrors(s.errors, today, 999).length;
  const cards = dueCards(s.vocab, today).length;
  const next = nextTopic(s.topics, s.profile.book);
  const book = BOOKS.find(b => b.id === s.profile.book);
  const doneToday = s.sessions.some(x => x.date === today);
  const resume = s.current && s.current.date === today;
  const monthly = !s.profile.lastLevelTestAt || s.profile.lastLevelTestAt <= addDays(today, -30);
  const last = s.sessions.at(-1);

  el.innerHTML = h`
    <p class="pen" style="margin:0 0 4px">${dateIt.format(new Date())}</p>
    <h1>Oggi</h1>
    <div class="row" style="margin-bottom:20px">
      <span class="badge">Livello ${s.profile.level}</span>
      ${s.streak.count ? h`<span class="badge ${s.streak.last === today || s.streak.last === addDays(today, -1) ? 'ok' : ''}">${s.streak.count} ${s.streak.count === 1 ? 'giorno' : 'giorni'} di fila</span>` : ''}
    </div>

    ${monthly ? h`<div class="alert info row between"><span>È passato un mese dall’ultimo test di livello: vediamo quanto sei cresciuto.</span><a class="btn small" href="#welcome/level">Test di livello</a></div>` : ''}

    <section class="card ruled" style="padding:22px 24px">
      ${doneToday && !resume
        ? h`<h2 style="margin-top:0">Sessione di oggi completata ✓</h2><p>Ottimo lavoro. Puoi fare un’altra sessione o un’attività libera.</p><a class="btn ghost" href="#session">Un’altra sessione</a>`
        : h`<h2 style="margin-top:0">${resume ? 'Hai una sessione in corso' : 'La sessione di oggi'}</h2>
          <p class="muted">Circa 30 minuti: test d’ingresso, grammatica, ripasso del vocabolario, un’attività. Ogni passo si può saltare.</p>
          <a class="btn" href="#session">${resume ? 'Riprendi la sessione' : 'Inizia la sessione'}</a>`}
    </section>

    <div class="grid" style="margin-top:18px">
      <a class="card" href="#errors" style="text-decoration:none;color:inherit"><div class="kpi" style="color:${errs ? 'var(--red)' : 'var(--ok)'}">${errs}</div><div class="muted">errori da ripassare</div></a>
      <a class="card" href="#vocab" style="text-decoration:none;color:inherit"><div class="kpi">${cards}</div><div class="muted">parole da ripassare</div></a>
      <a class="card" href="${next ? `#topic/${next.id}` : '#grammar'}" style="text-decoration:none;color:inherit"><div class="small muted">${book.title}</div><strong>${next ? next.title : 'Libro completato!'}</strong><div class="muted small">prossimo argomento</div></a>
    </div>

    <h2>Attività libere</h2>
    <div class="grid">
      ${ACTIVITIES.map(a => h`<a class="card" style="text-decoration:none;color:inherit" href="#practice/${a.id}"><strong style="color:var(--blue)">${a.title}</strong><div class="small muted">${a.text}</div></a>`)}
      <a class="card" style="text-decoration:none;color:inherit" href="#talk"><strong style="color:var(--blue)">Conversazione</strong><div class="small muted">Parla in situazioni reali.</div></a>
    </div>

    ${last ? h`<p class="muted small" style="margin-top:22px">Ultima sessione: ${last.date.split('-').reverse().join('/')}${last.warmup ? ` · test d’ingresso ${last.warmup.score}/${last.warmup.total}` : ''}${last.newErrors ? ` · ${last.newErrors} nuovi errori` : ''}</p>` : ''}`;
}
