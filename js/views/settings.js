// Impostazioni: Gemini, voce, spiegazioni, livello, Obsidian, backup.
import { h, toast, confirm, loading, errorBox } from '../ui.js';
import { getState, update, replaceState, exportBackup, importBackup, defaultState } from '../store.js';
import { getKey, setKey, testKey, listModels, DEFAULT_MODEL } from '../gemini.js';
import { LEVELS, BOOKS } from '../syllabus.js';
import { localDate } from '../srs.js';
import { canSpeak } from '../speech.js';
import * as ob from '../obsidian.js';
import { LEVEL_NAMES } from './welcome.js';

function download(name, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function render(el) {
  const s = getState();
  const key = getKey();
  const connected = await ob.isConnected();
  const folderName = connected ? await ob.folderName() : '';
  const model = s.settings.model || DEFAULT_MODEL;

  el.innerHTML = h`
    <h1>Impostazioni</h1>

    <section class="card stack">
      <h2 style="margin-top:0">Gemini</h2>
      <p>${key ? h`Chiave salvata in questo browser (termina con <code>${key.slice(-4)}</code>).` : h`<strong>Nessuna chiave.</strong> Creane una gratis su <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>.`}</p>
      <div class="row"><input id="key" type="password" style="flex:1 1 240px" placeholder="${key ? 'Nuova chiave (facoltativo)' : 'Incolla la chiave'}" autocomplete="off" spellcheck="false">
        <button class="btn" id="savekey" type="button">Salva e prova</button>${key ? h`<button class="btn ghost" id="delkey" type="button">Rimuovi</button>` : ''}</div>
      <div id="keymsg"></div>
      <div class="field"><label for="model">Modello</label>
        <div class="row"><select id="model" style="flex:1 1 240px"><option>${model}</option></select><button class="btn ghost small" id="models" type="button">Carica elenco modelli</button></div>
        <p class="small muted">Il modello “flash” è quello con più richieste gratuite. Cambialo solo se Gemini ti segnala che non è disponibile.</p></div>
    </section>

    <section class="card stack">
      <h2 style="margin-top:0">Voce e spiegazioni</h2>
      ${canSpeak() ? '' : h`<p class="alert">Questo browser non sa leggere ad alta voce: prova con Chrome o Edge.</p>`}
      <div class="row">
        <div class="field" style="flex:1 1 200px"><label for="voice">Accento</label><select id="voice"><option value="en-GB" ${s.settings.voice === 'en-GB' ? 'selected' : ''}>Britannico</option><option value="en-US" ${s.settings.voice === 'en-US' ? 'selected' : ''}>Americano</option></select></div>
        <div class="field" style="flex:1 1 200px"><label for="rate">Velocità: <span id="ratev">${s.settings.rate}</span></label><input id="rate" type="range" min="0.6" max="1.2" step="0.05" value="${s.settings.rate}" style="width:100%"></div>
        <button class="btn ghost small say" type="button" data-say="Hello! This is how I sound. Shall we practise a bit?">Prova la voce</button>
      </div>
      <div class="field"><label for="lang">Lingua delle spiegazioni</label><select id="lang">
        ${[['auto', 'Automatica (italiano fino al B2, poi inglese)'], ['it', 'Sempre in italiano'], ['en', 'Sempre in inglese']].map(([v, l]) => h`<option value="${v}" ${s.settings.explainLang === v ? 'selected' : ''}>${l}</option>`)}</select></div>
    </section>

    <section class="card stack">
      <h2 style="margin-top:0">Livello e libro</h2>
      <div class="row">
        <div class="field" style="flex:1 1 200px"><label for="level">Livello</label><select id="level">${LEVELS.map(l => h`<option value="${l}" ${s.profile.level === l ? 'selected' : ''}>${l} · ${LEVEL_NAMES[l]}</option>`)}</select></div>
        <div class="field" style="flex:1 1 240px"><label for="book">Libro attuale</label><select id="book">${BOOKS.map(b => h`<option value="${b.id}" ${s.profile.book === b.id ? 'selected' : ''}>${b.title}</option>`)}</select></div>
      </div>
      <p><a href="#welcome/level">Rifai il test di livello</a></p>
    </section>

    <section class="card stack">
      <h2 style="margin-top:0">Obsidian</h2>
      <p>L’app scrive le tue note (errori, argomenti, vocabolario, sessioni, progressi) e il backup in una cartella del tuo vault.</p>
      <div class="row">
        <div class="field" style="flex:1 1 200px"><label for="folder">Cartella nel vault</label><input id="folder" value="${s.settings.obsidianFolder}"></div>
        <div class="field" style="flex:1 1 200px"><label for="vault">Nome del vault</label><input id="vault" value="${s.settings.vaultName}" placeholder="es. Note"></div>
      </div>
      ${ob.supportsFolder()
        ? (connected
          ? h`<p>Collegato alla cartella <strong>${folderName}</strong>. Le note si aggiornano a fine sessione.</p>
             <div class="row"><button class="btn" id="sync" type="button">Aggiorna le note ora</button><button class="btn ghost" id="load" type="button">Carica i dati dal vault</button><button class="link" id="unlink" type="button">Scollega</button></div>`
          : h`<p class="small muted">Scegli la cartella principale del vault (quella che contiene la cartella .obsidian).</p><button class="btn" id="connect" type="button">Collega la cartella del vault</button>`)
        : h`<p class="small muted">Questo browser non può scrivere direttamente nella cartella (succede su telefono, Safari e Firefox). Apri ogni nota in Obsidian con un tocco, oppure scaricala.</p><div id="notes"></div>`}
      <div id="obmsg"></div>
    </section>

    <section class="card stack">
      <h2 style="margin-top:0">Backup</h2>
      <p>Il backup contiene tutti i tuoi dati tranne la chiave Gemini. Usalo per passare a un altro dispositivo o prima di aggiornare l’app.</p>
      <div class="row"><button class="btn" id="export" type="button">Esporta backup</button>
        <label class="btn ghost" for="import" style="margin:0">Importa backup</label><input id="import" type="file" accept="application/json,.json" style="position:absolute;opacity:0;width:1px;height:1px"></div>
      <div id="bkmsg"></div>
    </section>

    <section class="card stack">
      <h2 style="margin-top:0">Cancella tutto</h2>
      <p class="small muted">Elimina progressi, errori e vocabolario da questo browser. Esporta prima un backup.</p>
      <label style="font-weight:400"><input type="checkbox" id="keepkey" checked> Tieni la chiave Gemini</label>
      <div><button class="btn red" id="wipe" type="button">Cancella tutti i dati</button></div>
    </section>`;

  const $ = q => el.querySelector(q);
  const set = fn => update(d => fn(d));

  const drawNotes = () => {
    const box = $('#notes');
    if (!box) return;
    const st = getState();
    const notes = Object.entries(ob.buildNotes(st, st.settings.obsidianFolder));
    box.innerHTML = h`<ul class="list">${notes.map(([path, text], i) => h`<li class="row between"><span>${path}</span><span class="row">
      ${st.settings.vaultName && path.endsWith('.md') ? h`<a class="btn small" href="${ob.uriFor(st.settings.vaultName, path, text)}">Apri in Obsidian</a>` : ''}
      <button class="btn small ghost" type="button" data-dl="${i}">Scarica</button></span></li>`)}</ul>
      ${st.settings.vaultName ? '' : h`<p class="small muted">Scrivi il nome del vault per aprire le note direttamente in Obsidian.</p>`}`;
    box.onclick = e => { const b = e.target.closest('[data-dl]'); if (b) { const [path, text] = notes[Number(b.dataset.dl)]; download(path.split('/').pop(), text, path.endsWith('.md') ? 'text/markdown' : 'application/json'); } };
  };
  drawNotes();

  $('#savekey').addEventListener('click', async () => {
    const k = $('#key').value.trim();
    const msg = $('#keymsg');
    if (!k) { msg.innerHTML = h`<div class="alert">Incolla la chiave.</div>`; return; }
    loading(msg, 'Provo la chiave…');
    try { await testKey(k); toast('Chiave salvata'); render(el); } catch (e) { errorBox(msg, e); }
  });
  $('#delkey')?.addEventListener('click', async () => {
    if (await confirm('Rimuovere la chiave Gemini da questo browser?', { ok: 'Rimuovi', danger: true })) { setKey(''); render(el); }
  });
  $('#models').addEventListener('click', async () => {
    const sel = $('#model');
    const btn = $('#models');
    btn.disabled = true; btn.textContent = 'Carico…';
    try {
      const names = await listModels();
      sel.innerHTML = h`${names.map(n => h`<option ${n === model ? 'selected' : ''}>${n}</option>`)}`;
      btn.textContent = 'Elenco aggiornato';
    } catch (e) { errorBox($('#keymsg'), e); btn.textContent = 'Carica elenco modelli'; }
    btn.disabled = false;
  });
  $('#model').addEventListener('change', e => { set(d => { d.settings.model = e.target.value; }); toast('Modello cambiato'); });
  $('#voice').addEventListener('change', e => set(d => { d.settings.voice = e.target.value; }));
  $('#rate').addEventListener('input', e => { $('#ratev').textContent = e.target.value; });
  $('#rate').addEventListener('change', e => set(d => { d.settings.rate = Number(e.target.value); }));
  $('#lang').addEventListener('change', e => set(d => { d.settings.explainLang = e.target.value; }));
  $('#level').addEventListener('change', e => set(d => { d.profile.level = e.target.value; }));
  $('#book').addEventListener('change', e => set(d => { d.profile.book = e.target.value; }));
  $('#folder').addEventListener('change', e => { set(d => { d.settings.obsidianFolder = ob.safeName(e.target.value) || 'English'; }); drawNotes(); });
  $('#vault').addEventListener('change', e => { set(d => { d.settings.vaultName = e.target.value.trim(); }); drawNotes(); });

  const obmsg = $('#obmsg');
  // Prima di scrivere guarda se nel vault c'è già un backup (es. da un altro dispositivo): mai sovrascriverlo senza chiedere.
  $('#connect')?.addEventListener('click', async () => {
    try {
      await ob.connectFolder();
      const folder = getState().settings.obsidianFolder;
      const text = await ob.readBackupFromFolder(folder);
      if (text) {
        let next = null;
        try { next = importBackup(text); } catch { /* backup illeggibile: lo lasciamo dov'è */ }
        if (next && await confirm(`Nel vault c’è già un backup (salvato il ${String(next.savedAt || '').slice(0, 10) || '?'}). Caricarlo in questo browser? È la scelta giusta se hai già usato l’app su un altro dispositivo.`, { ok: 'Carica', cancel: 'Non ora' })) {
          replaceState(next);
          await ob.writeNotes(ob.buildNotes(getState(), getState().settings.obsidianFolder));
          toast('Dati caricati dal vault');
        } else {
          toast('Cartella collegata. Il backup del vault non è stato toccato.');
        }
      } else {
        await ob.writeNotes(ob.buildNotes(getState(), folder));
        toast('Cartella collegata e note scritte');
      }
      render(el);
    } catch (e) { if (e?.name !== 'AbortError') obmsg.innerHTML = h`<div class="alert">Non riesco a usare la cartella: ${e.message}</div>`; }
  });
  $('#sync')?.addEventListener('click', async () => {
    try { const n = await ob.writeNotes(ob.buildNotes(getState(), getState().settings.obsidianFolder)); toast(`${n} file aggiornati`); }
    catch (e) { obmsg.innerHTML = h`<div class="alert">${e.message}</div>`; }
  });
  $('#load')?.addEventListener('click', async () => {
    const text = await ob.readBackupFromFolder(getState().settings.obsidianFolder);
    if (!text) { obmsg.innerHTML = h`<div class="alert">Nel vault non c’è ancora un backup.</div>`; return; }
    try {
      const next = importBackup(text);
      if (await confirm(`Sostituire i dati di questo browser con il backup del vault (salvato il ${String(next.savedAt || '').slice(0, 10) || '?'})?`, { ok: 'Carica' })) { replaceState(next); toast('Dati caricati dal vault'); render(el); }
    } catch (e) { obmsg.innerHTML = h`<div class="alert">${e.message}</div>`; }
  });
  $('#unlink')?.addEventListener('click', async () => { await ob.disconnectFolder(); render(el); });

  $('#export').addEventListener('click', () => download(`english-coach-backup-${localDate()}.json`, exportBackup(getState())));
  $('#import').addEventListener('change', async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const msg = $('#bkmsg');
    let next;
    try { next = importBackup(await file.text()); } catch (err) { msg.innerHTML = h`<div class="alert" role="alert">${err.message}: il file non è un backup di English Coach. I tuoi dati non sono stati toccati.</div>`; return; }
    if (await confirm('Sostituire i dati di questo browser con quelli del backup?', { ok: 'Importa' })) { replaceState(next); toast('Backup importato'); render(el); }
  });
  $('#wipe').addEventListener('click', async () => {
    if (!(await confirm('Cancellare tutti i progressi, gli errori e il vocabolario?', { ok: 'Continua', danger: true }))) return;
    if (!(await confirm('Sei sicuro? L’operazione non si può annullare.', { ok: 'Cancella tutto', danger: true }))) return;
    if (!$('#keepkey').checked) setKey('');
    replaceState(defaultState());
    location.hash = '#welcome';
  });
}
