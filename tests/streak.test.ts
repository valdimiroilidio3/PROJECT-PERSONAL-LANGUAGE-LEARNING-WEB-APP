import { describe, expect, it } from 'vitest';
import { calculateGoalStreak, goalOnDate, scheduleGoalChange, studyTimeByDay } from '../lib/streak';
import { dateKey } from '../lib/analytics';
import { validateSnapshot } from '../lib/backup';
import { reconcileSnapshots } from '../lib/reconcile';
import type { AppSnapshot, Attempt, LessonCompletion, Profile } from '../lib/types';

const profile: Profile = { onboarded: true, nativeLanguage: 'pt', targetLanguage: 'en', level: 'beginner', goal: 'travel', dailyGoalMinutes: 5, createdAt: '2025-01-01T00:00:00Z' };
const time = (day: number, hour = 12) => new Date(2026, 2, day, hour);
const attempt = (date: Date, minutes = 5, overrides: Partial<Attempt> = {}): Attempt => ({
  lessonId: 'a', exerciseId: 'a1', exerciseType: 'translation', category: 'x', timestamp: date.toISOString(), correct: true, userAnswer: '', correctAnswer: '', durationMs: minutes * 60_000, xpAwarded: 0, source: 'lesson', ...overrides,
});
const completion = (date: Date, minutes = 8): LessonCompletion => ({ lessonId: 'a', completedAt: date.toISOString(), correctCount: 1, totalExercises: 1, xpAwarded: 25, durationMs: minutes * 60_000, mistakes: [] });
const snapshot = (p: Profile): AppSnapshot => ({ version: 1, exportedAt: '2026-03-01T00:00:00Z', profile: p, completions: [], attempts: [], vocabulary: [], sessions: [] });

describe('meta e sequência diária', () => {
  it('só conta um dia depois de atingir a meta exata; hoje incompleto não quebra a sequência', () => {
    const records = [attempt(time(2), 5), attempt(time(3), 4)];
    expect(calculateGoalStreak(profile, [], records, time(3)).streak).toBe(1);
    expect(calculateGoalStreak(profile, [], records, time(3)).completedToday).toBe(false);
    expect(calculateGoalStreak(profile, [], [...records, attempt(time(3), 1)], time(3)).streak).toBe(2);
  });
  it('consome um congelador por semana de segunda a domingo, sem acrescentar dias à sequência', () => {
    const records = [attempt(time(2)), attempt(time(4))]; // segunda e quarta
    const wednesday = calculateGoalStreak(profile, [], records, time(4));
    expect(wednesday.streak).toBe(2);
    expect(wednesday.lastFrozen).toBe(dateKey(time(3)));
    expect(wednesday.freezeAvailable).toBe(false);
    expect(calculateGoalStreak(profile, [], records, time(6)).streak).toBe(0);
  });
  it('repõe o congelador na semana seguinte e não protege antes da primeira meta cumprida', () => {
    const records = [attempt(time(8)), attempt(time(10))]; // domingo, terça
    const result = calculateGoalStreak(profile, [], records, time(10));
    expect(result.streak).toBe(2);
    expect(result.lastFrozen).toBe(dateKey(time(9)));
    expect(calculateGoalStreak(profile, [], [attempt(time(10), 1)], time(10)).freezeAvailable).toBe(true);
  });
  it('respeita a data local à meia-noite e atravessa a mudança de hora com dias de calendário', () => {
    const before = new Date(2026, 2, 28, 23, 59);
    const after = new Date(2026, 2, 29, 0, 1);
    const afterDst = new Date(2026, 2, 30, 0, 1);
    const records = [attempt(before), attempt(after), attempt(afterDst)];
    expect(calculateGoalStreak(profile, [], records, afterDst).streak).toBe(3);
    expect(studyTimeByDay([], records)[dateKey(after)]).toBe(300_000);
  });
  it('inclui repetições e atividade parcial sem contar duas vezes a conclusão', () => {
    const records = [attempt(time(2), 2), attempt(time(3), 3)];
    const totals = studyTimeByDay([completion(time(2))], records);
    expect(totals[dateKey(time(2))]).toBe(480_000);
    expect(totals[dateKey(time(3))]).toBe(180_000);
    expect(studyTimeByDay([completion(time(2))], [])[dateKey(time(2))]).toBe(480_000);
  });
  it('agenda alterações para amanhã e preserva metas anteriores', () => {
    const history = scheduleGoalChange(profile, 10, time(2));
    const updated = { ...profile, dailyGoalMinutes: 10 as const, dailyGoalHistory: history };
    expect(goalOnDate(updated, dateKey(time(2)))).toBe(5);
    expect(goalOnDate(updated, dateKey(time(3)))).toBe(10);
    expect(calculateGoalStreak(updated, [], [attempt(time(2), 5), attempt(time(3), 5)], time(3)).streak).toBe(1);
    expect(scheduleGoalChange(updated, 15, time(2))).toHaveLength(2);
  });
  it('preserva histórico em backups e une datas de metas na sincronização', () => {
    const local = { ...profile, dailyGoalHistory: [{ from: '2026-03-01', minutes: 5 as const }] };
    const remote = { ...profile, dailyGoalHistory: [{ from: '2026-03-03', minutes: 10 as const }] };
    expect(validateSnapshot(snapshot(local)).profile.dailyGoalHistory).toEqual(local.dailyGoalHistory);
    const merged = reconcileSnapshots(snapshot(local), snapshot(remote));
    expect(merged.snapshot.profile.dailyGoalHistory).toHaveLength(2);
  });
});
