import { describe, expect, it } from 'vitest';
import { buildEvents, minutesOnDate, xpOnDate, type ActivityEvent } from '../lib/analytics';
import type { Attempt } from '../lib/types';

const attempt = (overrides: Partial<Attempt> = {}): Attempt => ({
  lessonId: 'greetings',
  exerciseId: 'ex-1',
  exerciseType: 'multiple-choice',
  category: 'Vocabulário',
  timestamp: new Date().toISOString(),
  correct: true,
  userAnswer: 'a',
  correctAnswer: 'a',
  durationMs: 60_000,
  xpAwarded: 0,
  source: 'review',
  ...overrides,
});

describe('minutesOnDate — minutos por dia a partir dos eventos', () => {
  it('soma apenas os eventos do dia pedido, sem outros dias', () => {
    const today = new Date();
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    const events: ActivityEvent[] = [
      ...buildEvents([], [attempt({ durationMs: 3 * 60_000 })]),
      ...buildEvents([], [attempt({ durationMs: 2 * 60_000, timestamp: yesterday.toISOString() })]),
    ];
    expect(minutesOnDate(events, key)).toBe(3);
    expect(minutesOnDate(events, '1970-01-01')).toBe(0);
  });

  it('xpOnDate e minutesOnDate usam o mesmo recorte temporal', () => {
    const events: ActivityEvent[] = [{ date: new Date().toISOString(), xp: 7, durationMs: 90_000, source: 'review' }];
    const key = new Date();
    const localKey = `${key.getFullYear()}-${String(key.getMonth() + 1).padStart(2, '0')}-${String(key.getDate()).padStart(2, '0')}`;
    expect(xpOnDate(events, localKey)).toBe(7);
    expect(minutesOnDate(events, localKey)).toBe(2);
  });
});
