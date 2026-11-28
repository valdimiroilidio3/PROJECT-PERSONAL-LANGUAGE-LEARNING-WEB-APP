import { describe, expect, it } from 'vitest';
import { deriveAchievements, deriveAnalytics } from '../lib/analytics';
import type { LessonCompletion, VocabularyItem } from '../lib/types';

const completion = (overrides: Partial<LessonCompletion> = {}): LessonCompletion => ({
  lessonId: 'greetings',
  completedAt: '2026-01-01T10:00:00.000Z',
  correctCount: 6,
  totalExercises: 6,
  xpAwarded: 25,
  durationMs: 300_000,
  mistakes: [],
  ...overrides,
});

const vocabularyItem = (id: string, familiarity = 1): VocabularyItem => ({
  id,
  term: `word-${id}`,
  translation: `palavra-${id}`,
  example: `I use word-${id} in a sentence.`,
  context: 'Teste',
  languageId: 'en',
  familiarity,
  lastReviewedAt: null,
  nextReviewAt: '2026-01-02T00:00:00.000Z',
  correctCount: 1,
  incorrectCount: 0,
  source: 'lesson',
  createdAt: '2026-01-01T09:00:00.000Z',
});

describe('conquistas derivadas da atividade guardada', () => {
  it('sem atividade, nada é conquistado e o progresso reflete 0', () => {
    const achievements = deriveAchievements(deriveAnalytics([], [], []), 0, 0);
    expect(achievements.every((item) => !item.earned)).toBe(true);
    expect(achievements.map((item) => item.progress)).toEqual([
      '0/1 lição',
      '0/7 dias',
      '0/50 palavras',
      '0/20 revisões',
      '0/3 conversas',
      '0/100 XP',
    ]);
  });

  it('concluir a primeira lição desbloqueia "Primeiros passos"', () => {
    const achievements = deriveAchievements(deriveAnalytics([completion()], [], []), 0, 0);
    expect(achievements.find((item) => item.id === 'first-steps')?.earned).toBe(true);
    expect(achievements.find((item) => item.id === 'century')?.earned).toBe(false);
  });

  it('100 XP acumulados desbloqueiam "Centenário"', () => {
    const achievements = deriveAchievements(deriveAnalytics([completion({ xpAwarded: 100 })], [], []), 0, 0);
    expect(achievements.find((item) => item.id === 'century')?.earned).toBe(true);
  });

  it('20 revisões desbloqueiam "Ouvido atento"; 19 não chega', () => {
    const analytics = deriveAnalytics([], [], []);
    expect(deriveAchievements(analytics, 19, 0).find((item) => item.id === 'sharp-ear')?.earned).toBe(false);
    expect(deriveAchievements(analytics, 20, 0).find((item) => item.id === 'sharp-ear')?.earned).toBe(true);
  });

  it('3 conversas com o tutor desbloqueiam "Voz ativa"', () => {
    const analytics = deriveAnalytics([], [], []);
    expect(deriveAchievements(analytics, 0, 3).find((item) => item.id === 'conversation-starter')?.earned).toBe(true);
  });

  it('50 palavras com familiaridade contam para "Colecionador"', () => {
    const words = Array.from({ length: 50 }, (_, index) => vocabularyItem(String(index)));
    const analytics = deriveAnalytics([], [], words);
    expect(deriveAchievements(analytics, 0, 0).find((item) => item.id === 'word-collector')?.earned).toBe(true);
    const few = deriveAnalytics([], [], words.slice(0, 49));
    expect(deriveAchievements(few, 0, 0).find((item) => item.id === 'word-collector')?.earned).toBe(false);
  });

  it('palavras nunca revistas (familiaridade 0 e 0 acertos) não contam', () => {
    const words = Array.from({ length: 50 }, (_, index) => ({ ...vocabularyItem(String(index), 0), correctCount: 0 }));
    const analytics = deriveAnalytics([], [], words);
    expect(analytics.vocabularyLearned).toBe(0);
    expect(deriveAchievements(analytics, 0, 0).find((item) => item.id === 'word-collector')?.earned).toBe(false);
  });
});
