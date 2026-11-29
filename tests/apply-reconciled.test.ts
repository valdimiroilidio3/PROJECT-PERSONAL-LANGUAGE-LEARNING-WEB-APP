import { describe, expect, it } from 'vitest';
import { applyReconciled, getAll, getRecord, putRecord, readKv, writeKv } from '../lib/db';
import type { AppSnapshot, Attempt, LessonCompletion } from '../lib/types';

/**
 * A reconciliação no armazenamento local tem de ser ATÓMICA e NÃO descartar
 * escritas que chegaram ao IndexedDB durante o ciclo de sincronização.
 * Corre com fake-indexeddb (tests/setup.ts) — mesmo motor do browser.
 */

const completion = (lessonId: string, xpAwarded = 25): LessonCompletion => ({
  languageId: 'en',
  lessonId,
  completedAt: '2026-11-01T10:00:00.000Z',
  correctCount: 7,
  totalExercises: 7,
  xpAwarded,
  durationMs: 60_000,
  mistakes: [],
});

const attempt = (id: number, lessonId: string): Attempt => ({
  id,
  languageId: 'en',
  lessonId,
  exerciseId: 'e1',
  exerciseType: 'translation',
  category: 'vocabulário',
  timestamp: '2026-11-01T10:01:00.000Z',
  correct: true,
  userAnswer: 'hello',
  correctAnswer: 'hello',
  durationMs: 1_000,
  xpAwarded: 0,
  source: 'lesson',
});

const snapOf = (overrides: Partial<AppSnapshot>): AppSnapshot => ({
  version: 1,
  exportedAt: new Date().toISOString(),
  profile: {
    onboarded: true,
    nativeLanguage: 'pt',
    targetLanguage: 'en',
    level: 'beginner',
    goal: 'travel',
    dailyGoalMinutes: 10,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  completions: [],
  attempts: [],
  vocabulary: [],
  sessions: [],
  ...overrides,
});

describe('applyReconciled (IndexedDB transacional)', () => {
  it('aplica a fusão sem perder registos já persistidos entretanto', async () => {
    const tag = 'reconc-keep-1';
    // Escrita "concorrente": algo foi gravado no IDB DEPOIS do snapshot base ter sido lido.
    await putRecord('completions', completion(`${tag}-local`));
    await putRecord('attempts', attempt(910001, tag));

    const base = snapOf({ completions: [completion(`${tag}-merged`)] });
    const finalSnap = await applyReconciled(base);

    const lessons = (await getAll<LessonCompletion>('completions')).map((item) => item.lessonId);
    expect(lessons).toContain(`${tag}-local`);   // escrita concorrente preservada
    expect(lessons).toContain(`${tag}-merged`);  // fusão aplicada
    expect(finalSnap.completions.some((item) => item.lessonId === `${tag}-local`)).toBe(true);
    const attemptIds = (await getAll<Attempt>('attempts')).map((item) => item.id);
    expect(attemptIds).toContain(910001);
  });

  it('preserva a chave de perfil e as chaves kv de sincronização', async () => {
    await writeKv('sync-enabled', true);
    await writeKv('sync-last-at', '2026-11-20T00:00:00.000Z');
    await writeKv('lesson-session:greetings', { index: 3 });
    const finalSnap = await applyReconciled(snapOf({ completions: [completion('reconc-kv-keep')] }));
    expect(await readKv('sync-enabled')).toBe(true);
    expect(await readKv('sync-last-at')).toBe('2026-11-20T00:00:00.000Z');
    expect(await readKv('lesson-session:greetings')).toEqual({ index: 3 });
    expect(finalSnap.profile.onboarded).toBe(true);
  });

  it('fusão inválida aborta a transação — o estado anterior mantém-se intacto', async () => {
    const tag = 'reconc-abort';
    await putRecord('completions', completion(`${tag}-original`));
    const broken = snapOf({ attempts: [{ ...attempt(920001, tag), durationMs: -5 }] });
    await expect(applyReconciled(broken)).rejects.toThrow();
    expect((await getRecord<LessonCompletion>('completions', `${tag}-original`))?.lessonId).toBe(`${tag}-original`);
  });

  it('repetir a aplicação é seguro (idempotente)', async () => {
    const tag = 'reconc-idem';
    const base = snapOf({ completions: [completion(`${tag}-lesson`)], attempts: [attempt(930001, tag)] });
    await applyReconciled(base);
    const second = await applyReconciled(base);
    const lessons = (await getAll<LessonCompletion>('completions')).filter((item) => item.lessonId === `${tag}-lesson`);
    const attemptRows = (await getAll<Attempt>('attempts')).filter((item) => item.id === 930001);
    expect(lessons).toHaveLength(1);
    expect(attemptRows).toHaveLength(1);
    expect(second.completions.filter((item) => item.lessonId === `${tag}-lesson`)).toHaveLength(1);
  });
});
