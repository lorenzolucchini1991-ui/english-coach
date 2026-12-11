# English Coach Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free, installable web app (Italian UI) that teaches English with Gemini: placement and daily tests, grammar path following the Murphy books, error archive with spaced review, vocabulary deck, translation, micro-readings, dictation, film lines, voice conversation, teach-back, reading journal, progress, Obsidian notes/backup.

**Architecture:** Static site, vanilla ES modules, no build step. Pure logic modules (store, srs, grade, prompts, obsidian builders, syllabus) are unit-tested with `node --test`; views are thin and covered by a Playwright smoke test that mocks the Gemini API. State lives in localStorage (one JSON blob, versioned); the API key lives in its own key and never enters backups or notes.

**Tech Stack:** HTML/CSS/JS (ES2022 modules), Gemini REST API `v1beta generateContent`, Web Speech API (synthesis + recognition), File System Access API, Service Worker/Manifest (PWA), Node 22 test runner, Playwright (preinstalled) for e2e, `python3 -m http.server` for local serving.

**Spec:** `docs/2026-12-11-english-coach-design.md`

## Global Constraints

- UI text and explanations in Italian; exercise material in English. Explanations in English from C1 upward unless `settings.explainLang === 'it'`.
- Zero cost: no paid service, no backend, no required external library (Google Fonts optional, app must render without them).
- API key: localStorage key `ec.apiKey` only. Never in state, backup, notes, URLs or logs. Sent only as header `x-goog-api-key`.
- State: localStorage key `ec.state`, field `v: 1`; every load goes through `migrate()`.
- Gemini endpoint: `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`; default model `gemini-2.5-flash`, overridable from the model list.
- Budget: ≤ 10 Gemini calls per daily session; closed answers graded locally; open answers judged in one call per set.
- Error review intervals (days): `[1, 3, 7, 14, 30]`; mastered after correct answers on 3 distinct days. Vocab Leitner intervals: `[0, 1, 3, 7, 16]`.
- Default voice `en-GB`, rate 1 (slow = 0.75).
- No Cambridge book text in the app. Book unit numbers are free-text fields filled by the student.
- Dates are local `YYYY-MM-DD` strings (never `toISOString().slice(0,10)`).
- All Gemini-produced text is rendered as text (escaped); only `ui.md()` turns escaped text into limited markup.
- Obsidian folder default `English`; backup file `english-coach-backup.json`.
- Design: "quaderno" — white paper, blue ink `#1f3c88`, red-pen corrections `#d62839` (handwritten font Caveat), highlighter `#ffe45c` for right answers; dark theme; top nav ≥ 900px, bottom tab bar below.

## Review Focus

1. Gemini returns malformed, fenced or partial JSON, or unknown `kind`/`topic` ids → retried once, coerced to `other`/`null`, never crashes, student's typed answers stay on screen. (Task 4 tests, Task 5 e2e.)
2. Quota/network error (429, offline) mid-session → clear Italian message, answers kept, session resumable from `state.current`. (Task 4 tests, Task 10 e2e.)
3. Importing an old, partial or invalid backup → missing fields filled by `migrate`, invalid file rejected with message and current data untouched. (Task 2 tests.)
4. Typed answers with curly apostrophes, capitals, double spaces, trailing punctuation or a valid alternative → never marked wrong locally; either accepted or sent to the judge. (Task 3 tests.)
5. Browser without SpeechRecognition or File System Access (Firefox, Safari, phones) → voice falls back to typing, Obsidian falls back to "Apri in Obsidian"/download buttons, no exceptions. (Task 9 and Task 11 e2e.)

---

## File structure

```
english-coach/
  index.html  styles.css  manifest.webmanifest  sw.js  README.md
  icons/icon.svg icon-192.png icon-512.png apple-touch-icon.png
  js/
    main.js        boot, router (#view/param), nav, online banner
    store.js       state schema, load/save/migrate, backup
    srs.js         dates, error + vocab scheduling
    grade.js       normalize, local checking, word diff
    gemini.js      API client, errors, model list
    prompts.js     prompt builders + response validators
    syllabus.js    books, grammar topics, vocab themes, error kinds, scenarios, levels
    obsidian.js    markdown builders, folder access, obsidian:// URIs
    speech.js      TTS + STT wrappers with feature detection
    ui.js          esc, h, md, toast, modal, loading, quiz component
    views/  welcome.js today.js session.js grammar.js topic.js errors.js vocab.js
            practice.js (translation, reading, dictation, film, journal)
            talk.js (conversation + teach-back) progress.js settings.js
  tests/unit/*.test.mjs   tests/e2e/smoke.mjs  tests/e2e/mock-gemini.mjs
  docs/...
```

---

### Task 1: Scaffold, syllabus, test harness

**Files:**
- Create: `js/syllabus.js`, `tests/unit/syllabus.test.mjs`, `package.json` (only `"type":"module"` and scripts `test`, `e2e`, `serve`), `.gitignore`
- Init git repo in `english-coach/`.

**Interfaces:**
- Produces:
  - `LEVELS = ['A1','A2','B1','B2','C1','C2']`
  - `BOOKS: {id:'essential'|'grammar'|'advanced', title, from, to}[]` — Essential A1–B1, English Grammar in Use B1–B2, Advanced Grammar in Use C1.
  - `GRAMMAR: {id, book, level, title}[]` in book order; ids `e01…`, `g01…`, `a01…`. Essential ≥ 55 topics, Grammar ≥ 50, Advanced ≥ 30. Titles are generic grammar names (e.g. `Present perfect: ever, never, just, already, yet`), never book text.
  - `VOCAB_THEMES: {id:'v01'…, level, title}[]` ≥ 40, elementary → advanced (family, home, food, travel, work, feelings, phrasal verbs, idioms, collocations, formal/informal, film & TV language, slang & informal speech…).
  - `ERROR_KINDS: {id, label}[]` ids exactly: `calque, false-friend, word-order, preposition, tense, article, spelling, vocabulary, listening, other`.
  - `SCENARIOS: {id, title, brief}[]` ≥ 8 (bar, ristorante, indicazioni, small talk, raccontare un film, raccontare un libro, uscita con amici, lavoro, hotel, free).
  - `READING_THEMES: string[]` (film, viaggi, vita quotidiana, lavoro, cultura, sport, cucina, tecnologia).
  - `topicById(id) → topic|undefined`, `topicsOfBook(bookId) → topic[]`, `bookForLevel(level) → bookId` (A1/A2→essential, B1/B2→grammar, C1/C2→advanced), `levelIndex(level) → number`.
  - `nextTopic(topicsState, bookId) → topic|null`: first topic of the book whose status is not `done`/`known`.
  - `compactTopicList() → string` one line per topic `id: title` (used in prompts).

- [ ] **Step 1: Write failing tests** `syllabus.test.mjs`: ids unique across GRAMMAR; every topic.book ∈ BOOKS ids; every level ∈ LEVELS; counts meet minimums above; levels non-decreasing within each book; `bookForLevel('B2') === 'grammar'`; `nextTopic({e01:{status:'done'}}, 'essential').id === 'e02'`; `ERROR_KINDS.map(k=>k.id)` equals the exact list.
- [ ] **Step 2:** `npm test` → FAIL (module missing).
- [ ] **Step 3:** Implement `js/syllabus.js`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: syllabus and test harness`.

### Task 2: State store

**Files:** Create `js/store.js`, `tests/unit/store.test.mjs`

**Interfaces:**
- Consumes: nothing (storage injected for tests).
- Produces:
  - `SCHEMA_VERSION = 1`, `STATE_KEY = 'ec.state'`
  - `defaultState() → State` with exactly: `{v, savedAt:null, profile:{level:null, placedAt:null, book:'essential', lastLevelTestAt:null}, settings:{model:'', voice:'en-GB', rate:1, obsidianFolder:'English', vaultName:'', explainLang:'auto'}, topics:{}, errors:[], vocab:[], tests:[], sessions:[], journal:[], readings:[], current:null, streak:{last:null, count:0}}`
  - `migrate(obj) → State` deep-fills missing fields from `defaultState()`, keeps unknown extra fields, drops any `apiKey` field anywhere in `settings`.
  - `initStore(storage = globalThis.localStorage)`; `getState() → State`; `update(fn: (draft)=>void) → State` (mutates a clone, sets `savedAt`, saves, notifies); `subscribe(fn) → unsubscribe`.
  - `exportBackup(state) → string` pretty JSON, `{app:'english-coach', ...state}`, no API key.
  - `importBackup(text) → State` throws `Error('Backup non valido')` if not JSON or `app !== 'english-coach'`; else `migrate`.
  - `uid() → string` short random id.
  - `bumpStreak(state, today)` (same day: no change; yesterday: +1; else 1).

- [ ] **Step 1: Failing tests:** default shape; `migrate({v:1, errors:[{id:'x'}]})` keeps the error and adds all other keys; `migrate({settings:{apiKey:'k'}}).settings.apiKey === undefined`; `exportBackup` output lacks the string of a key set via `localStorage['ec.apiKey']` (fake storage); `importBackup('nope')` throws `Backup non valido`; `importBackup('{"app":"other"}')` throws; round-trip export→import deep-equals except `savedAt`; streak cases (same day, yesterday, gap); `update` persists to fake storage under `ec.state`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** run → PASS. **Step 5:** commit `feat: versioned state store with backup`.

### Task 3: Scheduling and local grading

**Files:** Create `js/srs.js`, `js/grade.js`, `tests/unit/srs.test.mjs`, `tests/unit/grade.test.mjs`

**Interfaces:**
- Consumes: `uid` from store.
- Produces (`srs.js`):
  - `ERROR_INTERVALS=[1,3,7,14,30]`, `VOCAB_INTERVALS=[0,1,3,7,16]`, `localDate(d=new Date())`, `addDays(dateStr, n)`.
  - Error record `Err = {id, topic:string|null, kind, wrong, correct, why, count, first, last, due, box, winDays:string[], mastered, source}`.
  - `recordError(errors, {topic, kind, wrong, correct, why, source}, today) → Err[]` — same `normalize(wrong)`+`normalize(correct)` as an existing record → `count+1`, `box 0`, `winDays []`, `mastered false`, `due today+1`; else append new with `count 1`.
  - `reviewError(err, ok, today) → Err` — ok: add today to `winDays` if absent, `box=min(box+1,4)`, `due=today+ERROR_INTERVALS[box]`, `mastered = winDays.length>=3`; not ok: `box 0`, `winDays []`, `count+1`, `due today+1`, `mastered false`.
  - `dueErrors(errors, today, limit=10)` — not mastered, `due<=today`, sorted by due asc then count desc.
  - `focusErrors(errors, limit=8)` — not mastered, sorted by count desc then last desc.
  - Card `= {id, en, it, pos, ipa, example, box, due, added, source}`; `newCard(fields, today)` (box 0, due today); `reviewCard(card, knew, today)` (knew: `box=min(box+1,4)`, `due=today+VOCAB_INTERVALS[box]`; else box 0, due today); `dueCards(cards, today)`.
- Produces (`grade.js`):
  - Item `= {id, type:'mc'|'gap'|'open', prompt, options?:string[], answer, accept?:string[], why, topic, level?, errRef?}`.
  - `normalize(s)` — lowercase, `’‘` → `'`, `“”` → `"`, collapse whitespace, trim, strip trailing `.!?,;:`.
  - `checkLocal(item, given) → true|false|null` — mc: exact option match → true/false; gap: normalized match against `[answer, ...accept]` → true, else `null`; open → `null`; empty given → false.
  - `wordDiff(expected, given) → {word, ok}[]` (normalized, punctuation ignored, LCS alignment); `diffScore(diff) → 0..1`.

- [ ] **Step 1: Failing tests:** `normalize("  I’ve  BEEN there. ") === "i've been there"`; gap with answer `has been` and given `Has  been.` → true; given `’s been` with accept `['\'s been']` → true; gap mismatch `was` → null (not false); mc wrong → false; empty → false; recordError merges duplicates (count 2, box reset); reviewError: correct on 3 distinct days → mastered, twice same day counts once; wrong resets; dueErrors ordering; reviewCard intervals box progression 0→1 due +1, →2 due +3; `addDays('2026-12-31',1)==='2027-01-01'`; wordDiff marks the missing word.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. **Step 5:** commit `feat: spaced review and local grading`.

### Task 4: Gemini client and prompts

**Files:** Create `js/gemini.js`, `js/prompts.js`, `tests/unit/gemini.test.mjs`, `tests/unit/prompts.test.mjs`

**Interfaces:**
- Consumes: syllabus (`compactTopicList`, `ERROR_KINDS`, `topicById`), store `getState` (model setting).
- Produces (`gemini.js`):
  - `DEFAULT_MODEL='gemini-2.5-flash'`; `getKey()`, `setKey(k)`, `hasKey()` on localStorage `ec.apiKey`; `setFetch(fn)` for tests.
  - `class GeminiError extends Error { code }` codes and Italian messages: `nokey` "Manca la chiave Gemini: aggiungila nelle Impostazioni.", `badkey` "La chiave Gemini non è valida.", `quota` "Hai raggiunto il limite gratuito di Gemini per ora. Riprova tra qualche minuto (o domani se è il limite giornaliero).", `network` "Connessione assente o instabile. Le tue risposte restano qui: riprova.", `model` "Il modello scelto non è disponibile: scegline un altro nelle Impostazioni.", `badjson` "Gemini ha risposto in modo incomprensibile. Riprova."
  - `parseJSON(text) → object` — strips ```` ```json ```` fences, falls back to the first balanced `{…}`; throws `GeminiError('badjson')`.
  - `ask({system, prompt, temperature=0.7, image}) → Promise<object>` — POST body `{systemInstruction:{parts:[{text:system}]}, contents:[{role:'user', parts:[{text:prompt}, image?]}], generationConfig:{temperature, responseMimeType:'application/json'}}`; text = concatenation of `parts` without `thought:true`; on badjson retries once; maps HTTP 429/RESOURCE_EXHAUSTED→quota, 400 `API_KEY_INVALID`/401/403→badkey, 404→model, fetch rejection→network.
  - `listModels() → Promise<string[]>` — models supporting `generateContent`, names without `models/`, `flash` ones first.
  - `testKey(key) → Promise<true>` (tiny call; throws GeminiError).
- Produces (`prompts.js`): each `p.<name>(args) → {system, prompt, validate(obj) → normalized}`; caller does `const out = spec.validate(await ask(spec))`. A shared system text: expert teacher of English for Italian speakers, explanations in Italian (or English when `lang==='en'`), original material only (no textbook copying), British English unless voice is `en-US`, output strictly the JSON described. Validators coerce: unknown `kind`→`'other'`, unknown `topic`→`null`, missing arrays→`[]`, items lacking `answer` dropped, `mc` items whose answer ∉ options dropped, ids assigned when missing.
  - `placement()` → `{items: Item[] (25, each with level A1–C1, mix mc/gap), writing:[3 prompts]}`
  - `exercises({topics, level, count=8, focus:Err[]})` → `{items: Item[]}` (items targeting an error carry `errRef`)
  - `judge({items:[{id, prompt, answer, given}], level})` → `{results:[{id, ok, corrected, why, kind, topic}]}`
  - `explain({topic, level, lang})` → `{summary, rules:[string], examples:[{en,it}], mistakes:[{wrong,right,why}]}`
  - `bookCheck({topic, unit, sentences:string[], level})` → `{results:[{sentence, ok, corrected, why, kind}]}`
  - `teachBack({topic, level, text})` → `{score:0..10, accurate:bool, clarity:0..10, feedback, missing:[string], model}`
  - `vocabLesson({theme, level, known:string[]})` → `{words:[{en,it,pos,ipa,example}], items: Item[]}`
  - `defineWord({word, level})` → `{en,it,pos,ipa,example}`
  - `translation({level, dir:'it-en'|'en-it', focus:Err[], theme})` → `{title, sentences:[{src, ref}]}` 4–8
  - `checkTranslation({dir, level, pairs:[{src, ref, given}]})` → `{results:[{ok, corrected, why, kind, topic}]}`
  - `microReading({level, words:string[], topic, theme})` → `{title, text, used:[string], questions:[Item]}` (text 150–350 words by level)
  - `dictation({level, focus})` → `{sentences:[string]}` 5
  - `filmLine({line, level})` → `{meaning, notes:[{phrase, explain}], sound, words:[{en,it,pos,ipa,example}]}`
  - `chatTurn({scenario, level, history:[{role:'me'|'bot', text}]})` → `{reply}` (≤ 2 sentences, level-adapted, a question to keep going)
  - `chatReview({scenario, level, history})` → `{comment, errors:[{wrong, correct, why, kind, topic}], better:[{said, natural}]}`
  - `correctText({text, level, context})` → `{score:0..10, corrected, comment, errors:[{wrong, correct, why, kind, topic}]}`
  - `levelFromPlacement(items, results)` (pure, here or in grade.js): highest level whose items are ≥ 60% right with all lower levels also ≥ 60%; default `A1`.

- [ ] **Step 1: Failing tests (`gemini.test.mjs`, with `setFetch` stub and fake storage):** no key → rejects `nokey`; header `x-goog-api-key` carries the key and URL does not; 429 → `quota`; fetch throws → `network`; fenced JSON parsed; first response garbage + second valid → resolves (retry); two garbage → `badjson`; thought parts ignored; `listModels` filters and puts flash first.
- [ ] **Step 2: Failing tests (`prompts.test.mjs`):** `exercises().validate` drops mc with answer not in options and coerces unknown kind; `judge().validate({})` returns `{results:[]}`; prompts include the student's level and focus error text; `explain` prompt says Italian when `lang:'it'`; `levelFromPlacement` cases (all right → C1; A1/A2 right, B1 40% → A2; nothing → A1).
- [ ] **Step 3:** FAIL. **Step 4:** implement both. **Step 5:** PASS. **Step 6:** commit `feat: gemini client and prompt validators`.

### Task 5: App shell, UI kit, PWA, quiz component

**Files:** Create `index.html`, `styles.css`, `js/main.js`, `js/ui.js`, `manifest.webmanifest`, `sw.js`, `icons/*`, `tests/e2e/mock-gemini.mjs`, `tests/e2e/smoke.mjs`

**Interfaces:**
- Consumes: store, gemini, grade, srs.
- Produces:
  - Router: hash `#<view>` or `#<view>/<param>`; views register via `export function render(el, param)`; unknown → `today`. Views: `welcome, today, session, grammar, topic, errors, vocab, practice, talk, progress, settings`. First run (no key or no level) → `welcome`.
  - Nav labels: Oggi, Grammatica, Vocabolario, Esercizi, Parla, Errori, Progressi, Impostazioni.
  - `ui.esc(s)`, `ui.h(strings, ...vals)` (tagged template that escapes values), `ui.md(text)` (escape, then `**b**`, `*i*`, lists, paragraphs), `ui.toast(msg)`, `ui.confirm(msg) → Promise<bool>` (in-page modal), `ui.loading(el, msg)`, `ui.errorBox(el, err, retry)` (shows GeminiError message + Riprova button).
  - `ui.quiz(el, items, {onDone(results)})` — renders items (mc as buttons, gap/open as inputs, Enter moves on), "Correggi" grades locally, sends all `null` ones in one `p.judge` call, shows red-pen corrections + `why`, each wrong result has "Gemini ha sbagliato" (flips to correct, excluded from errors). `onDone(results)` gets `[{item, given, ok, corrected, why, kind, topic, disputed}]`. On judge failure: errorBox with retry; inputs stay filled.
  - `applyResults(results, source)` in `ui.js` or `main.js`: records wrong non-disputed results with `recordError`, calls `reviewError` for items with `errRef`, updates `topics[topic].right/total/lastAt`.
  - `sw.js` caches app shell (cache name `ec-v1`), network-first for HTML, never caches `generativelanguage.googleapis.com`.
  - Mock: `mock-gemini.mjs` exports `installMock(page)` routing Gemini requests to canned JSON chosen by keywords in the prompt (one fixture per prompt builder), and `failNext(page, status)`.
- [ ] **Step 1: Failing e2e** `smoke.mjs` (Node + Playwright, serves via `python3 -m http.server 8765`): fresh load shows welcome; with key+level preset in localStorage shows "Oggi"; all nav links render without console errors at 1280px and 390px; no horizontal overflow at 360px; quiz with a mocked judge marks a gap answer and shows correction; after `failNext(429)` the quiz shows the quota message and the typed answer is still in the input; malformed mock JSON twice shows badjson message.
- [ ] **Step 2:** FAIL. **Step 3:** implement shell, styles (quaderno design, light/dark, 44px targets), PWA files (icons rendered from `icon.svg` with Playwright to PNG 192/512/180), quiz. **Step 4:** `npm test && npm run e2e` → PASS. **Step 5:** commit `feat: app shell, quiz, PWA`.

### Task 6: Welcome — key setup and placement

**Files:** Create `js/views/welcome.js`; extend `smoke.mjs`.

**Interfaces:** Consumes `gemini.testKey/setKey`, `p.placement`, `ui.quiz`, `levelFromPlacement`, `p.correctText`, `bookForLevel`, `GRAMMAR`. Produces: sets `profile.level`, `profile.placedAt`, `profile.lastLevelTestAt`, `profile.book`; marks topics of lower levels in that book and all earlier books as `known`; pushes `tests` entry `{date, kind:'placement', score, total, level}`.

Steps: link to Google AI Studio and 4 numbered Italian steps; privacy note (free tier data may be used by Google); key field + "Prova chiave"; placement quiz; 3 short writing prompts corrected in one `correctText` call (errors recorded); result screen with level, chosen book, "Inizia" → `#today`. Option "Salta il test" sets level manually.

- [ ] **Step 1: Failing e2e:** with mock, entering key → test → all mock answers → result shows `B1` (fixture-determined) and `profile.book === 'grammar'`, topic `e01` status `known`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** commit `feat: onboarding and placement test`.

### Task 7: Grammar path and topic page

**Files:** Create `js/views/grammar.js`, `js/views/topic.js`; extend e2e.

**Interfaces:** Consumes syllabus, `p.explain`, `p.exercises`, `p.bookCheck`, `p.teachBack`, `ui.quiz`, `applyResults`, `speech.speak` (Task 9; until then a no-op import guarded by feature check — implement `speech.js` minimal `speak(text)` here). Produces: `topics[id].explanation` cached `{...explain, lang, at}`; `topics[id].status` transitions (`todo→doing` on open, `done` via button); `topics[id].unit` free text; `topics[id].teach: [{date, score}]`.

- Grammar view: three book tabs (current book first), list with level badge, status, unit, accuracy %; filter "da fare/fatti".
- Topic view (`#topic/<id>`): tabs Spiegazione · Esercizi · Esercizi del libro · Spiegalo tu. Explanation shown from cache or generated ("Rigenera"). Book exercises: unit field + textarea one sentence per line → `bookCheck` → per-line result, wrong ones recorded (`source:'book'`). Teach-back: textarea → score card + model explanation; scores stored.
- [ ] **Step 1: Failing e2e:** open `#topic/e14` → explanation from mock rendered, second open makes no new request (cached); book check with 3 lines, mock marks 1 wrong → errors length +1 with `source 'book'`; teach-back stores a score.
- [ ] **Step 2–4.** **Step 5:** commit `feat: grammar path and topic page`.

### Task 8: Errors archive and targeted practice

**Files:** Create `js/views/errors.js`; extend e2e.

**Interfaces:** Consumes `focusErrors`, `dueErrors`, `p.exercises({focus})`, `ui.quiz`, `applyResults`, `ERROR_KINDS`. Produces nothing new.

- Header counts (attivi, da ripassare oggi, superati); bar list of kinds by count (HTML bars); filter by kind/topic/state; each row: wrong (struck, red), correct (highlighted), why, count, next review; delete button (with confirm); "Esercizi mirati" → 8 items from `focusErrors`; results update via `errRef`.
- [ ] **Step 1: Failing e2e:** preset 3 errors; targeted practice all correct → those errors gain a `winDays` entry and new `due`; delete removes one.
- [ ] **Step 2–4.** **Step 5:** commit `feat: error archive and targeted practice`.

### Task 9: Vocabulary and speech

**Files:** Create `js/views/vocab.js`, complete `js/speech.js`; extend e2e.

**Interfaces:**
- `speech.js` produces: `canSpeak()`, `speak(text, {rate})` (voice by `settings.voice`, picks best matching `SpeechSynthesisVoice`), `canListen()`, `listen({lang, onText, onEnd}) → stop()` (webkitSpeechRecognition/SpeechRecognition, interim results).
- Vocab view tabs: Ripasso (due cards, flip, "Sapevo/Non sapevo", direction toggle EN→IT / IT→EN, audio), Mazzo (search, add word → `p.defineWord`, edit, delete), Temi (VOCAB_THEMES by level with "Lezione" → `p.vocabLesson` excluding known words → word list with checkboxes "Aggiungi al mazzo" + quiz).
- [ ] **Step 1: Failing e2e:** add word "eventually" → card with Italian meaning from mock; review "Sapevo" → `box 1`; lesson adds selected words; in a page where `speechSynthesis` and `SpeechRecognition` are deleted before load, vocab still renders and audio buttons are hidden, no console error.
- [ ] **Step 2–4.** **Step 5:** commit `feat: vocabulary deck, themes and speech`.

### Task 10: Practice activities, conversation, daily session

**Files:** Create `js/views/practice.js`, `js/views/talk.js`, `js/views/session.js`, `js/views/today.js`; extend e2e.

**Interfaces:** Consumes everything above. Produces `state.current` draft `{date, step:0..4, warmup, topicId, activity, done:{}}` and on finish a `sessions` entry `{date, warmup:{score,total}, topicId, activity, reviewed, newErrors}` plus `bumpStreak`, `tests` entry `kind:'warmup'`.

- `#practice/<kind>` with kinds:
  - `translation`: direction toggle, theme select; generated with `focusErrors`; one input per sentence; `checkTranslation`; results recorded.
  - `reading`: theme select; `microReading` with learning-box words (box ≤ 2) and latest topic; text with used words highlighted; tap any word → `defineWord` popover + add; listen whole text; questions via `ui.quiz`; stored in `readings`.
  - `dictation`: 5 sentences; play / slow; input; `wordDiff` coloured; score; misses recorded `kind:'listening'` (no Gemini call for grading).
  - `film`: textarea for a line → `filmLine` → meaning, notes, sound, words with add buttons.
  - `journal`: book title (datalist of previous), chapter, new words (comma list → `defineWord` per word, batched sequentially), summary → `correctText`; entry in `journal`.
- `#talk` (conversation): scenario picker; mic button if `canListen()`, else text only; each turn `chatTurn`, reply spoken; "Fine" → `chatReview` → corrections recorded; `#talk/teach` alias to topic teach-back picker.
- `#today`: greeting, streak, due counts (errors, cards), next topic, "Inizia sessione" / "Riprendi sessione", shortcuts to activities, reminder banner if `lastLevelTestAt` > 30 days → "Test di livello" (reuses placement, kind `level`).
- `#session`: stepper (Test d'ingresso → Grammatica → Vocabolario → Attività → Riepilogo), each step "Salta". Warm-up: 10 items = due errors (as `exercises({focus})` with `errRef`) + last topic + level items in one `exercises` call. Activity rotates by `sessions.length % 6` over translation, reading, dictation, talk, teach, journal; user may change. Summary lists results, new errors, tomorrow's due count, and calls Obsidian sync if connected (Task 11; guarded).
- [ ] **Step 1: Failing e2e:** full session with mock: warm-up → skip grammar → review 1 card → dictation → summary; `sessions.length === 1`, `streak.count === 1`, `tests` has a `warmup`; reload in the middle of step 2 resumes at step 2; translation records an error; conversation without SpeechRecognition shows text input and completes a review.
- [ ] **Step 2–4.** **Step 5:** commit `feat: practice activities, conversation and daily session`.

### Task 11: Progress, settings, Obsidian

**Files:** Create `js/views/progress.js`, `js/views/settings.js`, `js/obsidian.js`, `tests/unit/obsidian.test.mjs`; extend e2e.

**Interfaces:**
- `obsidian.js` produces:
  - `buildNotes(state, folder='English') → {[path]: string}` with paths `${folder}/Errori.md`, `${folder}/Vocabolario.md`, `${folder}/Progressi.md`, `${folder}/Letture.md`, `${folder}/Sessioni/<date>.md` (one per session date, multiple sessions appended), `${folder}/Grammatica/<safe title>.md` for every topic with status ≠ todo or with errors, and `${folder}/english-coach-backup.json` (= `exportBackup`). Notes have YAML frontmatter `tags: [english]`, errors grouped by topic with `[[Grammatica/<title>]]` links, mastered in a separate section; markdown table cells escape `|`.
  - `safeName(title)` strips `\/:*?"<>|#^[]`.
  - `uriFor(vault, path, content)` → `obsidian://new?vault=…&file=<path without .md>&content=…&overwrite=true`.
  - `supportsFolder()`, `connectFolder()` (showDirectoryPicker readwrite, handle in IndexedDB `ec-db/handles/vault`), `isConnected()`, `writeNotes(notes)` (requests permission if needed, creates subfolders), `readBackupFromFolder() → string|null`.
- Settings: key (masked, Prova, Cambia), model select (from `listModels`, fallback text field), voice en-GB/en-US + rate + test button, explanations language (auto/italiano/inglese), Obsidian (folder name, vault name, Collega cartella / Sincronizza ora / Carica dal vault — or, without support, per-note "Apri in Obsidian" and "Scarica" buttons), Backup (Esporta file, Importa file with confirm), Cancella tutto (double confirm; key kept unless ticked).
- Progress: level + history, warm-up % line chart (SVG with ResizeObserver), topics done per book (bars), vocab by box, errors by kind, streak, sessions count.
- [ ] **Step 1: Failing unit tests:** `buildNotes` paths for a sample state; no API key string in any note; table cell with `|` escaped; mastered errors under "Superati"; `uriFor` encodes spaces and newlines; `safeName('a/b:c?')==='a b c'` (collapsed spaces).
- [ ] **Step 2: Failing e2e:** without `showDirectoryPicker` settings shows "Apri in Obsidian" links starting with `obsidian://new?`; export → import of the downloaded text restores a preset error; importing invalid file shows "Backup non valido" and data unchanged; progress renders chart with 3 preset tests and no overflow at 360px.
- [ ] **Step 3–4:** FAIL → implement → PASS. **Step 5:** commit `feat: progress, settings and Obsidian sync`.

### Task 12: README and final verification

**Files:** Create `README.md` (Italian).

Content: what it is; 1) create Gemini key (AI Studio, free tier notes, privacy); 2) publish free on GitHub Pages step by step (create account, new public repo, upload files via web "Add file → Upload files", Settings → Pages → branch main / root, wait, open URL); 3) install as app (Chrome/Edge "Installa", Android "Aggiungi a schermata Home", iPhone Safari "Condividi → Aggiungi a Home"); 4) Obsidian (PC: Collega cartella; phone: Apri in Obsidian; moving between devices via backup file in the vault); 5) how to use with the books (unit field, write full sentences); 6) limits (Gemini quota, voice only Chrome/Edge/Android, Gemini can be wrong → "Gemini ha sbagliato"); 7) updating the app (re-upload files; data stays in browser — export a backup first).

- [ ] **Step 1:** Write README. 
- [ ] **Step 2:** `npm test && npm run e2e` → all PASS; take 1280px and 390px screenshots of Oggi, Topic, Sessione, Errori, Vocabolario, Progressi with mock data and inspect them.
- [ ] **Step 3:** Zip the app files (excluding tests, docs, node_modules) to `english-coach.zip` for upload.
- [ ] **Step 4:** Commit `docs: README and release zip`.
