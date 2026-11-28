import type { LanguageId, Lesson, VocabularyItem, VocabularySeed } from './types';

/** Deterministic short hash for terms whose slug would otherwise vanish (non-Latin scripts). */
function termHash(term: string): string {
  let hash = 5381;
  for (let index = 0; index < term.length; index += 1) {
    hash = ((hash * 33) ^ term.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

export function vocabularyId(term: string, languageId: LanguageId = 'en'): string {
  const slug = term
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  // A term made only of non-Latin characters must never collapse into a shared id (e.g. "ja").
  const core = slug || `w-${termHash(term)}`;
  return `${languageId}-${core}`;
}

export function createVocabularyItem(
  seed: VocabularySeed,
  options: { source: 'lesson' | 'manual'; lessonId?: string; languageId?: LanguageId; now?: Date } = { source: 'manual' },
): VocabularyItem {
  const now = options.now ?? new Date();
  return {
    ...seed,
    id: vocabularyId(seed.term, options.languageId),
    familiarity: 0,
    lastReviewedAt: null,
    nextReviewAt: now.toISOString(),
    correctCount: 0,
    incorrectCount: 0,
    source: options.source,
    lessonId: options.lessonId,
    languageId: options.languageId,
    createdAt: now.toISOString(),
  };
}

export function vocabularyFromLesson(lesson: Lesson, now = new Date()): VocabularyItem[] {
  return lesson.vocabulary.map((seed) =>
    createVocabularyItem(seed, { source: 'lesson', lessonId: lesson.id, languageId: lesson.languageId, now }),
  );
}
