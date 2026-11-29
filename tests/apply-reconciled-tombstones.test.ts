import { describe, expect, it } from 'vitest';
import { applyReconciled, getAll, readKv, replaceAll, writeKv } from '../lib/db';
import { TOMBSTONE_KEY } from '../lib/tombstones';
import type { AppSnapshot, LessonCompletion, Tombstone, VocabularyItem } from '../lib/types';

const word = (id: string): VocabularyItem => ({
  id,
  languageId: 'en',
  term: 'hello',
  translation: 'olá',
  example: 'Hello!',
  context: 'cumprimentos',
  familiarity: 1,
  lastReviewedAt: null,
  nextReviewAt: '2026-11-05T10:00:00.000Z',
  correctCount: 1,
  incorrectCount: 0,
  source: 'lesson',
  lessonId: 'greetings',
  createdAt: '2026-11-01T10:00:00.000Z',
});

const completion = (languageId: string, lessonId: string, xpAwarded = 25): LessonCompletion => ({
  languageId: languageId as LessonCompletion['languageId'],
  lessonId,
  completedAt: '2026-11-01T10:00:00.000Z',
  correctCount: 7,
  totalExercises: 7,
  xpAwarded,
  durationMs: 60_000,
  mistakes: [],
});

const snapOf = (overrides: Partial<AppSnapshot>): AppSnapshot => ({
  version: 1,
  exportedAt: new Date().toISOString(),
  profile: {
    onboarded: true,
    nativeLanguage: 'pt',
    targetLanguage: 'en',
    level: 'beginner',
    goal: 'everyday',
    dailyGoalMinutes: 10,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  completions: [],
  attempts: [],
  vocabulary: [],
  sessions: [],
  ...overrides,
});

describe('applyReconciled com tombstones (IndexedDB)', () => {
  it('eliminação explícita local suprime o registo vivo que chega da nuvem, na mesma transação', async () => {
    await replaceAll({ profile: snapOf({}).profile, completions: [], attempts: [], vocabulary: [word('en:hello')], sessions: [] });
    const tomb: Tombstone = { entity: 'vocabulary', id: 'en:hello', languageId: 'en', deletedAt: '2026-11-03T10:00:00.000Z' };
    await writeKv(TOMBSTONE_KEY, [tomb]);

    // Snapshot fundido SEM tombstones (chamador distraído) — o kv local tem de mandar.
    const merged = snapOf({ vocabulary: [word('en:hello'), word('en:kept')] });
    const persisted = await applyReconciled(merged);

    const words = await getAll<VocabularyItem>('vocabulary');
    expect(words.map((item) => item.id)).toEqual(['en:kept']);
    expect(persisted.deletions?.map((item) => item.id)).toContain('en:hello');
    const kvTombs = await readKv<Tombstone[]>(TOMBSTONE_KEY);
    expect(kvTombs?.map((item) => item.id)).toEqual(['en:hello']);
  });

  it('duas conclusões com o mesmo lessonId em idiomas diferentes persistem no armazenamento', async () => {
    await replaceAll({ profile: snapOf({}).profile, completions: [], attempts: [], vocabulary: [], sessions: [] });
    const merged = snapOf({ completions: [completion('en', 'shared'), completion('es', 'shared', 30)] });
    await applyReconciled(merged);
    const all = await getAll<LessonCompletion>('completions');
    expect(all).toHaveLength(2);
    expect(all.map((item) => item.languageId).sort()).toEqual(['en', 'es']);
    expect(all.reduce((sum, item) => sum + item.xpAwarded, 0)).toBe(55);
  });

  it('falha de reconciliação não apaga o estado local (transação invertida)', async () => {
    await replaceAll({ profile: snapOf({}).profile, completions: [completion('en', 'keep')], attempts: [], vocabulary: [word('en:keep')], sessions: [] });
    // Snapshot fundido inválido: sessão sem o campo id que o validateSnapshot exige algures no fluxo
    const broken = {
      ...snapOf({ vocabulary: [word('en:broken')] }),
      vocabulary: [{ term: 'sem id' }],
    } as unknown as AppSnapshot;
    await expect(applyReconciled(broken)).rejects.toThrow();
    const words = await getAll<VocabularyItem>('vocabulary');
    expect(words.map((item) => item.id)).toEqual(['en:keep']);
    const completions = await getAll<LessonCompletion>('completions');
    expect(completions).toHaveLength(1);
  });
});
