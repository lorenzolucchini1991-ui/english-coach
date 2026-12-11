// Percorso di studio: argomenti ordinati come nei libri di grammatica di R. Murphy.
// Solo nomi generici di argomenti grammaticali: nessun testo dei libri.

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const BOOKS = [
  { id: 'essential', title: 'Essential Grammar in Use', from: 'A1', to: 'B1' },
  { id: 'grammar', title: 'English Grammar in Use', from: 'B1', to: 'B2' },
  { id: 'advanced', title: 'Advanced Grammar in Use', from: 'C1', to: 'C1' },
];

const list = (book, prefix, rows) =>
  rows.map(([level, title], i) => ({ id: prefix + String(i + 1).padStart(2, '0'), book, level, title }));

const ESSENTIAL = list('essential', 'e', [
  ['A1', 'am / is / are'],
  ['A1', 'am / is / are: domande'],
  ['A1', 'Present continuous (I am doing)'],
  ['A1', 'Present continuous: domande'],
  ['A1', 'Present simple (I do / work / like)'],
  ['A1', "Present simple: negativa (I don't…)"],
  ['A1', 'Present simple: domande (Do you…?)'],
  ['A1', 'Present continuous o present simple?'],
  ['A1', 'have got / have'],
  ['A1', 'was / were'],
  ['A1', 'Past simple: verbi regolari e irregolari'],
  ['A1', "Past simple: negativa e domande (didn't, did…?)"],
  ['A1', 'there is / there are, there was / there were'],
  ['A1', 'Pronomi: I / me / my / mine'],
  ['A1', "Genitivo sassone ('s)"],
  ['A1', 'a / an e plurali'],
  ['A1', 'this / that / these / those'],
  ['A1', 'Imperativo e let’s'],
  ['A1', 'can / can’t'],
  ['A1', 'Preposizioni di tempo: at / on / in'],
  ['A1', 'Preposizioni di luogo: in / at / on, next to, between'],
  ['A2', 'Past continuous (I was doing)'],
  ['A2', 'Present perfect (I have done)'],
  ['A2', 'Present perfect: ever, never, just, already, yet'],
  ['A2', 'Present perfect: for, since, how long'],
  ['A2', 'Present perfect o past simple?'],
  ['A2', 'Passivo: is done / was done'],
  ['A2', 'Futuro: present continuous per i programmi'],
  ['A2', 'Futuro: going to'],
  ['A2', 'Futuro: will / shall'],
  ['A2', 'might'],
  ['A2', 'could, be able to'],
  ['A2', 'must / mustn’t / don’t need to'],
  ['A2', 'should'],
  ['A2', 'have to'],
  ['A2', 'would like, I’d rather'],
  ['A2', 'used to'],
  ['A2', 'Domande: ordine delle parole, who / what / which'],
  ['A2', 'Risposte brevi e so / neither do I'],
  ['A2', 'Verbo + -ing o verbo + to'],
  ['A2', 'make / do / have / get'],
  ['A2', 'myself / yourself…, each other'],
  ['A2', 'Numerabili e non numerabili'],
  ['A2', 'a / an o the'],
  ['A2', 'the: quando si usa e quando no'],
  ['A2', 'some / any'],
  ['A2', 'no / none, nothing / nobody / nowhere'],
  ['A2', 'much / many / a lot, (a) little / (a) few'],
  ['A2', 'all / every / each, both / either / neither'],
  ['A2', 'Aggettivi e avverbi (quick / quickly)'],
  ['A2', 'Comparativi (older than, more expensive than)'],
  ['A2', 'Superlativi (the oldest, the most expensive)'],
  ['A2', 'too / enough'],
  ['A2', 'Ordine delle parole: avverbi di frequenza, still / yet / already'],
  ['A2', 'Preposizioni di movimento e dopo i verbi'],
  ['B1', 'Phrasal verbs di base (get up, look for…)'],
  ['B1', 'and / but / or / so / because, when / while / before / after'],
  ['B1', 'if + present (primo condizionale)'],
  ['B1', 'if I had… / if I were… (secondo condizionale)'],
  ['B1', 'Relative: who / which / that'],
  ['B1', 'Discorso indiretto di base: say / tell'],
]);

const GRAMMAR_IN_USE = list('grammar', 'g', [
  ['B1', 'Present continuous e present simple: confronto'],
  ['B1', 'Verbi di stato (know, want, believe…)'],
  ['B1', 'Past simple e past continuous'],
  ['B1', 'Present perfect simple'],
  ['B1', 'Present perfect continuous'],
  ['B1', 'Present perfect simple o continuous?'],
  ['B1', 'how long, for, since; present perfect o past simple'],
  ['B1', 'Past perfect (I had done)'],
  ['B1', 'Past perfect continuous'],
  ['B1', 'used to e would per le abitudini passate'],
  ['B1', 'Futuro: present tenses, going to, will'],
  ['B1', 'Future continuous e future perfect'],
  ['B1', 'when / if / as soon as + present per il futuro'],
  ['B1', 'can, could, be able to'],
  ['B1', 'may, might, could: possibilità'],
  ['B1', 'must e can’t: deduzione'],
  ['B1', 'must, have to, need, should, had better'],
  ['B1', 'Verbi modali al passato (should have, must have, could have)'],
  ['B1', 'Primo e secondo condizionale'],
  ['B1', 'Terzo condizionale (if I had known…)'],
  ['B1', 'wish e if only'],
  ['B1', 'Passivo: tutti i tempi'],
  ['B1', 'it is said that… / he is said to…'],
  ['B1', 'have / get something done'],
  ['B1', 'Discorso indiretto: tempi e verbi introduttivi'],
  ['B1', 'Domande indirette (Do you know where…?)'],
  ['B1', 'Question tags'],
  ['B1', 'Verbo + -ing o + to: remember, stop, try, regret'],
  ['B1', 'Verbo + oggetto + infinito (want you to…)'],
  ['B1', 'prefer e would rather'],
  ['B1', 'Preposizioni + -ing (good at doing, instead of doing)'],
  ['B1', 'be used to / get used to'],
  ['B1', 'Articoli: casi difficili (school, hospital, nomi geografici)'],
  ['B1', 'Quantificatori avanzati (all of, most of, none of)'],
  ['B2', 'Relative defining e non-defining'],
  ['B2', 'Relative con preposizioni, whose, whom, what'],
  ['B2', 'Participle clauses (-ing e -ed)'],
  ['B2', 'Aggettivi in -ing e -ed; ordine degli aggettivi'],
  ['B2', 'Comparazioni: as…as, the…the…, far / much'],
  ['B2', 'Posizione degli avverbi'],
  ['B2', 'although, though, even though, in spite of, despite'],
  ['B2', 'in case, unless, as long as, provided'],
  ['B2', 'so that, in order to, so…that, such…that'],
  ['B2', 'as, like, as if'],
  ['B2', 'for, during, while; by, until'],
  ['B2', 'Aggettivo + preposizione'],
  ['B2', 'Verbo + preposizione'],
  ['B2', 'Sostantivo + preposizione'],
  ['B2', 'Phrasal verbs: in, out, on, off, up, down, away, back'],
  ['B2', 'Condizionali misti e alternative a if'],
  ['B2', 'Connettivi del discorso (however, therefore, whereas)'],
]);

const ADVANCED = list('advanced', 'a', [
  ['C1', 'Tempi verbali: sfumature di aspetto e prospettiva'],
  ['C1', 'Verbi di stato usati in forma progressiva'],
  ['C1', 'Futuro nel passato (was going to, was about to)'],
  ['C1', 'be to + infinito (is to, was to have)'],
  ['C1', 'Modali: sfumature di probabilità e obbligo'],
  ['C1', 'would, will e shall: usi meno comuni'],
  ['C1', 'Congiuntivo (I suggest he go…)'],
  ['C1', 'Condizionali avanzati (were to, should you…)'],
  ['C1', 'Inversione dopo avverbi negativi (Never have I…)'],
  ['C1', 'Frasi scisse (It was… that, What I need is…)'],
  ['C1', 'Enfasi con do / did e posizione degli elementi'],
  ['C1', 'Ellissi e sostituzione (so, not, do so)'],
  ['C1', 'Passivo avanzato e verbi con due oggetti'],
  ['C1', 'Causativi: have, get, make, let'],
  ['C1', 'Discorso indiretto avanzato e reporting verbs'],
  ['C1', 'Infiniti perfetti e passivi (to have done, to be done)'],
  ['C1', 'Gerundio o infinito: cambi di significato avanzati'],
  ['C1', 'Proposizioni participiali e assolute'],
  ['C1', 'Relative ridotte e relative nominali'],
  ['C1', 'Articoli con nomi astratti e generici'],
  ['C1', 'Sostantivi collettivi e accordo soggetto-verbo'],
  ['C1', 'Nominalizzazione e stile formale'],
  ['C1', 'Aggettivi composti e aggettivi dopo il nome'],
  ['C1', 'Avverbi di commento e di atteggiamento'],
  ['C1', 'Gradazione: quite, rather, fairly, pretty'],
  ['C1', 'Congiunzioni e subordinate avanzate (whereas, whilst, lest)'],
  ['C1', 'Linking adverbials nella scrittura'],
  ['C1', 'Preposizioni complesse (in view of, on account of)'],
  ['C1', 'Phrasal verbs e prepositional verbs avanzati'],
  ['C1', 'Registro: formale e informale'],
  ['C1', 'Inglese parlato: frasi spezzate, tag, vague language'],
]);

export const GRAMMAR = [...ESSENTIAL, ...GRAMMAR_IN_USE, ...ADVANCED];

export const VOCAB_THEMES = [
  ['A1', 'Famiglia e relazioni'], ['A1', 'Descrivere le persone'], ['A1', 'Casa e arredamento'],
  ['A1', 'Routine quotidiana'], ['A1', 'Cibo e bevande'], ['A1', 'Numeri, date e orari'],
  ['A1', 'Vestiti'], ['A1', 'Tempo atmosferico'], ['A1', 'In città: luoghi e negozi'],
  ['A2', 'Fare la spesa e soldi'], ['A2', 'Salute e corpo'], ['A2', 'Lavori e lavoro'],
  ['A2', 'Scuola e studio'], ['A2', 'Trasporti e viaggi'], ['A2', 'Vacanze e hotel'],
  ['A2', 'Tempo libero e hobby'], ['A2', 'Sport'], ['A2', 'Al ristorante e al bar'],
  ['A2', 'Sentimenti ed emozioni'], ['A2', 'Collocazioni: make e do'],
  ['B1', 'Carattere e personalità'], ['B1', 'Amicizia e uscite'], ['B1', 'Tecnologia e internet'],
  ['B1', 'Cinema e serie TV'], ['B1', 'Libri e lettura'], ['B1', 'Musica'],
  ['B1', 'Ambiente e natura'], ['B1', 'Città e campagna'], ['B1', 'Phrasal verbs con get, take, put'],
  ['B1', 'Formazione delle parole: prefissi e suffissi'], ['B1', 'Falsi amici italiano-inglese'],
  ['B2', 'Lavoro e carriera'], ['B2', 'Media e notizie'], ['B2', 'Crimine e legge'],
  ['B2', 'Società e politica'], ['B2', 'Linguaggio di film e serie: espressioni comuni'],
  ['B2', 'Inglese informale e slang'], ['B2', 'Modi di dire (idioms)'],
  ['B2', 'Collocazioni con aggettivi e avverbi'], ['B2', 'Formale e informale'],
  ['C1', 'Sfumature di significato (sinonimi)'], ['C1', 'Metafore e linguaggio figurato'],
  ['C1', 'Discutere e argomentare'], ['C1', 'Linguaggio per insegnare: spiegare e correggere'],
  ['C1', 'Phrasal verbs avanzati'],
].map(([level, title], i) => ({ id: 'v' + String(i + 1).padStart(2, '0'), level, title }));

export const ERROR_KINDS = [
  { id: 'calque', label: 'Calco dall’italiano' },
  { id: 'false-friend', label: 'Falso amico' },
  { id: 'word-order', label: 'Ordine delle parole' },
  { id: 'preposition', label: 'Preposizione' },
  { id: 'tense', label: 'Tempo verbale' },
  { id: 'article', label: 'Articolo' },
  { id: 'spelling', label: 'Ortografia' },
  { id: 'vocabulary', label: 'Lessico' },
  { id: 'listening', label: 'Ascolto' },
  { id: 'other', label: 'Altro' },
];

export const SCENARIOS = [
  { id: 'bar', title: 'Al bar o al pub', brief: 'Ordinare da bere e fare due chiacchiere con il barista.' },
  { id: 'restaurant', title: 'Al ristorante', brief: 'Prenotare, ordinare, chiedere il conto, lamentarsi con gentilezza.' },
  { id: 'directions', title: 'Chiedere indicazioni', brief: 'Sei in una città straniera e devi trovare un posto.' },
  { id: 'smalltalk', title: 'Chiacchiere con uno sconosciuto', brief: 'Small talk a una festa o in viaggio.' },
  { id: 'film', title: 'Raccontare un film', brief: 'Racconta un film o una serie e di’ cosa ne pensi.' },
  { id: 'book', title: 'Raccontare un libro', brief: 'Parla di un libro che stai leggendo.' },
  { id: 'friends', title: 'Uscita con amici', brief: 'Organizzare una serata e decidere cosa fare.' },
  { id: 'hotel', title: 'In hotel', brief: 'Check-in, problemi con la camera, consigli in zona.' },
  { id: 'work', title: 'Lavoro', brief: 'Presentarti e parlare del tuo lavoro.' },
  { id: 'lesson', title: 'Dare una lezione', brief: 'Tu sei l’insegnante: spiega qualcosa a uno studente.' },
  { id: 'free', title: 'Argomento libero', brief: 'Parla di quello che vuoi.' },
];

export const READING_THEMES = ['Film e serie', 'Viaggi', 'Vita quotidiana', 'Lavoro', 'Cultura', 'Sport', 'Cucina', 'Tecnologia', 'Natura', 'Storie e misteri'];

const byId = new Map(GRAMMAR.map(t => [t.id, t]));
export const topicById = id => byId.get(id);
export const topicsOfBook = book => GRAMMAR.filter(t => t.book === book);
export const levelIndex = level => LEVELS.indexOf(level);
export const bookForLevel = level => {
  const i = levelIndex(level);
  return i <= 1 ? 'essential' : i <= 3 ? 'grammar' : 'advanced';
};
export const nextTopic = (topicsState, book) =>
  topicsOfBook(book).find(t => !['done', 'known'].includes(topicsState?.[t.id]?.status)) || null;
export const compactTopicList = () => GRAMMAR.map(t => `${t.id}: ${t.title}`).join('\n');
export const themeById = id => VOCAB_THEMES.find(v => v.id === id);
export const kindLabel = id => (ERROR_KINDS.find(k => k.id === id) || ERROR_KINDS.at(-1)).label;
