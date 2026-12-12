// Extractive summarization: rank comments by similarity to the TF-IDF centroid.
// Keep text on the creator's device and use distinct excerpts, never invented quotes.
const stop = new Set(
  "the and for with that this are was were from have had would could you your our but can more very not they their what about just into there when".split(
    " ",
  ),
);

export function rankFeedback(comments: string[]) {
  const frequency = new Map<string, number>();
  const documents = comments.map((text) => {
    const tokens = text.toLowerCase().match(/\p{L}{3,}/gu) ?? [];
    const terms = new Set(tokens.filter((word) => !stop.has(word)));
    terms.forEach((word) =>
      frequency.set(word, (frequency.get(word) ?? 0) + 1),
    );
    return { text, terms };
  });
  const centroid = new Map<string, number>();
  const vectors = documents.map(({ text, terms }) => {
    const weights = new Map<string, number>();
    let norm = 0;
    for (const term of terms) {
      const weight =
        1 + Math.log((1 + documents.length) / (1 + (frequency.get(term) ?? 0)));
      weights.set(term, weight);
      norm += weight * weight;
    }
    for (const [term, weight] of weights) {
      const unit = weight / Math.sqrt(norm);
      weights.set(term, unit);
      centroid.set(term, (centroid.get(term) ?? 0) + unit);
    }
    return { text, weights };
  });
  const ranked = vectors
    .map(({ text, weights }) => {
      let score = 0;
      for (const [term, weight] of weights)
        score += weight * (centroid.get(term) ?? 0);
      return { text, score };
    })
    .sort((a, b) => b.score - a.score);
  const excerpts = Array.from(new Set(ranked.map((item) => item.text.trim())))
    .slice(0, 3)
    .map((text) => (text.length > 180 ? text.slice(0, 180) + "…" : text));
  const terms = Array.from(frequency)
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => word);
  return { terms, excerpts };
}
