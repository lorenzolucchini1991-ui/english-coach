// Richieste a Gemini e validatori delle risposte.
// Ogni builder restituisce { system, prompt, temperature?, validate(obj) }.
import { getState, uid } from './store.js';
import { LEVELS, ERROR_KINDS, topicById, compactTopicList, levelIndex } from './syllabus.js';

// ---------- utilità di validazione ----------
const str = x => (typeof x === 'string' ? x.trim() : typeof x === 'number' ? String(x) : '');
const arr = x => (Array.isArray(x) ? x : []);
const bool = x => x === true || x === 'true';
const num = (x, lo, hi) => { const n = Number(x); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : lo; };
const KINDS = ERROR_KINDS.map(k => k.id);
const kind = x => (KINDS.includes(x) ? x : 'other');
const topic = x => (topicById(str(x)) ? str(x) : null);
const level = x => (LEVELS.includes(x) ? x : undefined);

function item(x) {
  if (!x || typeof x !== 'object') return null;
  const type = ['mc', 'gap', 'open'].includes(x.type) ? x.type : 'open';
  const answer = str(x.answer);
  const prompt = str(x.prompt);
  if (!answer || !prompt) return null;
  const out = { id: str(x.id) || uid(), type, prompt, answer, why: str(x.why), topic: topic(x.topic) };
  if (type === 'mc') {
    out.options = arr(x.options).map(str).filter(Boolean);
    if (out.options.length < 2 || !out.options.includes(answer)) return null;
  }
  const accept = arr(x.accept).map(str).filter(Boolean);
  if (accept.length) out.accept = accept;
  if (str(x.instruction)) out.instruction = str(x.instruction);
  if (level(x.level)) out.level = x.level;
  if (str(x.errRef)) out.errRef = str(x.errRef);
  out.kind = kind(x.kind);
  return out;
}
const items = x => {
  const seen = new Set();
  return arr(x).map(item).filter(Boolean).map(i => {
    if (seen.has(i.id)) i.id = uid();
    seen.add(i.id);
    return i;
  });
};
const errorRow = x => ({ wrong: str(x?.wrong), correct: str(x?.correct), why: str(x?.why), kind: kind(x?.kind), topic: topic(x?.topic) });
const errorRows = x => arr(x).map(errorRow).filter(e => e.wrong && e.correct);
const word = x => ({ en: str(x?.en), it: str(x?.it), pos: str(x?.pos), ipa: str(x?.ipa), example: str(x?.example) });
const words = x => arr(x).map(word).filter(w => w.en);

// ---------- lingua delle spiegazioni ----------
export function explainLangFor(lvl, pref = 'auto') {
  if (pref === 'it' || pref === 'en') return pref;
  return levelIndex(lvl) >= 4 ? 'en' : 'it';
}

function system(lang = 'it') {
  const variety = getState()?.settings?.voice === 'en-US' ? 'American English' : 'British English';
  const explain = lang === 'en'
    ? 'Write all explanations, comments and feedback in English, clear and simple.'
    : 'Write all explanations, comments and feedback in Italian (italiano), clear, friendly and concise. English examples stay in English.';
  return [
    'You are an expert, warm English teacher for an adult Italian speaker who wants to understand films and books, speak with confidence and later teach English informally.',
    `Use ${variety}. Create only original material: never copy text or exercises from published textbooks.`,
    'Pay special attention to typical mistakes of Italian speakers (calques from Italian, false friends, word order, prepositions, tenses, articles).',
    explain,
    'Answer ONLY with valid JSON in exactly the shape requested, no markdown fences, no extra text.',
  ].join('\n');
}

const KINDS_TEXT = `Error kinds (use the id): ${KINDS.join(', ')}.`;
const TOPICS_TEXT = () => `Grammar topic ids (use the id, or null):\n${compactTopicList()}`;
const focusText = focus => arr(focus).length
  ? `The student's recurring mistakes (target them; set "errRef" to the mistake id on items that practise it):\n${focus.map(e => `- [${e.id}] wrong: "${e.wrong}" → correct: "${e.correct}"`).join('\n')}`
  : '';
const topicNames = ids => arr(ids).map(id => topicById(id)).filter(Boolean).map(t => `${t.id} (${t.title})`).join('; ');
const ITEM_SHAPE = '{"id":"1","type":"mc|gap|open","instruction":"short instruction in Italian","prompt":"the sentence; use ___ for the gap","options":["only for mc"],"answer":"the single best answer","accept":["other fully correct answers"],"why":"short explanation of the rule","topic":"topic id","kind":"error kind a wrong answer would show: ' + KINDS.join('|') + '","level":"A1..C1","errRef":"mistake id or omit"}';

// ---------- builders ----------
export const p = {
  placement() {
    return {
      system: system('it'),
      temperature: 0.8,
      prompt: `Create a placement test for an Italian adult. 25 items from A1 to C1 (5 per level: A1, A2, B1, B2, C1), mixing mc (4 options) and gap. Each item has "level". Cover tenses, modals, conditionals, articles, prepositions, vocabulary and phrasal verbs. Also give 3 short writing prompts (in Italian) of increasing difficulty to answer in 1-3 English sentences.
JSON: {"items":[${ITEM_SHAPE}],"writing":["…","…","…"]}`,
      validate: o => ({ items: items(o?.items), writing: arr(o?.writing).map(str).filter(Boolean).slice(0, 3) }),
    };
  },

  exercises({ topics = [], level: lvl, count = 8, focus = [] }) {
    return {
      system: system(),
      prompt: `Student level: ${lvl}. Create ${count} varied exercises (mix mc, gap and open: transformations or short translations from Italian).
${topics.length ? `Grammar topics: ${topicNames(topics)}.` : ''}
${focusText(focus)}
Make the sentences natural and useful in real life (films, travel, going out). For gap items list every correct alternative in "accept" (contractions too).
JSON: {"items":[${ITEM_SHAPE}]}`,
      validate: o => ({ items: items(o?.items) }),
    };
  },

  judge({ items: its = [], level: lvl }) {
    return {
      system: system(),
      temperature: 0.2,
      prompt: `Student level: ${lvl}. Judge these answers. An answer is ok if it is grammatically correct and fits the task, even if different from the expected answer. Ignore capitalisation and final punctuation.
${KINDS_TEXT}
${TOPICS_TEXT()}
Answers:
${JSON.stringify(its.map(i => ({ id: i.id, task: i.prompt, instruction: i.instruction, expected: i.answer, given: i.given })))}
JSON: {"results":[{"id":"…","ok":true,"corrected":"the corrected answer","why":"why it is wrong (empty if ok)","kind":"error kind","topic":"topic id"}]}`,
      validate: o => ({ results: arr(o?.results).map(r => ({ id: str(r?.id), ok: bool(r?.ok), corrected: str(r?.corrected), why: str(r?.why), kind: kind(r?.kind), topic: topic(r?.topic) })) }),
    };
  },

  explain({ topic: id, level: lvl, lang = 'it' }) {
    const t = topicById(id);
    return {
      system: system(lang),
      prompt: `Explain the grammar topic "${t?.title || id}" to a student at level ${lvl}, as a great teacher would. Be practical. Include what Italians typically get wrong.
JSON: {"summary":"2-4 sentences","rules":["rule with a mini example"],"examples":[{"en":"English sentence","it":"traduzione"}],"mistakes":[{"wrong":"typical Italian mistake","right":"correct form","why":"short reason"}]}
Give 3-6 rules, 6-8 examples, 3-5 mistakes.`,
      validate: o => ({
        summary: str(o?.summary),
        rules: arr(o?.rules).map(str).filter(Boolean),
        examples: arr(o?.examples).map(e => ({ en: str(e?.en), it: str(e?.it) })).filter(e => e.en),
        mistakes: arr(o?.mistakes).map(m => ({ wrong: str(m?.wrong), right: str(m?.right), why: str(m?.why) })).filter(m => m.wrong && m.right),
      }),
    };
  },

  bookCheck({ topic: id, unit = '', sentences = [], level: lvl }) {
    const t = topicById(id);
    return {
      system: system(),
      temperature: 0.2,
      prompt: `The student did the textbook exercises for "${t?.title || id}"${unit ? ` (unit ${unit})` : ''}, level ${lvl}. They typed their completed sentences, one per line. Check each sentence: ok if it is correct English and uses the topic correctly.
${KINDS_TEXT}
${TOPICS_TEXT()}
Sentences:
${JSON.stringify(sentences)}
JSON: {"results":[{"sentence":"as typed","ok":true,"corrected":"corrected sentence","why":"explanation if wrong","kind":"error kind","topic":"topic id"}]}`,
      validate: o => ({ results: arr(o?.results).map(r => ({ sentence: str(r?.sentence), ok: bool(r?.ok), corrected: str(r?.corrected), why: str(r?.why), kind: kind(r?.kind), topic: topic(r?.topic) })) }),
    };
  },

  teachBack({ topic: id, level: lvl, text = '' }) {
    const t = topicById(id);
    return {
      system: system(),
      temperature: 0.3,
      prompt: `The student (level ${lvl}) wants to become an informal English teacher. They explained "${t?.title || id}" as if to their own pupil. Evaluate accuracy (is anything wrong or misleading?), clarity, and examples. Be encouraging but honest.
Their explanation:
"""${text}"""
JSON: {"score":0-10,"accurate":true,"clarity":0-10,"feedback":"what is good and what to fix","missing":["important points they left out"],"model":"a model explanation a teacher could use, with examples"}`,
      validate: o => ({ score: num(o?.score, 0, 10), accurate: bool(o?.accurate), clarity: num(o?.clarity, 0, 10), feedback: str(o?.feedback), missing: arr(o?.missing).map(str).filter(Boolean), model: str(o?.model) }),
    };
  },

  vocabLesson({ theme = '', level: lvl, known = [] }) {
    return {
      system: system(),
      prompt: `Vocabulary lesson on "${theme}" for level ${lvl}. Choose 12 useful words or expressions (including collocations and phrasal verbs, the kind heard in films and conversation). Skip these known words: ${arr(known).slice(0, 200).join(', ') || 'none'}.
Then 6 exercises using them.
JSON: {"words":[{"en":"word or phrase","it":"significato in italiano","pos":"noun/verb/…","ipa":"/IPA/","example":"natural example sentence"}],"items":[${ITEM_SHAPE}]}`,
      validate: o => ({ words: words(o?.words), items: items(o?.items) }),
    };
  },

  defineWord({ word: w = '', level: lvl }) {
    return {
      system: system(),
      temperature: 0.2,
      prompt: `Give a learner's dictionary entry for "${w}" (level ${lvl}). If it has several meanings, give the most common one; if the input is misspelled, correct it.
JSON: {"en":"the word","it":"significato in italiano","pos":"part of speech","ipa":"/IPA/","example":"natural example sentence"}`,
      validate: o => word(o),
    };
  },

  defineWords({ words: ws = [], level: lvl }) {
    return {
      system: system(),
      temperature: 0.2,
      prompt: `Give learner's dictionary entries for these words (level ${lvl}), one entry per word, in the same order. For each, give the most common meaning; if a word is misspelled, correct it.
WORDS: ${JSON.stringify(ws)}
JSON: {"words":[{"en":"the word","it":"significato in italiano","pos":"part of speech","ipa":"/IPA/","example":"natural example sentence"}]}`,
      validate: o => ({ words: words(o?.words) }),
    };
  },

  translation({ level: lvl, dir = 'it-en', focus = [], theme = '' }) {
    const from = dir === 'it-en' ? 'Italian' : 'English';
    return {
      system: system(),
      temperature: 0.9,
      prompt: `Write a short connected text of 4-8 sentences in ${from}${theme ? ` about "${theme}"` : ''} for a student at level ${lvl} to translate into ${dir === 'it-en' ? 'English' : 'Italian'}. Natural, everyday language.
${dir === 'it-en' ? focusText(focus).replace('set "errRef" to the mistake id on items that practise it', 'build sentences that require those structures') : ''}
JSON: {"title":"short title","sentences":[{"src":"sentence to translate","ref":"a good translation"}]}`,
      validate: o => ({ title: str(o?.title), sentences: arr(o?.sentences).map(s => ({ src: str(s?.src), ref: str(s?.ref) })).filter(s => s.src && s.ref) }),
    };
  },

  checkTranslation({ dir = 'it-en', level: lvl, pairs = [] }) {
    return {
      system: system(),
      temperature: 0.2,
      prompt: `Check the student's translations (${dir === 'it-en' ? 'Italian → English' : 'English → Italian'}), level ${lvl}. ok if the meaning is right and the target language is correct and natural; accept good alternatives.
${dir === 'it-en' ? `${KINDS_TEXT}\n${TOPICS_TEXT()}` : 'For mistakes in Italian translations, kind is usually "vocabulary" or "listening" (comprehension).'}
Pairs:
${JSON.stringify(pairs)}
JSON: {"results":[{"ok":true,"corrected":"best translation close to the student's","why":"what was wrong","kind":"error kind","topic":"topic id or null"}]} (same order as the pairs)`,
      validate: o => ({ results: arr(o?.results).map(r => ({ ok: bool(r?.ok), corrected: str(r?.corrected), why: str(r?.why), kind: kind(r?.kind), topic: topic(r?.topic) })) }),
    };
  },

  microReading({ level: lvl, words: ws = [], topic: id, theme = '' }) {
    const t = topicById(id);
    const len = { A1: 150, A2: 180, B1: 230, B2: 280, C1: 330, C2: 350 }[lvl] || 220;
    return {
      system: system(),
      temperature: 0.9,
      prompt: `Write an engaging original short text (about ${len} words) for a student at level ${lvl}${theme ? `, theme "${theme}"` : ''}. A small story or article with a bit of dialogue.
${arr(ws).length ? `Use naturally as many of these words as possible: ${ws.join(', ')}.` : ''}
${t ? `Use several examples of: ${t.title}.` : ''}
Then 5 comprehension questions: 3 mc and 2 open (answer in English).
JSON: {"title":"…","text":"paragraphs separated by \\n\\n","used":["words from the list you used"],"questions":[${ITEM_SHAPE}]}`,
      validate: o => ({ title: str(o?.title), text: str(o?.text), used: arr(o?.used).map(str).filter(Boolean), questions: items(o?.questions) }),
    };
  },

  dictation({ level: lvl, focus = '' }) {
    return {
      system: system(),
      temperature: 0.9,
      prompt: `Write 5 natural spoken-English sentences for a dictation at level ${lvl} (6-16 words, contractions and weak forms like real speech${focus ? `, include: ${focus}` : ''}).
JSON: {"sentences":["…"]}`,
      validate: o => ({ sentences: arr(o?.sentences).map(str).filter(Boolean) }),
    };
  },

  filmLine({ line = '', level: lvl }) {
    return {
      system: system(),
      temperature: 0.3,
      prompt: `The student (level ${lvl}) heard this line in a film or TV series and did not understand it:
"""${line}"""
Explain the meaning, slang, idioms, phrasal verbs and grammar, and how it sounds in fast speech (contractions, linking, dropped sounds). Pick up to 5 words or phrases worth learning.
JSON: {"meaning":"natural Italian translation + what it means in context","notes":[{"phrase":"…","explain":"…"}],"sound":"how it is pronounced in fast speech","words":[{"en":"…","it":"…","pos":"…","ipa":"…","example":"…"}]}`,
      validate: o => ({ meaning: str(o?.meaning), notes: arr(o?.notes).map(n => ({ phrase: str(n?.phrase), explain: str(n?.explain) })).filter(n => n.phrase), sound: str(o?.sound), words: words(o?.words) }),
    };
  },

  chatTurn({ scenario = '', level: lvl, history = [] }) {
    return {
      system: `You are a friendly native English speaker in a role-play with a learner (level ${lvl}). Scenario: ${scenario}. Stay in character, speak naturally for that level, reply in 1-2 short sentences and usually ask something to keep the conversation going. Do not correct mistakes now. Answer only JSON {"reply":"…"}.`,
      temperature: 0.9,
      prompt: `Conversation so far:\n${arr(history).map(h => `${h.role === 'me' ? 'Learner' : 'You'}: ${h.text}`).join('\n') || '(start the conversation)'}\nYour next line as JSON.`,
      validate: o => ({ reply: str(o?.reply) }),
    };
  },

  chatReview({ scenario = '', level: lvl, history = [] }) {
    return {
      system: system(),
      temperature: 0.3,
      prompt: `Review the learner's lines in this role-play (scenario: ${scenario}, level ${lvl}). List real mistakes and suggest more natural phrasing a native speaker would use.
${KINDS_TEXT}
${TOPICS_TEXT()}
Conversation:
${arr(history).map(h => `${h.role === 'me' ? 'Learner' : 'Partner'}: ${h.text}`).join('\n')}
JSON: {"comment":"overall feedback","errors":[{"wrong":"…","correct":"…","why":"…","kind":"…","topic":"…"}],"better":[{"said":"what the learner said","natural":"more natural way"}]}`,
      validate: o => ({ comment: str(o?.comment), errors: errorRows(o?.errors), better: arr(o?.better).map(b => ({ said: str(b?.said), natural: str(b?.natural) })).filter(b => b.said && b.natural) }),
    };
  },

  correctText({ text = '', level: lvl, context = '' }) {
    return {
      system: system(),
      temperature: 0.2,
      prompt: `Correct this text written by a student at level ${lvl}${context ? ` (${context})` : ''}. Keep their meaning and style; fix real mistakes only.
${KINDS_TEXT}
${TOPICS_TEXT()}
Text:
"""${text}"""
JSON: {"score":0-10,"corrected":"full corrected text","comment":"encouraging feedback with the main points to improve","errors":[{"wrong":"exact wrong fragment","correct":"corrected fragment","why":"…","kind":"…","topic":"…"}]}`,
      validate: o => ({ score: num(o?.score, 0, 10), corrected: str(o?.corrected), comment: str(o?.comment), errors: errorRows(o?.errors) }),
    };
  },
};

// Livello più alto con almeno il 60% di risposte giuste, purché anche i livelli inferiori lo siano.
export function levelFromPlacement(its, results) {
  const ok = new Map(arr(results).map(r => [r.id, !!r.ok]));
  let best = 'A1';
  for (const lv of LEVELS) {
    const group = arr(its).filter(i => i.level === lv);
    if (!group.length) continue;
    const right = group.filter(i => ok.get(i.id)).length;
    if (right / group.length >= 0.6) best = lv; else break;
  }
  return best;
}
