// Finds the memory pieces most related to a question.
const STOP = new Set(('a an and are as at be been but by can could did do does for from had has have he her hers him his how i in is it its me my of on or our she so tell than that the their them then there these they this to us was we were what when where which who whom why will with would you your about any some ever used').split(' '));

const stem = (word) => (word.length > 4 ? word.replace(/(ing|ed|es|s)$/, '') : word.replace(/s$/, ''));

export function terms(text, ignore = '') {
  const split = (value) => (value.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).map(stem);
  const skip = new Set(split(ignore));
  return [...new Set(split(text).filter((w) => !STOP.has(w) && !skip.has(w)))];
}

export function cosine(a, b) {
  if (!a?.length || a.length !== b?.length) return 0;
  let dot = 0; let na = 0; let nb = 0;
  for (let i = 0; i < a.length; i += 1) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/**
 * items: [{ text, embedding? }]. Uses meaning (embeddings) when available, else shared words.
 * strict: only return items sharing most of the question's words (used when there is no LLM).
 */
export function rank(question, items, { queryVector, ignore, limit = 6, strict = false } = {}) {
  const wanted = terms(question, ignore);
  const needed = Math.max(1, Math.ceil(wanted.length * 0.6));
  return items
    .map((item) => {
      const found = new Set(terms(item.text));
      const matched = wanted.filter((w) => found.has(w)).length;
      const words = wanted.length ? matched / wanted.length : 0;
      return { ...item, matched, score: Math.max(words, cosine(queryVector, item.embedding)) };
    })
    .filter((item) => (strict ? wanted.length > 0 && item.matched >= needed : true))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
