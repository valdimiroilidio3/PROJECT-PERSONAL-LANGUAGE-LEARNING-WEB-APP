import { describe, expect, it } from 'vitest';
import { createSnapshot, parseSnapshot } from '../lib/backup';
import type { Profile } from '../lib/types';

const profile: Profile = {
  onboarded: true,
  nativeLanguage: 'pt',
  targetLanguage: 'en',
  level: 'beginner',
  goal: 'everyday',
  dailyGoalMinutes: 10,
  createdAt: '2026-01-01T00:00:00.000Z',
};

function snapshotWith(patch: Record<string, unknown>) {
  const base = createSnapshot({ profile, completions: [], attempts: [], vocabulary: [], sessions: [] });
  return JSON.stringify({ ...base, ...patch });
}

const validCompletion = {
  lessonId: 'greetings',
  completedAt: '2026-02-01T10:00:00.000Z',
  xpAwarded: 18,
  correctCount: 6,
  totalExercises: 7,
  durationMs: 1000,
  mistakes: [],
};

const validAttempt = {
  lessonId: 'greetings',
  exerciseId: 'ex-1',
  exerciseType: 'multiple-choice',
  category: 'Cumprimentos',
  timestamp: '2026-02-01T10:01:00.000Z',
  correct: true,
  userAnswer: 'a',
  correctAnswer: 'a',
  durationMs: 5000,
  xpAwarded: 0,
  source: 'lesson',
};

const validWord = {
  id: 'en:hello',
  term: 'hello',
  translation: 'olá',
  example: 'Hello!',
  context: 'cumprimentos',
  nextReviewAt: '2026-02-02T10:00:00.000Z',
  familiarity: 0,
  correctCount: 0,
  incorrectCount: 0,
};

describe('backup date validation', () => {
  it('accepts a backup with valid dates', () => {
    const raw = snapshotWith({ completions: [validCompletion], attempts: [validAttempt], vocabulary: [validWord] });
    expect(() => parseSnapshot(raw)).not.toThrow();
  });

  it('rejects completions whose completedAt is not a real date', () => {
    const raw = snapshotWith({ completions: [{ ...validCompletion, completedAt: 'ontem à tarde' }] });
    expect(() => parseSnapshot(raw)).toThrow(/lições/);
  });

  it('rejects attempts whose timestamp is not a real date', () => {
    const raw = snapshotWith({ attempts: [{ ...validAttempt, timestamp: '32/13/20261' }] });
    expect(() => parseSnapshot(raw)).toThrow(/tentativas/);
  });

  it('rejects vocabulary whose nextReviewAt is not a real date', () => {
    const raw = snapshotWith({ vocabulary: [{ ...validWord, nextReviewAt: 'na próxima semana' }] });
    expect(() => parseSnapshot(raw)).toThrow(/vocabulário/);
  });
});
