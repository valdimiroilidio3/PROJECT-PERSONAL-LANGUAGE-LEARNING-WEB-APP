import { describe, expect, it } from 'vitest';
import { calculateBestStreak, deriveAnalytics, type ActivityEvent } from '../lib/analytics';
import type { Attempt, LessonCompletion } from '../lib/types';

const now = new Date('2026-11-26T12:00:00Z');

const completion = (completedAt: string, xpAwarded = 25): LessonCompletion => ({
  lessonId: 'greetings',
  completedAt,
  correctCount: 6,
  totalExercises: 6,
  xpAwarded,
  durationMs: 60_000,
  mistakes: [],
});

const attempt = (overrides: Partial<Attempt> = {}): Attempt => ({
  lessonId: 'greetings',
  exerciseId: 'ex-1',
  exerciseType: 'multiple-choice',
  category: 'Vocabulário',
  timestamp: '2026-11-26T10:00:00.000Z',
  correct: false,
  userAnswer: 'x',
  correctAnswer: 'y',
  durationMs: 5_000,
  xpAwarded: 0,
  source: 'lesson',
  ...overrides,
});

describe('deriveAnalytics — correções de registos pessoais', () => {
  it('personalBestXp considera todo o histórico, não apenas os últimos 7 dias', () => {
    const analytics = deriveAnalytics(
      [completion('2026-10-01T10:00:00.000Z', 120), completion('2026-11-25T10:00:00.000Z', 40)],
      [],
      [],
      now,
    );
    expect(analytics.personalBestXp).toBe(120);
  });

  it('personalBestStreak é a melhor sequência de sempre, não a atual', () => {
    // Run of 4 days two weeks ago, then 1 day today → current 1, best 4.
    const days = ['2026-11-08', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-26'];
    const analytics = deriveAnalytics(
      days.map((day) => completion(`${day}T10:00:00.000Z`)),
      [],
      [],
      now,
    );
    expect(analytics.streak).toBe(1);
    expect(analytics.personalBestStreak).toBe(4);
  });

  it('erros repetidos guardam a fonte e o id da lição/cenário original', () => {
    const analytics = deriveAnalytics(
      [],
      [
        attempt({ source: 'practice', lessonId: 'coffee-shop', correctAnswer: 'again' }),
        attempt({ source: 'practice', lessonId: 'coffee-shop', correctAnswer: 'again' }),
        attempt({ correctAnswer: 'unique-answer' }),
      ],
      [],
      now,
    );
    const repeated = analytics.mistakes.find((item) => item.answer === 'again');
    expect(repeated?.count).toBe(2);
    expect(repeated?.source).toBe('practice');
    expect(repeated?.lessonId).toBe('coffee-shop');
  });
});

describe('calculateBestStreak', () => {
  const event = (date: string, xp = 10): ActivityEvent => ({ date: `${date}T10:00:00.000Z`, xp, durationMs: 60_000, source: 'lesson' });

  it('devolve 0 sem atividade', () => {
    expect(calculateBestStreak([])).toBe(0);
  });

  it('conta eventos no mesmo dia apenas uma vez', () => {
    expect(calculateBestStreak([event('2026-11-10'), event('2026-11-10'), event('2026-11-11')])).toBe(2);
  });

  it('uma falha numa sequência reinicia a contagem do melhor run', () => {
    const events = [
      event('2026-11-01'), event('2026-11-02'), event('2026-11-03'),
      event('2026-11-05'), event('2026-11-06'),
    ];
    expect(calculateBestStreak(events)).toBe(3);
  });

  it('dias com xp 0 e duração 0 não contam como ativos', () => {
    const inactive: ActivityEvent = { date: '2026-11-10T10:00:00.000Z', xp: 0, durationMs: 0, source: 'practice' };
    expect(calculateBestStreak([inactive])).toBe(0);
  });
});
