import { dateKey } from './analytics';
import type { Attempt, LessonCompletion, Profile } from './types';

export type GoalChange = { from: string; minutes: Profile['dailyGoalMinutes'] };

/** Alterações entram em vigor no dia seguinte para não reescrever o dia em curso. */
export function scheduleGoalChange(profile: Profile, minutes: Profile['dailyGoalMinutes'], now: Date): GoalChange[] {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const from = dateKey(tomorrow);
  const history = profile.dailyGoalHistory?.length ? profile.dailyGoalHistory : [{ from: '0001-01-01', minutes: profile.dailyGoalMinutes }];
  return [...history.filter((entry) => entry.from !== from), { from, minutes }].sort((a, b) => a.from.localeCompare(b.from));
}

export function goalOnDate(profile: Pick<Profile, 'dailyGoalMinutes' | 'dailyGoalHistory'>, day: string): number {
  const applicable = (profile.dailyGoalHistory ?? []).filter((entry) => entry.from <= day).sort((a, b) => b.from.localeCompare(a.from));
  return applicable[0]?.minutes ?? profile.dailyGoalMinutes;
}

/** Tempo por resposta, inclusive repetições; o restante tempo da primeira conclusão é somado sem duplicar respostas. */
export function studyTimeByDay(completions: LessonCompletion[], attempts: Attempt[]): Record<string, number> {
  const totals: Record<string, number> = {};
  const add = (date: string, ms: number) => {
    if (!Number.isFinite(ms) || ms <= 0 || Number.isNaN(Date.parse(date))) return;
    const day = dateKey(date);
    totals[day] = (totals[day] ?? 0) + ms;
  };
  for (const attempt of attempts) add(attempt.timestamp, attempt.durationMs);
  for (const completion of completions) {
    const recorded = attempts.filter((a) => a.source === 'lesson' && (a.languageId ?? 'en') === (completion.languageId ?? 'en') && a.lessonId === completion.lessonId && Date.parse(a.timestamp) <= Date.parse(completion.completedAt)).reduce((sum, a) => sum + Math.max(0, a.durationMs || 0), 0);
    add(completion.completedAt, Math.max(0, completion.durationMs - recorded));
  }
  return totals;
}

/** Segunda-feira da semana local; construído com datas de calendário, não intervalos de 24 h. */
function weekKey(date: Date): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  return dateKey(monday);
}

export function calculateGoalStreak(profile: Pick<Profile, 'dailyGoalMinutes' | 'dailyGoalHistory'>, completions: LessonCompletion[], attempts: Attempt[], now: Date) {
  const totals = studyTimeByDay(completions, attempts);
  const today = dateKey(now);
  const goal = goalOnDate(profile, today);
  const todayMs = totals[today] ?? 0;
  const days = Object.keys(totals).filter((day) => day <= today).sort();
  let streak = 0;
  let best = 0;
  let usedWeek = '';
  let lastFrozen: string | null = null;
  if (days.length) {
    const [year, month, day] = days[0].split('-').map(Number);
    const cursor = new Date(year, month - 1, day);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    while (cursor <= end) {
      const key = dateKey(cursor);
      if ((totals[key] ?? 0) >= goalOnDate(profile, key) * 60_000) {
        streak += 1;
        best = Math.max(best, streak);
      } else if (key !== today && streak > 0) {
        const week = weekKey(cursor);
        if (usedWeek !== week) {
          usedWeek = week;
          lastFrozen = key;
        } else {
          streak = 0;
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  return { streak, best, todayMs, goalMinutes: goal, completedToday: todayMs >= goal * 60_000, freezeAvailable: usedWeek !== weekKey(now), lastFrozen };
}
