import type { MasteryStatus, ReviewEvent, ReviewQuality, VocabularyItem } from './types';

export type { ReviewQuality } from './types';

/** Days between reviews. Repeats are spaced further apart as familiarity grows. */
export const SRS_INTERVALS = [1, 2, 4, 7, 15, 30, 60, 120] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

function addDays(date: Date, days: number): string {
  return new Date(date.getTime() + days * DAY_MS).toISOString();
}

export function intervalForFamiliarity(familiarity: number): number {
  const index = Math.min(Math.max(0, familiarity), SRS_INTERVALS.length - 1);
  return SRS_INTERVALS[index];
}

export function reviewVocabulary(
  item: VocabularyItem,
  quality: ReviewQuality,
  now: Date = new Date(),
): VocabularyItem {
  const wasCorrect = quality === 'good' || quality === 'easy';
  const nextFamiliarity =
    quality === 'again'
      ? Math.max(0, item.familiarity - 1)
      : quality === 'hard'
        ? Math.max(0, item.familiarity)
        : Math.min(SRS_INTERVALS.length - 1, item.familiarity + (quality === 'easy' ? 2 : 1));

  let interval: number;
  if (quality === 'again') interval = 1;
  else if (quality === 'hard') interval = Math.max(1, Math.floor(intervalForFamiliarity(nextFamiliarity) / 2));
  else if (quality === 'easy') interval = intervalForFamiliarity(Math.min(nextFamiliarity + 1, SRS_INTERVALS.length - 1));
  else interval = intervalForFamiliarity(nextFamiliarity);

  const event: ReviewEvent = {
    timestamp: now.toISOString(),
    quality,
    familiarityAfter: nextFamiliarity,
    intervalDays: interval,
  };

  return {
    ...item,
    familiarity: nextFamiliarity,
    lastReviewedAt: now.toISOString(),
    nextReviewAt: addDays(now, interval),
    correctCount: item.correctCount + (wasCorrect ? 1 : 0),
    incorrectCount: item.incorrectCount + (wasCorrect ? 0 : 1),
    history: [...(item.history ?? []), event].slice(-20),
  };
}

export function isOverdue(item: VocabularyItem, now: Date = new Date()): boolean {
  return new Date(item.nextReviewAt).getTime() <= now.getTime();
}

export function reviewPriority(item: VocabularyItem, now: Date = new Date()): number {
  const daysOverdue = Math.max(
    0,
    (now.getTime() - new Date(item.nextReviewAt).getTime()) / DAY_MS,
  );
  return daysOverdue * 2 + item.incorrectCount * 3 + (item.familiarity === 0 ? 4 : 0);
}

/** Transparent categories used in the UI; thresholds are explicit and testable. */
export function masteryStatus(item: VocabularyItem): MasteryStatus {
  if (item.familiarity >= 5 || (item.correctCount >= 3 && item.incorrectCount === 0)) return 'mastered';
  if (item.familiarity === 0 && item.correctCount === 0) return 'new';
  return 'learning';
}

// ---------------------------------------------------------------------------
// Motor de domínio do vocabulário + seleção de sessão (Smart Learning v1)
// ---------------------------------------------------------------------------

export type WordStatus = 'new' | 'learning' | 'consolidating' | 'mastered' | 'review';

export const wordStatusLabels: Record<WordStatus, string> = {
  new: 'Nova',
  learning: 'Em aprendizagem',
  consolidating: 'A consolidar',
  mastered: 'Dominada',
  review: 'A rever',
};

/** Tones usados nos <Tag> da app. */
export const wordStatusTones: Record<WordStatus, 'neutral' | 'sun' | 'green' | 'red'> = {
  new: 'sun',
  learning: 'neutral',
  consolidating: 'red',
  mastered: 'green',
  review: 'red',
};

const RECENT_WINDOW = 3;

function recentHardEvidence(item: VocabularyItem): boolean {
  const recent = (item.history ?? []).slice(-RECENT_WINDOW);
  return recent.some((event) => event.quality === 'again' || event.quality === 'hard');
}

/**
 * Classificação pedagógica por palavra, baseada APENAS em evidências guardadas:
 * contagens de acertos/erros, familiaridade, histórico de revisões e datas.
 * Sem dados suficientes devolve um estado conservador ('new'/'learning') —
 * nunca presume domínio. Não altera dados históricos.
 */
export function wordStatus(item: VocabularyItem, now: Date = new Date()): WordStatus {
  const practiced = item.correctCount + item.incorrectCount > 0;
  if (!practiced) return 'new';
  if (isOverdue(item, now)) return 'review';
  const inconsistent = item.incorrectCount > 0 && item.correctCount <= item.incorrectCount;
  if (recentHardEvidence(item) || inconsistent) return 'consolidating';
  if (item.familiarity >= 5 || (item.correctCount >= 3 && item.incorrectCount === 0)) return 'mastered';
  return 'learning';
}

export interface ReviewSessionOptions {
  /** Tamanho máximo da sessão (5/10/15 na UI). */
  limit?: number;
  now?: Date;
}

/**
 * Fila determinística para uma sessão de revisão.
 * - Ordena por reviewPriority (atraso ×2 + erros ×3 + familiaridade 0 ×4),
 *   desempate por id para estabilidade total.
 * - Nunca devolve duplicadas (dedupe por id).
 * - Nunca devolve lista vazia quando existem palavras — se todas estiverem
 *   dominadas, revê as menos familiares em vez de esconder a sessão.
 * - Dominadas sem erros e sem atraso ficam de fora enquanto houver elegíveis.
 */
export function buildReviewSession(items: VocabularyItem[], options: ReviewSessionOptions = {}): VocabularyItem[] {
  const { limit = 10, now = new Date() } = options;
  if (items.length === 0) return [];
  const seen = new Set<string>();
  const unique = items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  const eligible = unique.filter((item) => {
    const status = wordStatus(item, now);
    if (status === 'review') return true; // atrasadas entram sempre
    if (item.incorrectCount > 0) return true; // evidência de dificuldade
    if (status === 'new') return true; // novas entram na rotação
    return item.familiarity < 5;
  });
  const pool = eligible.length > 0 ? eligible : unique;
  return pool
    .slice()
    .sort((a, b) => reviewPriority(b, now) - reviewPriority(a, now) || a.id.localeCompare(b.id))
    .slice(0, Math.max(1, limit));
}

/** Quantas palavras estão elegíveis para uma sessão, independentemente do tamanho pedido. */
export function eligibleReviewCount(items: VocabularyItem[], now: Date = new Date()): number {
  return buildReviewSession(items, { limit: Number.MAX_SAFE_INTEGER, now }).length;
}
