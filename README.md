# English Coach

Il tuo quaderno d’inglese: grammatica che segue i libri di Murphy (*Essential Grammar in Use* → *English Grammar in Use* → *Advanced Grammar in Use*), vocabolario sullo stile di *English Vocabulary in Use*, traduzioni, micro-letture, dettato, battute dei film, conversazione a voce, “spiegalo tu”, diario di lettura. Ogni errore viene spiegato, salvato e riproposto finché non lo superi.

È gratuita e indipendente: è una pagina web statica. L’intelligenza artificiale è Gemini di Google, con una **tua chiave gratuita**. I dati stanno nel tuo browser e, se vuoi, nel tuo vault di Obsidian.

---

## 1. Crea la chiave gratuita di Gemini

1. Vai su **https://aistudio.google.com/apikey** e accedi con un account Google.
2. Premi **Create API key** (Crea chiave API) e copia la chiave.
3. La incollerai nell’app al primo avvio.

Da sapere:
- Il piano gratuito ha un limite di richieste al minuto e al giorno. Per studiare da soli basta, ma se compare “Hai raggiunto il limite gratuito”, aspetta qualche minuto (o il giorno dopo).
- Nel piano gratuito Google può usare i testi inviati per migliorare i suoi modelli: negli esercizi non scrivere dati personali.
- La chiave resta solo nel browser in cui la inserisci: non finisce nei backup né nelle note.

## 2. Pubblica l’app gratis su GitHub Pages

Serve farlo **una volta sola**.

1. Crea un account gratuito su **https://github.com** (se non ce l’hai).
2. In alto a destra premi **+ → New repository**. Nome: `english-coach`. Lascia **Public** e premi **Create repository**.
3. Nella pagina del repository premi **uploading an existing file**.
4. Estrai lo zip `english-coach.zip` sul tuo computer e **trascina tutto il contenuto** (il file `index.html`, le cartelle `js` e `icons`, ecc.) nella pagina. Premi **Commit changes**.
5. Vai su **Settings → Pages**. In “Branch” scegli **main** e la cartella **/ (root)**, poi **Save**.
6. Dopo uno o due minuti l’app è online all’indirizzo `https://TUO-NOME-UTENTE.github.io/english-coach/`. Salvalo nei preferiti.

## 3. Installala come un’app

- **PC (Chrome o Edge):** apri l’indirizzo e premi l’icona “Installa” nella barra degli indirizzi.
- **Android (Chrome):** menu ⋮ → **Aggiungi a schermata Home**.
- **iPhone (Safari):** pulsante Condividi → **Aggiungi a Home**.

Consiglio: sul PC usa **Chrome o Edge**. Sono i browser in cui funzionano tutto il microfono per la conversazione e la scrittura diretta in Obsidian.

## 4. Obsidian

**Sul PC (Chrome/Edge):** Impostazioni → Obsidian → **Collega la cartella del vault** e scegli la cartella principale del vault. L’app crea una cartella `English` con:

- `Errori.md`: errori da superare, per argomento, e quelli superati;
- `Grammatica/…`: una nota per argomento, con spiegazione, i tuoi errori e i collegamenti;
- `Vocabolario.md`, `Letture.md`, `Progressi.md`, `Sessioni/AAAA-MM-GG.md`;
- `english-coach-backup.json`: il backup completo dei dati.

Le note si aggiornano a ogni fine sessione (o con “Aggiorna le note ora”). Le note sono rigenerate dall’app: se vuoi aggiungere appunti tuoi, mettili in altre note.

**Sul telefono:** scrivi il nome del vault nelle Impostazioni e usa **Apri in Obsidian** per ogni nota, oppure **Scarica**.

**Passare da un dispositivo all’altro:** se il vault è sincronizzato (Obsidian Sync, iCloud, Syncthing…), sull’altro PC collega la stessa cartella: l’app trova il backup e ti chiede se caricarlo (rispondi **Carica**). Non sovrascrive mai il backup del vault senza chiedere. In alternativa usa **Esporta backup / Importa backup**.

## 5. Come usarla con i libri

1. Ogni giorno apri **Oggi → Inizia la sessione** (circa 30 minuti, ogni passo si può saltare).
2. Al passo **Grammatica** studia l’unità sul libro, poi apri l’argomento:
   - **Esercizi del libro:** scrivi il numero dell’unità e le **frasi complete** come le hai risolte, una per riga. Te le correggo frase per frase.
   - **Spiegalo tu:** spiega la regola come faresti a un tuo studente.
3. Per il vocabolario usa **Vocabolario → Temi** (stile *English Vocabulary in Use*) e ripassa le schede ogni giorno.
4. Dopo ogni capitolo dei tuoi graded readers usa **Esercizi → Diario di lettura**.
5. Una frase di un film che non hai capito? **Esercizi → Battuta di un film**.

L’app non contiene testi dei libri Cambridge: segue l’ordine degli argomenti e crea materiale originale.

## 6. Limiti

- Gemini può sbagliare: se una correzione non ti convince, premi **Gemini ha sbagliato** e l’errore non viene salvato. Se è già nell’archivio, eliminalo da **Errori**.
- Il microfono funziona solo con Chrome, Edge e Chrome per Android. Negli altri browser la conversazione si fa scrivendo.
- Senza internet funzionano il ripasso delle parole, l’archivio errori, le spiegazioni già aperte e i progressi. Esercizi nuovi e correzioni richiedono la rete.

## 7. Aggiornare l’app

1. Esporta un backup (Impostazioni → Backup).
2. Su GitHub, nel repository, carica i file nuovi allo stesso modo (sostituiscono i vecchi).
3. I tuoi dati restano nel browser. Se qualcosa non torna, importa il backup.

---

### Per chi sviluppa

Nessuna dipendenza e nessuna compilazione: è HTML, CSS e JavaScript.

```bash
npm test          # test delle parti logiche (node --test)
npm run e2e       # test end-to-end con Chromium e un finto Gemini
npm run serve     # http://localhost:8765
```
