import { describe, expect, it } from 'vitest';
import { commitCompletion, getAll, getRecord, putRecord, readKv, replaceAll, writeKv } from '../lib/db';
import type { LessonCompletion, VocabularyItem } from '../lib/types';

const completion: LessonCompletion = {
  languageId: 'en',
  lessonId: 'atomic-test-lesson',
  completedAt: '2026-11-28T10:00:00.000Z',
  correctCount: 6,
  totalExercises: 7,
  xpAwarded: 18,
  durationMs: 90_000,
  mistakes: [],
};

const word = (id: string, translation = 'olá'): VocabularyItem => ({
  id,
  languageId: 'en',
  term: 'hello',
  translation,
  example: 'Hello there.',
  context: 'cumprimentos',
  familiarity: 0,
  lastReviewedAt: null,
  nextReviewAt: '2026-11-29T10:00:00.000Z',
  correctCount: 0,
  incorrectCount: 0,
  source: 'lesson',
  lessonId: 'atomic-test-lesson',
  createdAt: '2026-11-28T10:00:00.000Z',
});

describe('commitCompletion', () => {
  it('records the completion and introduces its vocabulary in one commit', async () => {
    const outcome = await commitCompletion({ ...completion, lessonId: 'atomic-fresh' }, [word('en:atomic-fresh-1')]);
    expect(outcome).toBe('added');
    expect((await getRecord<LessonCompletion>('completions', 'atomic-fresh'))?.lessonId).toBe('atomic-fresh');
    expect(await getRecord('vocabulary', 'en:atomic-fresh-1')).toBeTruthy();
  });

  it('refuses a duplicate completion and never overwrites the original XP', async () => {
    const lessonId = 'atomic-duplicate';
    expect(await commitCompletion({ ...completion, lessonId, xpAwarded: 18 }, [word('en:dup-1', 'olá')])).toBe('added');
    const outcome = await commitCompletion({ ...completion, lessonId, xpAwarded: 999 }, [word('en:dup-1', 'HOLA EDITADO'), word('en:dup-2', 'mundo')]);
    expect(outcome).toBe('exists');
    const stored = await getRecord<LessonCompletion>('completions', lessonId);
    expect(stored?.xpAwarded).toBe(18);
    // Existing word untouched; the second batch is rolled back with the completion.
    expect((await getRecord<VocabularyItem>('vocabulary', 'en:dup-1'))?.translation).toBe('olá');
    expect(await getRecord('vocabulary', 'en:dup-2')).toBeUndefined();
  });

  it('keeps vocabulary the learner already has instead of resetting progress', async () => {
    const lessonId = 'atomic-keep-words';
    await putRecord('vocabulary', { ...word('en:keep-me'), translation: 'olá (manual)', familiarity: 3, correctCount: 7 });
    const outcome = await commitCompletion({ ...completion, lessonId }, [{ ...word('en:keep-me'), translation: 'olá (lição)' }]);
    expect(outcome).toBe('added');
    const stored = await getRecord<VocabularyItem>('vocabulary', 'en:keep-me');
    expect(stored?.familiarity).toBe(3);
    expect(stored?.correctCount).toBe(7);
    expect(stored?.translation).toBe('olá (manual)');
  });

  it('rolls back the completion if the vocabulary cannot be written', async () => {
    const lessonId = 'atomic-rollback';
    await expect(commitCompletion({ ...completion, lessonId }, [{ term: 'sem id' } as unknown as VocabularyItem])).rejects.toThrow();
    expect(await getRecord('completions', lessonId)).toBeUndefined();
  });
});

describe('replaceAll', () => {
  it('preserves existing data when the restore aborts mid-transaction', async () => {
    await putRecord('completions', { ...completion, lessonId: 'atomic-preserved' });
    const vocabularyBefore = (await getAll('vocabulary')).length;
    await expect(replaceAll({
      profile: { onboarded: true },
      completions: [{ ...completion, lessonId: 'atomic-import' }],
      attempts: [],
      vocabulary: [{ term: 'sem id' }], // missing keyPath id → the transaction must abort
      sessions: [],
    })).rejects.toThrow();
    expect(await getRecord('completions', 'atomic-preserved')).toBeTruthy();
    expect(await getRecord('completions', 'atomic-import')).toBeUndefined();
    expect(await getAll('vocabulary')).toHaveLength(vocabularyBefore);
  });
});

describe('replaceAll with preserveKvKeys', () => {
  it('keeps the listed kv entries while replacing learning data', async () => {
    await writeKv('sync-flag-test', true);
    await replaceAll({
      profile: { onboarded: true },
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
    }, { preserveKvKeys: ['sync-flag-test'] });
    expect(await readKv<boolean>('sync-flag-test')).toBe(true);
  });

  it('drops unlisted kv entries so an import starts clean', async () => {
    await writeKv('sync-flag-test-2', true);
    await replaceAll({
      profile: { onboarded: true },
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
    }, { preserveKvKeys: ['sync-flag-test'] });
    expect(await readKv<boolean>('sync-flag-test-2')).toBeUndefined();
  });
});
