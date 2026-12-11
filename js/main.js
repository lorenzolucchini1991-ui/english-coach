// Avvio, navigazione e router a hash (#vista o #vista/parametro).
import { initStore, getState } from './store.js';
import { hasKey } from './gemini.js';
import { h, raw } from './ui.js';
import { speak, canSpeak } from './speech.js';

const ICON = {
  today: '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/>',
  grammar: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>',
  vocab: '<rect x="3" y="6" width="14" height="12" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v10"/>',
  practice: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
  talk: '<path d="M4 5h16v11H9l-5 4z"/>',
  errors: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
  progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>',
};
const NAV = [
  ['today', 'Oggi'], ['grammar', 'Grammatica'], ['vocab', 'Vocabolario'], ['practice', 'Esercizi'],
  ['talk', 'Parla'], ['errors', 'Errori'], ['progress', 'Progressi'], ['settings', 'Impostazioni'],
];
const VIEWS = ['welcome', 'today', 'session', 'grammar', 'topic', 'errors', 'vocab', 'practice', 'talk', 'progress', 'settings'];
const PARENT = { topic: 'grammar', session: 'today' };

const app = document.getElementById('app');
const nav = document.getElementById('nav');

const TOP_ON_PHONE = ['errors', 'progress', 'settings'];
const nav2 = document.getElementById('nav2');
const link = (id, label, active) => h`<a href="#${id}" class="${TOP_ON_PHONE.includes(id) ? 'm-top' : ''}" ${active === id ? raw('aria-current="page"') : ''} aria-label="${label}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${raw(ICON[id])}</svg><span>${label}</span></a>`;
function renderNav(active) {
  nav.innerHTML = NAV.map(([id, label]) => link(id, label, active)).join('');
  nav2.innerHTML = NAV.filter(([id]) => TOP_ON_PHONE.includes(id)).map(([id, label]) => link(id, label, active)).join('');
}

export function parseHash(hash = location.hash) {
  const [view, ...rest] = hash.replace(/^#/, '').split('/');
  return { view: VIEWS.includes(view) ? view : 'today', param: rest.join('/') ? decodeURIComponent(rest.join('/')) : '' };
}

let renderSeq = 0;
async function route() {
  let { view, param } = parseHash();
  const s = getState();
  const ready = hasKey() && s.profile.level;
  if (!ready && view !== 'settings') view = 'welcome';
  if (ready && view === 'welcome' && !param) view = 'today';
  const seq = ++renderSeq;
  renderNav(PARENT[view] || view);
  nav.hidden = nav2.hidden = view === 'welcome';
  try {
    const mod = await import(`./views/${view}.js`);
    if (seq !== renderSeq) return;
    app.dataset.view = view;
    // Un contenitore nuovo a ogni pagina: i listener della pagina precedente spariscono con lei.
    const host = document.createElement('div');
    host.className = 'view';
    app.replaceChildren(host);
    await mod.render(host, param);
  } catch (e) {
    console.error(e);
    app.innerHTML = h`<div class="alert"><p>Questa pagina non si è caricata: ${String(e.message || e)}</p><a href="#today">Torna a Oggi</a></div>`;
  }
  app.dataset.ready = '1';
  if (seq === renderSeq) window.scrollTo(0, 0);
}

export const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };

document.addEventListener('click', e => {
  const b = e.target.closest('[data-say]');
  if (b) { e.preventDefault(); speak(b.dataset.say, { rate: b.dataset.rate ? Number(b.dataset.rate) : undefined }); }
});

function online() { document.getElementById('offline').hidden = navigator.onLine; }
addEventListener('online', online);
addEventListener('offline', online);

initStore();
document.documentElement.classList.toggle('no-tts', !canSpeak());
online();
addEventListener('hashchange', route);
route();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
