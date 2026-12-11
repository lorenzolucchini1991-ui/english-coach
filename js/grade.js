// Correzione locale: ciò che si può decidere senza chiamare Gemini.

export function normalize(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?,;:]+$/, '')
    .trim();
}

// true = giusto, false = sbagliato, null = da far valutare a Gemini
export function checkLocal(item, given) {
  const g = normalize(given);
  if (!g) return false;
  if (item.type === 'mc') return String(given) === String(item.answer);
  if (item.type === 'gap') {
    const ok = [item.answer, ...(item.accept || [])].some(a => normalize(a) === g);
    return ok ? true : null;
  }
  return null;
}

const bare = w => normalize(w).replace(/[^\p{L}\p{N}']/gu, '');

// Allinea le parole attese con quelle scritte (LCS) e segna quelle mancanti o sbagliate.
export function wordDiff(expected, given) {
  const exp = String(expected ?? '').split(/\s+/).filter(Boolean);
  const got = String(given ?? '').split(/\s+/).filter(Boolean).map(bare);
  const e = exp.map(bare);
  const n = e.length, m = got.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      L[i][j] = e[i] === got[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ok = new Array(n).fill(false);
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (e[i] === got[j]) { ok[i] = true; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  return exp.map((word, k) => ({ word, ok: ok[k] }));
}

export const diffScore = d => (d.length ? d.filter(x => x.ok).length / d.length : 0);
