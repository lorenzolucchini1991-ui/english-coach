# English Coach — documento di progetto

Data: 11 dicembre 2026 · Stato: approvato dallo studente

## 1. Perché

Lo studente è italiano, oggi "se la cava benino" in inglese e vuole:

- **capire film e libri** in inglese;
- **parlare serenamente** quando esce;
- arrivare a un livello che gli permetta di **dare lezioni private informali** e guadagnarci.

Studia con i libri di Raymond Murphy (Cambridge): *Essential Grammar in Use*, poi *English Grammar in Use*, in parallelo *English Vocabulary in Use*. Ha già dei graded readers per la lettura. Lavora soprattutto **al PC** e usa **Obsidian** per le note.

Vuole uno strumento che lo corregga, ricordi i suoi errori, gli faccia un test a ogni sessione e gli proponga esercizi mirati, **senza costi e senza abbonamenti** (niente legami con Claude né con altri servizi a pagamento).

## 2. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Un'app che si apre da qualsiasi browser (PC soprattutto, anche telefono), gratuita per sempre.
- Correzione spiegata in italiano di tutto ciò che scrive o dice.
- Memoria degli errori, con ripasso a intervalli crescenti finché non sono superati.
- Un breve test all'inizio di ogni sessione, più un test di livello mensile.
- Percorso che segue l'ordine degli argomenti dei libri, con gli esercizi del libro compilati nell'app.
- Parlato, ascolto, traduzione, vocabolario e "saper spiegare" (per insegnare).
- Errori, argomenti e progressi salvati anche come note in Obsidian.

**Non-obiettivi**
- Preparazione a esami o certificazioni (formati d'esame, scadenze).
- Esercizi da stampare o da fotografare.
- Sostituire i graded readers: le micro-letture generate sono un complemento breve, non il canale principale di lettura.
- Riprodurre testi o esercizi dei libri Cambridge.
- Account, server propri, sincronizzazione automatica tra dispositivi via cloud.

**Anti-obiettivi** (sarebbe un fallimento anche se "funziona")
- Dipendere da un abbonamento a pagamento.
- Perdere i progressi (cache del browser cancellata, cambio PC).
- Un errore di Gemini che finisce tra gli "errori dello studente" senza possibilità di toglierlo.
- Sessioni che esauriscono il limite gratuito di Gemini.
- Un'app che sembra un compito: deve essere veloce da aprire e da usare ogni giorno.

## 3. Vincoli

- **Costo zero**: hosting statico gratuito; IA = API Gemini con chiave gratuita creata dallo studente su Google AI Studio.
- **Limiti del piano gratuito Gemini** (richieste al minuto e al giorno, che Google può cambiare): l'app deve raggruppare il lavoro in poche chiamate (obiettivo ≤ 10 per sessione) e spiegare in italiano cosa fare quando il limite è raggiunto.
- **Privacy**: nel piano gratuito Google può usare i testi inviati. Va detto chiaramente nella configurazione.
- **La chiave resta solo nel browser** dello studente; mai nei backup né nelle note.
- **Dati nel browser** (localStorage/IndexedDB) + **backup** nella cartella di Obsidian.
- **Scrittura diretta nella cartella di Obsidian** possibile solo da Chrome/Edge su PC (File System Access API). Su telefono: pulsante "Apri in Obsidian" nota per nota (link `obsidian://`) e backup esporta/importa.
- **Riconoscimento vocale** solo nei browser che lo supportano (Chrome, Edge, Chrome Android); altrove la conversazione funziona scrivendo.
- **Sintesi vocale** (l'app che legge l'inglese) con le voci del browser/sistema.
- **Contenuti dei libri**: l'app ha un proprio elenco di argomenti ordinato come i libri; non contiene testi né esercizi Cambridge.

## 4. Approcci considerati

| Approccio | Pro | Contro |
|---|---|---|
| **A. App web statica (scelto)** | Gratis, si apre ovunque, voce funzionante, da PC scrive direttamente in Obsidian | Sul telefono le note vanno inviate a Obsidian con un tocco |
| B. Plugin di Obsidian | Note native ovunque, sincronizzazione col vault | Niente riconoscimento vocale dentro Obsidian, installazione più complessa, interfaccia più stretta |
| Dentro Claude (artifact) | Zero configurazione, sincronizzazione automatica | Richiede l'abbonamento Claude: scartato dallo studente |
| App Python/desktop | — | Installazioni, non "ovunque": scartato |

Scelta dello studente: **A**, perché la conversazione a voce è centrale per l'obiettivo "parlare serenamente".

## 5. Cosa fa l'app

Interfaccia e spiegazioni **in italiano**; tutto il materiale d'esercizio in inglese.

### 5.1 Primo avvio
1. Guida passo-passo per creare la chiave Gemini gratuita, incollarla e provarla.
2. **Test di livello** (circa 25 domande da A1 a C1 + 3 frasi da scrivere) → livello stimato e punto di partenza nel percorso (argomenti precedenti segnati come "già noti", modificabile).
3. Collegamento facoltativo della cartella di Obsidian.

### 5.2 Sessione giornaliera (~30 minuti, ogni passo si può saltare)
1. **Test d'ingresso** (~10 domande): errori in scadenza di ripasso + ultimi argomenti studiati + qualche domanda di livello. Il punteggio viene registrato.
2. **Grammatica**: l'argomento successivo del percorso (o quello scelto) — spiegazione, esercizi, esercizi del libro.
3. **Ripasso vocabolario**: le schede in scadenza.
4. **Attività del giorno**, a rotazione e sceglibile: traduzione, micro-lettura, dettato, conversazione, "spiegalo tu", diario di lettura.
5. **Riepilogo**: risultati, nuovi errori, cosa ripassare domani; salvataggio in Obsidian.

La sessione in corso si riprende se si chiude la pagina.

### 5.3 Percorso di grammatica
- Tre libri in sequenza: *Essential Grammar in Use* (A1–B1) → *English Grammar in Use* (B1–B2) → *Advanced Grammar in Use* (C1).
- Per ogni argomento: livello, stato (da fare / in corso / fatto / già noto), numero di unità del libro (campo che compila lo studente, perché la numerazione cambia tra edizioni), percentuale di risposte giuste.
- Pagina argomento:
  - **spiegazione** generata da Gemini in italiano, con esempi (ascoltabili) ed errori tipici degli italiani; salvata per riaprirla offline;
  - **esercizi** generati (scelta multipla, completamento, trasformazione, traduzione di frasi);
  - **esercizi del libro**: lo studente indica l'unità e scrive le frasi complete come le ha risolte; Gemini le corregge una per una;
  - **"spiegalo tu"**: lo studente spiega la regola come a un proprio allievo; Gemini valuta correttezza, chiarezza ed esempi e propone una spiegazione modello.

### 5.4 Archivio errori
- Ogni errore: frase sbagliata, forma corretta, spiegazione, argomento di grammatica, **tipo "da italiano"** (calco dall'italiano, falso amico, ordine delle parole, preposizione, tempo verbale, articolo, ortografia, lessico, pronuncia/ascolto, altro), quante volte, ultima volta.
- **Ripasso dilazionato**: torna dopo 1, 3, 7, 14, 30 giorni; **superato** dopo 3 risposte giuste in giorni diversi. Se lo risbaglia, riparte.
- **Esercizi mirati**: una serie nuova costruita sugli errori più frequenti/recenti.
- Pulsante **"Gemini ha sbagliato"** su ogni correzione: l'errore non viene registrato (o viene tolto).
- Vista per argomento e per tipo, con i tipi più frequenti in evidenza.

### 5.5 Vocabolario
- **Temi** ordinati come *English Vocabulary in Use* (elementary → advanced): una lezione per tema genera 10–15 parole/espressioni al livello dello studente con significato, esempio, pronuncia (IPA + audio) ed esercizi.
- **Mazzo personale** con ripetizione dilazionata (scatole di Leitner). Le parole entrano da: lezioni, errori di lessico, diario di lettura, battute dei film, inserimento manuale (Gemini completa significato ed esempio).
- Ripasso: parola → ricordo → giro la scheda → "sapevo / non sapevo"; anche in direzione italiano → inglese.

### 5.6 Traduzioni
- Brani brevi (4–8 frasi) generati al livello dello studente, **costruiti apposta sulle strutture che sbaglia**; nei due sensi (italiano → inglese e inglese → italiano).
- Correzione frase per frase, con alternative accettabili; errori nell'archivio.

### 5.7 Ascolto (per i film)
- **Dettato**: l'app legge una frase (velocità normale o lenta), lo studente la scrive, correzione parola per parola.
- **"Non ho capito questa battuta"**: lo studente incolla o trascrive una battuta di un film/serie; Gemini spiega significato, slang, phrasal verb, come suona nel parlato veloce; le parole nuove vanno nel mazzo con un clic.

### 5.8 Conversazione
- Scenari reali (bar/ristorante, viaggio e indicazioni, chiacchiere con uno sconosciuto, raccontare un film o un libro, lavoro, uscita con amici) + argomento libero.
- Lo studente parla (o scrive); Gemini risponde in inglese, breve e naturale, adattato al livello; la risposta viene letta ad alta voce.
- A fine conversazione: correzioni degli errori, espressioni più naturali da usare, errori nell'archivio.

### 5.9 Diario di lettura (graded readers)
- Libro, capitolo, parole nuove (→ mazzo), riassunto del capitolo in inglese → corretto e valutato.
- Elenco dei libri letti.

### 5.9b Micro-letture
- Testi brevi (circa 5 minuti, 150–350 parole secondo il livello) generati su misura: usano parole del mazzo in fase di apprendimento, l'argomento di grammatica recente e un tema scelto (film, viaggi, vita quotidiana, lavoro, cultura…).
- Le parole del mazzo sono evidenziate; ogni parola sconosciuta si può toccare per significato/pronuncia e aggiungere al mazzo.
- Ascolto del testo intero (sintesi vocale).
- 4–6 domande di comprensione (alcune chiuse, corrette localmente; alcune aperte in inglese, corrette da Gemini) → errori nell'archivio.
- Complemento facoltativo ai graded readers, una delle attività del giorno.

### 5.10 Progressi
- Livello stimato e storico dei test di livello mensili (promemoria dopo 30 giorni).
- Andamento dei test d'ingresso.
- Argomenti fatti per ciascun libro; parole nel mazzo; errori attivi/superati per tipo.
- Giorni di studio consecutivi.

### 5.11 Obsidian
Cartella `English/` (nome modificabile) nel vault:
- `Errori.md` — errori attivi per argomento, poi quelli superati;
- `Grammatica/<argomento>.md` — spiegazione salvata, i tuoi errori su quell'argomento, link `[[...]]` tra argomenti collegati;
- `Vocabolario.md` — il mazzo;
- `Sessioni/AAAA-MM-GG.md` — riepilogo di ogni sessione;
- `Progressi.md` — livello, test, argomenti fatti;
- `Letture.md` — diario di lettura;
- `english-coach-backup.json` — tutti i dati dell'app (senza chiave).

Su PC (Chrome/Edge): si collega la cartella una volta e l'app aggiorna le note a fine sessione; da un altro PC si può "caricare dal vault". Su telefono: pulsante "Apri in Obsidian" per ogni nota, e esporta/importa backup.

### 5.12 Impostazioni
Chiave Gemini (con prova), modello (elenco letto da Google; predefinito il modello "flash" gratuito più recente), voce inglese britannica o americana e velocità, Obsidian, backup esporta/importa, cancella tutto.

### 5.13 Offline
App installabile (PWA). Senza rete funzionano: ripasso vocabolario, rilettura delle spiegazioni salvate, archivio errori, progressi. Tutto ciò che genera o corregge richiede Gemini e mostra un avviso.

## 6. Come è costruita

- HTML, CSS e JavaScript semplici, moduli ES, **nessun passaggio di build** e nessuna dipendenza esterna obbligatoria.
- PWA: manifest + service worker per l'uso offline e l'installazione.
- Chiamate dirette dal browser all'API Gemini (`generateContent`), risposte in JSON validate; in caso di errore o limite raggiunto, messaggio chiaro in italiano e nessuna perdita di ciò che lo studente ha scritto.
- Risposte chiuse (scelta multipla, completamenti identici) corrette **localmente** senza consumare chiamate; le risposte aperte corrette da Gemini **in un'unica chiamata per serie**.
- Ospitata gratis su **GitHub Pages**; istruzioni in italiano passo-passo nel README.
- Aspetto: un quaderno — carta bianca, inchiostro blu, correzioni "a penna rossa", evidenziatore per le risposte giuste; tema scuro; navigazione in alto su PC e in basso su telefono.

## 7. Decisioni prese da me (da controllare)

1. Spiegazioni in italiano fino al B2; da C1 in inglese con possibilità di tornare all'italiano (utile anche per insegnare).
2. Voce predefinita britannica (i libri di Murphy usano l'inglese britannico), modificabile.
3. Sessione da circa 30 minuti, ogni passo saltabile.
4. Hosting su GitHub Pages (Netlify Drop richiede comunque un account per non far scadere il sito).
5. Intervalli di ripasso: errori 1-3-7-14-30 giorni; vocabolario 5 scatole (0-1-3-7-16 giorni).
6. Numero di unità del libro inserito dallo studente: l'app non dichiara una numerazione "ufficiale".

## 8. Lasciato a chi costruisce

Elenchi precisi degli argomenti, testo dei prompt per Gemini, dettagli grafici, gestione degli errori di rete, struttura interna dei dati (con un numero di versione per poter aggiornare l'app senza perdere i progressi).
