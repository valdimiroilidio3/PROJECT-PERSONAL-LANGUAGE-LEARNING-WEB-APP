/** Comparação textual: não mede sotaque, fonética nem entoação. */
export function normalizeSpeechText(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase().replace(/[’']/gu, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

/** Distância por palavras: inserções, omissões e substituições reduzem a pontuação. */
export function speechMatchScore(expected: string, heard: string): number {
  const a = normalizeSpeechText(expected).split(' ').filter(Boolean);
  const b = normalizeSpeechText(heard).split(' ').filter(Boolean);
  if (!a.length || !b.length) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + Number(a[i - 1] !== b[j - 1]));
    }
    previous = current;
  }
  return Math.max(0, Math.round(100 * (1 - previous[b.length] / Math.max(a.length, b.length))));
}
