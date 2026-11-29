import { describe, expect, it } from 'vitest';
import { reconcileSnapshots, snapshotDataSignatureOf } from '../lib/reconcile';
import { deriveAnalytics } from '../lib/analytics';
import type { AppSnapshot, LessonCompletion, Tombstone, VocabularyItem } from '../lib/types';

const snapOf = (overrides: Partial<AppSnapshot>): AppSnapshot => ({
  version: 1,
  exportedAt: '2026-11-10T10:00:00.000Z',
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

const word = (id: string, overrides: Partial<VocabularyItem> = {}): VocabularyItem => ({
  id,
  languageId: 'en',
  term: 'hello',
  translation: 'olá',
  example: 'Hello there!',
  context: 'cumprimentos',
  familiarity: 2,
  lastReviewedAt: '2026-11-01T10:00:00.000Z',
  nextReviewAt: '2026-11-05T10:00:00.000Z',
  correctCount: 2,
  incorrectCount: 0,
  source: 'lesson',
  lessonId: 'greetings',
  createdAt: '2026-11-01T10:00:00.000Z',
  ...overrides,
});

const completion = (overrides: Partial<LessonCompletion> = {}): LessonCompletion => ({
  languageId: 'en',
  lessonId: 'greetings',
  completedAt: '2026-11-01T10:00:00.000Z',
  correctCount: 7,
  totalExercises: 7,
  xpAwarded: 25,
  durationMs: 60_000,
  mistakes: [],
  ...overrides,
});

const tomb = (id: string): Tombstone => ({
  entity: 'vocabulary',
  id,
  languageId: 'en',
  deletedAt: '2026-11-03T10:00:00.000Z',
});

describe('reconciliação com tombstones (eliminações distribuídas)', () => {
  it('eliminação LOCAL: registo vivo só na nuvem desaparece da fusão', () => {
    const local = snapOf({ vocabulary: [], deletions: [tomb('en:hello')] });
    const remote = snapOf({ vocabulary: [word('en:hello')] });
    const { snapshot, report } = reconcileSnapshots(local, remote);
    expect(snapshot.vocabulary).toHaveLength(0);
    expect(report.deletionsApplied).toBe(1);
    expect(snapshot.deletions?.map((item) => item.id)).toEqual(['en:hello']);
  });

  it('eliminação REMOTA (nuvem): registo vivo no dispositivo desaparece da fusão', () => {
    const local = snapOf({ vocabulary: [word('en:hello')] });
    const remote = snapOf({ vocabulary: [], deletions: [tomb('en:hello')] });
    const { snapshot, report } = reconcileSnapshots(local, remote);
    expect(snapshot.vocabulary).toHaveLength(0);
    expect(report.deletionsApplied).toBe(1);
  });

  it('os outros registos são preservados quando um é suprimido', () => {
    const local = snapOf({ vocabulary: [word('en:keep'), word('en:drop')], deletions: [tomb('en:drop')] });
    const remote = snapOf({ vocabulary: [word('en:keep')] });
    const { snapshot } = reconcileSnapshots(local, remote);
    expect(snapshot.vocabulary.map((item) => item.id)).toEqual(['en:keep']);
  });

  it('BACKUP ANTIGO sem tombstones: os seus registos vivos continuam; eliminações do outro lado mandam', () => {
    // Lado local: backup antigo (sem o campo deletions)
    const local = snapOf({ vocabulary: [word('en:hello'), word('en:kept')] });
    delete local.deletions;
    // Lado remoto: também sem deletions, mas sem a palavra eliminada noutro dispositivo
    const remote = snapOf({ vocabulary: [word('en:kept')] });
    delete remote.deletions;
    const { snapshot, report } = reconcileSnapshots(local, remote);
    // Sem tombstone em lado nenhum, nada é suprimido — o registo "vivo" no local vence a ausência.
    expect(snapshot.vocabulary.map((item) => item.id).sort()).toEqual(['en:hello', 'en:kept']);
    expect(report.deletionsApplied).toBe(0);
  });

  it('BACKUP ANTIGO sem tombstones + tombstone do outro lado: a eliminação propaga-se', () => {
    const local = snapOf({ vocabulary: [word('en:hello')] });
    delete local.deletions;
    const remote = snapOf({ vocabulary: [], deletions: [tomb('en:hello')] });
    const { snapshot } = reconcileSnapshots(local, remote);
    expect(snapshot.vocabulary).toHaveLength(0);
  });

  it('repetição: reconciliar o resultado com o mesmo remoto é estável (idempotente)', () => {
    const local = snapOf({ vocabulary: [word('en:hello')], deletions: [] });
    const remote = snapOf({ vocabulary: [word('en:hello')], deletions: [tomb('en:hello')] });
    const first = reconcileSnapshots(local, remote);
    const second = reconcileSnapshots(first.snapshot, remote);
    expect(second.snapshot.vocabulary).toEqual([]);
    expect(second.snapshot.deletions).toEqual(first.snapshot.deletions);
    expect(snapshotDataSignatureOf(second.snapshot)).toBe(snapshotDataSignatureOf(first.snapshot));
  });

  it('determinismo: mesma entrada, mesma saída (ordens irrelevantes)', () => {
    const a = snapOf({ vocabulary: [word('en:a'), word('en:b')], completions: [completion()] });
    const b = snapOf({ vocabulary: [word('en:b')], completions: [completion()] });
    const run1 = reconcileSnapshots(a, b).snapshot;
    const run2 = reconcileSnapshots(a, b).snapshot;
    expect(snapshotDataSignatureOf(run1)).toBe(snapshotDataSignatureOf(run2));
    // ordem de chegada local/remota trocada converge no mesmo conteúdo de dados
    const swapped = reconcileSnapshots(b, a).snapshot;
    expect(swapped.vocabulary).toEqual(run1.vocabulary);
    expect(swapped.completions).toEqual(run1.completions);
    expect(swapped.deletions).toEqual(run1.deletions);
  });

  it('XP nunca duplica em sincronizações repetidas', () => {
    const local = snapOf({ completions: [completion()] });
    const remote = snapOf({ completions: [completion()] });
    const first = reconcileSnapshots(local, remote).snapshot;
    const second = reconcileSnapshots(first, remote).snapshot;
    const third = reconcileSnapshots(second, local).snapshot;
    const xp = (items: LessonCompletion[]) => items.reduce((sum, item) => sum + item.xpAwarded, 0);
    expect(xp(first.completions)).toBe(25);
    expect(xp(second.completions)).toBe(25);
    expect(xp(third.completions)).toBe(25);
    expect(deriveAnalytics(first.completions, [], []).totalXp).toBe(25);
    expect(deriveAnalytics(third.completions, [], []).totalXp).toBe(25);
  });

  it('conclusões com o mesmo lessonId e idiomas diferentes atravessam a fusão intactas', () => {
    const local = snapOf({ completions: [completion({ languageId: 'en', lessonId: 'shared' })] });
    const remote = snapOf({ completions: [completion({ languageId: 'es', lessonId: 'shared' })] });
    const { snapshot, report } = reconcileSnapshots(local, remote);
    expect(snapshot.completions).toHaveLength(2);
    expect(report.conflicts).toEqual([]);
  });

  it('tentativas válidas são preservadas quando as conclusões conflitam', () => {
    const divergent = completion({ xpAwarded: 99, completedAt: '2026-11-02T10:00:00.000Z' });
    const local = snapOf({ completions: [completion()], attempts: [{
      id: 1, languageId: 'en', lessonId: 'greetings', exerciseId: 'e1', exerciseType: 'translation',
      category: 'vocabulário', timestamp: '2026-11-01T10:01:00.000Z', correct: true,
      userAnswer: 'hello', correctAnswer: 'hello', durationMs: 1_500, xpAwarded: 0, source: 'lesson',
    }] });
    const remote = snapOf({ completions: [divergent] });
    const { snapshot, report } = reconcileSnapshots(local, remote);
    expect(snapshot.attempts).toHaveLength(1);
    expect(snapshot.completions).toHaveLength(1);
    expect(snapshot.completions[0].xpAwarded).toBe(99);
    expect(report.conflicts.some((item) => item.kind === 'completion-payload')).toBe(true);
  });
});
