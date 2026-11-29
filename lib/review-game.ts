// ---------------------------------------------------------------------------
// Construção das cartas de uma sessão de revisão (Smart Learning v1).
// Lógica pura e testável — sem I/O, sem persistência, sem efeitos.
// ---------------------------------------------------------------------------

import type { VocabularyItem } from './types';

export type ReviewGameType = 'recognition' | 'recall' | 'translation' | 'listening';

export interface ReviewCard {
  /** Chave estável dentro da sessão construída. */
  key: string;
  itemId: string;
  type: ReviewGameType;
  /** Opções de múltipla escolha (só para recognition/listening). */
  options: string[];
  /** Resposta correta entre as opções (só para recognition/listening). */
  correctOption: string | null;
}

/** Primeira variante de uma tradução composta ("olá; oi" → "olá"). */
export function primaryTranslation(value: string): string {
  return value.split(/[;/|,]/)[0].trim();
}

/** Normalização tolerante para comparar respostas escritas. */
export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, ' ');
}

/** Partes aceitáveis de uma resposta escrita ("olá; oi" → ["olá", "oi"]). */
export function answerParts(value: string): string[] {
  return value
    .split(/[;/|,]/)
    .map(normalizeAnswer)
    .filter(Boolean);
}

/** true se a resposta escrita corresponde a alguma variante aceite. */
export function answersMatch(typed: string, expected: string): boolean {
  const input = normalizeAnswer(typed);
  if (!input) return false;
  return answerParts(expected).some((part) => part === input);
}

/** Deterministic Fisher–Yates com rng injetável (testável). */
export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Distratores únicos para múltipla escolha: outras traduções do caderno,
 * excluindo qualquer variante da própria palavra. Cada opção é o segmento
 * em bruto visível na UI (ex.: "mais" de "piu; mais").
 */
export function pickDistractors(
  item: VocabularyItem,
  pool: VocabularyItem[],
  count = 3,
  rng: () => number = Math.random,
): string[] {
  const own = new Set(answerParts(item.translation));
  const seen = new Set<string>();
  const candidates: string[] = [];
  for (const other of pool) {
    if (other.id === item.id) continue;
    const rawParts = other.translation.split(/[;/|,]/).map((part) => part.trim()).filter(Boolean);
    for (const raw of rawParts) {
      const norm = normalizeAnswer(raw);
      if (!norm || own.has(norm) || seen.has(norm)) continue;
      seen.add(norm);
      candidates.push(raw);
      break;
    }
  }
  return shuffle(candidates, rng).slice(0, count);
}

/** Tipos de exercício disponíveis para a língua (listening só com fala). */
export function availableGameTypes(speech: boolean): ReviewGameType[] {
  return speech
    ? ['recognition', 'recall', 'translation', 'listening']
    : ['recognition', 'recall', 'translation'];
}

/**
 * Constrói as cartas da sessão a partir da fila já ordenada e deduplicada
 * (ver buildReviewSession). Distribui os tipos em rotação para garantir
 * variedade; se não houver distratores suficientes no caderno, cai para
 * escrita livre em vez de esconder a palavra.
 */
export function buildReviewCards(
  sessionItems: VocabularyItem[],
  pool: VocabularyItem[],
  options: { speech: boolean; rng?: () => number } = { speech: false },
): ReviewCard[] {
  const { speech, rng = Math.random } = options;
  const types = availableGameTypes(speech);
  return sessionItems.map((item, index) => {
    const type = types[index % types.length];
    if (type === 'recognition' || type === 'listening') {
      const correct = primaryTranslation(item.translation);
      const distractors = pickDistractors(item, pool, 3, rng);
      if (distractors.length < 2) {
        return { key: `${item.id}-${index}`, itemId: item.id, type: 'recall' as const, options: [], correctOption: null };
      }
      return {
        key: `${item.id}-${index}`,
        itemId: item.id,
        type,
        options: shuffle([correct, ...distractors], rng),
        correctOption: correct,
      };
    }
    return { key: `${item.id}-${index}`, itemId: item.id, type, options: [], correctOption: null };
  });
}

/** Explicação curta mostrada no feedback imediato. */
export function explanationFor(item: VocabularyItem): string {
  const base = `“${item.term}” significa “${primaryTranslation(item.translation)}”.`;
  return item.example ? `${base} Exemplo: ${item.example}` : base;
}

/** Mapeia o resultado do primeiro contacto para a qualidade SRS. */
export function qualityForFirstTry(correct: boolean): 'good' | 'again' {
  return correct ? 'good' : 'again';
}

/** Tipo de exercício registado na tentativa (compatível com ExerciseType). */
export function exerciseTypeFor(type: ReviewGameType): 'multiple-choice' | 'translation' | 'listening' {
  if (type === 'listening') return 'listening';
  if (type === 'recognition') return 'multiple-choice';
  return 'translation';
}
