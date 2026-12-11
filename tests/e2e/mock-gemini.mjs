// Finto Gemini per i test end-to-end: risponde in base alle parole chiave della richiesta.
const norm = s => String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');

const item = (id, o) => ({ id: String(id), why: 'Spiegazione di prova.', topic: 'e23', ...o });
const placementItems = () => {
  const out = [];
  let n = 0;
  for (const level of ['A1', 'A2', 'B1', 'B2', 'C1'])
    for (let i = 0; i < 5; i++) out.push(item(++n, { type: 'mc', level, prompt: `${level} question ${i + 1}`, options: ['right', 'wrong'], answer: 'right' }));
  return out;
};

export function fixture(prompt, system) {
  const P = prompt || '';
  if (/Return \{"ok":true\}/.test(P)) return { ok: true };
  if (/placement test/.test(P)) return { items: placementItems(), writing: ['Presentati.', 'Racconta il tuo weekend.', 'Cosa pensi dei social?'] };
  if (/Judge these answers/.test(P)) {
    const list = JSON.parse(P.slice(P.indexOf('Answers:') + 8, P.indexOf('JSON: {"results"')).trim());
    return { results: list.map(a => {
      const ok = norm(a.given) === norm(a.expected) || norm(a.given).startsWith('good');
      return { id: a.id, ok, corrected: a.expected, why: ok ? '' : 'Qui serve un altro tempo verbale.', kind: 'tense', topic: 'e23' };
    }) };
  }
  if (/varied exercises/.test(P)) {
    const refs = [...P.matchAll(/- \[([^\]]+)\] wrong/g)].map(m => m[1]);
    const items = [
      item(1, { type: 'gap', prompt: 'I ___ (see) him yesterday.', answer: 'saw', errRef: refs[0] }),
      item(2, { type: 'mc', prompt: 'She ___ in Rome since 2020.', options: ['lives', 'has lived'], answer: 'has lived', errRef: refs[1] }),
      item(3, { type: 'open', prompt: 'Traduci: Non l’ho mai visto.', answer: "I've never seen it.", errRef: refs[2] }),
    ];
    return { items };
  }
  if (/Explain the grammar topic/.test(P)) return {
    summary: 'Il present perfect collega passato e presente.',
    rules: ['Si forma con **have/has** + participio.', 'Non si usa con *yesterday*.'],
    examples: [{ en: "I've already eaten.", it: 'Ho già mangiato.' }],
    mistakes: [{ wrong: 'I have seen him yesterday', right: 'I saw him yesterday', why: 'Tempo definito → past simple.' }],
  };
  if (/did the textbook exercises/.test(P)) {
    const sentences = JSON.parse(P.slice(P.indexOf('Sentences:') + 10, P.indexOf('JSON:')).trim());
    return { results: sentences.map(s => /have seen .*yesterday/i.test(s)
      ? { sentence: s, ok: false, corrected: s.replace(/have seen/i, 'saw'), why: 'Con yesterday si usa il past simple.', kind: 'tense', topic: 'e26' }
      : { sentence: s, ok: true, corrected: s, why: '', kind: 'other', topic: null }) };
  }
  if (/informal English teacher/.test(P)) return { score: 7, accurate: true, clarity: 8, feedback: 'Buona spiegazione.', missing: ['Esempi con yet'], model: 'We use the present perfect…' };
  if (/Vocabulary lesson/.test(P)) return {
    words: [
      { en: 'boarding pass', it: 'carta d’imbarco', pos: 'noun', ipa: '/ˈbɔːdɪŋ pɑːs/', example: 'Can I see your boarding pass?' },
      { en: 'to check in', it: 'fare il check-in', pos: 'phrasal verb', ipa: '/tʃek ɪn/', example: 'We checked in at six.' },
    ],
    items: [item(1, { type: 'gap', prompt: 'Show your ___ pass.', answer: 'boarding' })],
  };
  if (/dictionary entries for these words/.test(P)) {
    const ws = JSON.parse(P.match(/WORDS: (\[.*\])/)[1]);
    return { words: ws.map(w => ({ en: w, it: 'significato', pos: 'noun', ipa: '/x/', example: `${w} in a sentence.` })) };
  }
  if (/dictionary entry/.test(P)) {
    const w = (P.match(/entry for "([^"]+)"/) || [])[1] || 'word';
    return { en: w, it: 'alla fine', pos: 'adverb', ipa: '/ɪˈventʃuəli/', example: `${w} in a sentence.` };
  }
  if (/connected text of 4-8 sentences/.test(P)) return { title: 'Una serata', sentences: [
    { src: 'Ieri sono andato al cinema.', ref: 'Yesterday I went to the cinema.' },
    { src: 'Il film era bellissimo.', ref: 'The film was beautiful.' },
  ] };
  if (/Check the student's translations/.test(P)) {
    const pairs = JSON.parse(P.slice(P.indexOf('Pairs:') + 6, P.indexOf('JSON:')).trim());
    return { results: pairs.map(x => /have gone/i.test(x.given)
      ? { ok: false, corrected: x.ref, why: 'Yesterday → past simple.', kind: 'tense', topic: 'e26' }
      : { ok: true, corrected: x.given, why: '', kind: 'other', topic: null }) };
  }
  if (/engaging original short text/.test(P)) return {
    title: 'The late train', text: 'Anna missed the train.\n\nEventually she took a taxi.', used: ['eventually'],
    questions: [item(1, { type: 'mc', prompt: 'What did Anna miss?', options: ['the train', 'the bus'], answer: 'the train' })],
  };
  if (/for a dictation/.test(P)) return { sentences: ["I'm going out tonight.", 'She has never been to London.'] };
  if (/heard this line/.test(P)) return { meaning: 'Calmati, amico.', notes: [{ phrase: 'chill out', explain: 'rilassarsi' }], sound: '/tʃɪˈlaʊt/', words: [{ en: 'chill out', it: 'rilassarsi', pos: 'phrasal verb', ipa: '', example: 'Just chill out.' }] };
  if (/Stay in character/.test(system || '')) return { reply: 'Hi! What can I get you?' };
  if (/Review the learner/.test(P)) return { comment: 'Bravo!', errors: [{ wrong: 'I want a beer please', correct: "I'd like a beer, please", why: 'Più cortese.', kind: 'calque', topic: null }], better: [{ said: 'I want a beer', natural: "Could I get a beer?" }] };
  if (/Correct this text/.test(P)) return { score: 6, corrected: 'I went to London last year.', comment: 'Buon lavoro.', errors: [{ wrong: 'I have gone to London last year', correct: 'I went to London last year', why: 'last year → past simple', kind: 'tense', topic: 'e26' }] };
  return { error: 'no fixture' };
}

export async function installMock(page, opts = {}) {
  const state = { failNext: [], garbage: 0, calls: [] };
  await page.route('https://generativelanguage.googleapis.com/**', async route => {
    const req = route.request();
    if (req.method() === 'GET') {
      return route.fulfill({ json: { models: [
        { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
        { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
      ] } });
    }
    const body = JSON.parse(req.postData() || '{}');
    const prompt = body.contents?.[0]?.parts?.[0]?.text || '';
    const system = body.systemInstruction?.parts?.[0]?.text || '';
    state.calls.push(prompt);
    if (state.failNext.length) {
      const status = state.failNext.shift();
      return route.fulfill({ status, json: { error: status === 429 ? { status: 'RESOURCE_EXHAUSTED' } : { status: 'PERMISSION_DENIED', message: 'denied' } } });
    }
    let text;
    if (state.garbage > 0) { state.garbage--; text = 'not json at all'; }
    else text = JSON.stringify((opts.fixture || fixture)(prompt, system));
    return route.fulfill({ json: { candidates: [{ content: { parts: [{ text }] } }] } });
  });
  return state;
}
