// Note per Obsidian: costruzione del Markdown, scrittura nella cartella del vault, link obsidian://.
import { exportBackup } from './store.js';
import { topicById, kindLabel, BOOKS, GRAMMAR } from './syllabus.js';

export const BACKUP_FILE = 'english-coach-backup.json';

export const safeName = s => String(s).replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim();
export const cell = s => String(s ?? '').replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
const it = d => (d ? d.split('-').reverse().join('/') : '');
const front = (extra = '') => `---\ntags: [english]\n${extra}---\n\n`;
const topicLink = id => { const t = topicById(id); return t ? `[[Grammatica/${safeName(t.title)}|${t.title}]]` : ''; };
const table = (head, rows) => rows.length
  ? `| ${head.join(' | ')} |\n| ${head.map(() => '---').join(' | ')} |\n${rows.map(r => `| ${r.map(cell).join(' | ')} |`).join('\n')}\n`
  : '_Nessuno._\n';

function errorsNote(s) {
  const active = s.errors.filter(e => !e.mastered);
  const mastered = s.errors.filter(e => e.mastered);
  const groups = new Map();
  for (const e of active) { const k = topicById(e.topic) ? e.topic : ''; groups.set(k, [...(groups.get(k) || []), e]); }
  const row = e => [e.wrong, e.correct, e.why, kindLabel(e.kind), String(e.count), it(e.due)];
  let md = front() + `# Errori\n\nDa superare: **${active.length}** · Superati: **${mastered.length}**\n\n`;
  for (const [k, list] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
    md += `## ${k ? topicLink(k) : 'Senza argomento'}\n\n` + table(['Sbagliato', 'Corretto', 'Perché', 'Tipo', 'Volte', 'Prossimo ripasso'], list.sort((a, b) => b.count - a.count).map(row)) + '\n';
  }
  md += `## Superati\n\n` + table(['Sbagliato', 'Corretto', 'Perché', 'Tipo'], mastered.map(e => [e.wrong, e.correct, e.why, kindLabel(e.kind)]));
  return md;
}

function topicNote(s, id) {
  const t = topicById(id);
  const ts = s.topics[id] || {};
  const ex = ts.explanation;
  const errs = s.errors.filter(e => e.topic === id);
  const book = BOOKS.find(b => b.id === t.book);
  const near = GRAMMAR.filter(g => g.book === t.book);
  const i = near.findIndex(g => g.id === id);
  const links = [near[i - 1], near[i + 1]].filter(Boolean).map(g => `[[Grammatica/${safeName(g.title)}|${g.title}]]`);
  let md = front(`libro: "${book.title}"\nlivello: ${t.level}\nunita: "${ts.unit || ''}"\nstato: ${ts.status || 'todo'}\n`) + `# ${t.title}\n\n`;
  if (ts.total) md += `Esercizi: ${ts.right}/${ts.total} giusti (${Math.round((ts.right / ts.total) * 100)}%)\n\n`;
  if (ex) {
    md += `## Spiegazione\n\n${ex.summary}\n\n${ex.rules.map(r => `- ${r}`).join('\n')}\n\n`;
    if (ex.examples?.length) md += `### Esempi\n\n${ex.examples.map(e => `- **${e.en}** — ${e.it}`).join('\n')}\n\n`;
    if (ex.mistakes?.length) md += `### Errori tipici\n\n${ex.mistakes.map(m => `- ~~${m.wrong}~~ → **${m.right}** (${m.why})`).join('\n')}\n\n`;
  }
  md += `## I miei errori\n\n` + table(['Sbagliato', 'Corretto', 'Perché', 'Volte', 'Stato'], errs.map(e => [e.wrong, e.correct, e.why, String(e.count), e.mastered ? 'superato' : 'da superare']));
  if (ts.teach?.length) md += `\n## Spiegalo tu\n\n${ts.teach.map(x => `- ${it(x.date)}: ${x.score}/10`).join('\n')}\n`;
  if (links.length) md += `\nVedi anche: ${links.join(' · ')} · [[Errori]]\n`;
  return md;
}

function vocabNote(s) {
  const list = [...s.vocab].sort((a, b) => a.en.localeCompare(b.en));
  return front() + `# Vocabolario\n\n${list.length} parole ed espressioni.\n\n` +
    table(['Inglese', 'Italiano', 'Tipo', 'Pronuncia', 'Esempio', 'Scatola'], list.map(c => [c.en, c.it, c.pos, c.ipa, c.example, String(c.box + 1)]));
}

function progressNote(s) {
  const done = BOOKS.map(b => { const all = GRAMMAR.filter(t => t.book === b.id); return [b.title, `${all.filter(t => ['done', 'known'].includes(s.topics[t.id]?.status)).length}/${all.length}`]; });
  const levelTests = s.tests.filter(t => t.kind !== 'warmup');
  return front() + `# Progressi\n\nLivello attuale: **${s.profile.level || '—'}** · Giorni di fila: **${s.streak.count}** · Sessioni: **${s.sessions.length}**\n\n` +
    `## Libri\n\n` + table(['Libro', 'Argomenti fatti'], done) +
    `\n## Test di livello\n\n` + table(['Data', 'Tipo', 'Punteggio', 'Livello'], levelTests.map(t => [it(t.date), t.kind === 'placement' ? 'iniziale' : 'mensile', `${t.score}/${t.total}`, t.level || ''])) +
    `\n## Test d’ingresso (ultimi 30)\n\n` + table(['Data', 'Punteggio'], s.tests.filter(t => t.kind === 'warmup').slice(-30).map(t => [it(t.date), `${t.score}/${t.total}`])) +
    `\n[[Errori]] · [[Vocabolario]] · [[Letture]]\n`;
}

function readingNote(s) {
  const books = [...new Set(s.journal.map(e => e.book))];
  let md = front() + `# Letture\n\n`;
  for (const b of books) {
    md += `## ${b}\n\n`;
    for (const e of s.journal.filter(x => x.book === b)) {
      md += `### Capitolo ${e.chapter || '?'} · ${it(e.date)}${e.score !== null && e.score !== undefined ? ` · ${e.score}/10` : ''}\n\n`;
      if (e.words?.length) md += `Parole nuove: ${e.words.join(', ')}\n\n`;
      if (e.corrected || e.summary) md += `> ${(e.corrected || e.summary).replace(/\n/g, '\n> ')}\n\n`;
    }
  }
  if (s.readings?.length) md += `## Micro-letture\n\n` + table(['Data', 'Titolo', 'Tema', 'Punteggio'], s.readings.map(r => [it(r.date), r.title, r.theme, r.total ? `${r.score}/${r.total}` : '']));
  return md;
}

function sessionNote(list) {
  return front() + `# Sessione del ${it(list[0].date)}\n\n` + list.map((x, i) => {
    const t = topicById(x.topicId);
    return `## Sessione ${i + 1}\n\n- Test d’ingresso: ${x.warmup ? `${x.warmup.score}/${x.warmup.total}` : 'saltato'}\n- Argomento: ${t ? topicLink(x.topicId) : '—'}\n- Parole ripassate: ${x.reviewed ?? 0}\n- Attività: ${x.activity || 'saltata'}\n- Nuovi errori: ${x.newErrors ?? 0}\n`;
  }).join('\n') + `\n[[Errori]] · [[Progressi]]\n`;
}

export function buildNotes(s, folder = 'English') {
  const f = safeName(folder) || 'English';
  const notes = {
    [`${f}/Errori.md`]: errorsNote(s),
    [`${f}/Vocabolario.md`]: vocabNote(s),
    [`${f}/Progressi.md`]: progressNote(s),
    [`${f}/Letture.md`]: readingNote(s),
    [`${f}/${BACKUP_FILE}`]: exportBackup(s),
  };
  const ids = new Set([...Object.entries(s.topics).filter(([, t]) => ['doing', 'done'].includes(t.status)).map(([id]) => id), ...s.errors.map(e => e.topic)]);
  for (const id of ids) if (topicById(id)) notes[`${f}/Grammatica/${safeName(topicById(id).title)}.md`] = topicNote(s, id);
  const byDate = new Map();
  for (const x of s.sessions) byDate.set(x.date, [...(byDate.get(x.date) || []), x]);
  for (const [d, list] of byDate) notes[`${f}/Sessioni/${d}.md`] = sessionNote(list);
  return notes;
}

export const uriFor = (vault, path, content) =>
  `obsidian://new?vault=${encodeURIComponent(vault)}&file=${encodeURIComponent(path.replace(/\.md$/, ''))}&content=${encodeURIComponent(content)}&overwrite=true`;

// ---------- cartella del vault (Chrome/Edge su computer) ----------
export const supportsFolder = () => typeof globalThis.showDirectoryPicker === 'function';

function idb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('ec-db', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('handles');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function idbDo(mode, fn) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('handles', mode);
    const req = fn(tx.objectStore('handles'));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}
// La cartella resta in memoria per questa visita anche se IndexedDB non riesce a salvarla.
let current = null;
const getHandle = async () => current || idbDo('readonly', st => st.get('vault')).catch(() => null);

export async function connectFolder() {
  const handle = await showDirectoryPicker({ id: 'ec-vault', mode: 'readwrite' });
  current = handle;
  await idbDo('readwrite', st => st.put(handle, 'vault')).catch(e => console.warn('Cartella non ricordata:', e));
  return handle.name;
}
export async function disconnectFolder() { current = null; await idbDo('readwrite', st => st.delete('vault')).catch(() => {}); }
export async function isConnected() { return supportsFolder() && !!(await getHandle()); }
export async function folderName() { return (await getHandle())?.name || ''; }

async function permitted(handle) {
  const opts = { mode: 'readwrite' };
  if ((await handle.queryPermission?.(opts)) === 'granted') return true;
  return (await handle.requestPermission?.(opts)) === 'granted';
}

export async function writeNotes(notes) {
  const root = await getHandle();
  if (!root) throw new Error('Cartella non collegata');
  if (!(await permitted(root))) throw new Error('Permesso negato per la cartella');
  for (const [path, content] of Object.entries(notes)) {
    const parts = path.split('/');
    let dir = root;
    for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true });
    const fh = await dir.getFileHandle(parts.at(-1), { create: true });
    const w = await fh.createWritable();
    await w.write(content);
    await w.close();
  }
  return Object.keys(notes).length;
}

export async function readBackupFromFolder(folder = 'English') {
  const root = await getHandle();
  if (!root || !(await permitted(root))) return null;
  try {
    const dir = await root.getDirectoryHandle(safeName(folder) || 'English');
    const fh = await dir.getFileHandle(BACKUP_FILE);
    return await (await fh.getFile()).text();
  } catch { return null; }
}
