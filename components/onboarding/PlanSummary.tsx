import { DAILY_OPTIONS, GOAL_LABELS, LEVEL_LABELS, PACK_LABELS, focusTipsFor, firstLessonFor } from '@/lib/onboarding';
import type { LanguageId, LearnerGoal, LearnerLevel } from '@/lib/types';

/** Resumo do plano gerado a partir das escolhas reais do utilizador. */
export function PlanSummary({
  targetLanguage,
  goal,
  level,
  dailyGoalMinutes,
  challenges,
}: {
  targetLanguage: LanguageId;
  goal: LearnerGoal;
  level: LearnerLevel;
  dailyGoalMinutes: 5 | 10 | 15 | 20;
  challenges: string[];
}) {
  const firstLesson = firstLessonFor(targetLanguage);
  const tips = focusTipsFor(challenges);
  const daily = DAILY_OPTIONS.find((item) => item.value === dailyGoalMinutes);

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-3 text-center">
          <dt className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Língua</dt>
          <dd className="mt-1 font-extrabold">{PACK_LABELS[targetLanguage]}</dd>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3 text-center">
          <dt className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Nível</dt>
          <dd className="mt-1 font-extrabold">{LEVEL_LABELS[level].split(' ')[0]}</dd>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3 text-center">
          <dt className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Objetivo</dt>
          <dd className="mt-1 font-extrabold">{GOAL_LABELS[goal]}</dd>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-3 text-center">
          <dt className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Por dia</dt>
          <dd className="mt-1 font-extrabold">{daily?.label ?? `${dailyGoalMinutes} minutos`}</dd>
        </div>
      </dl>

      <div className="rounded-2xl bg-cream p-4">
        <p className="text-xs font-extrabold uppercase tracking-wider text-muted">A tua primeira lição</p>
        <p className="mt-1 font-black">{firstLesson.title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">{firstLesson.objective}</p>
        <p className="mt-2 text-[11px] font-bold text-muted">{firstLesson.exercises} exercícios · cerca de {firstLesson.minutes} min</p>
      </div>

      {tips.length > 0 && (
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Focos para ti</p>
          <ul className="mt-2 list-inside space-y-1 text-xs leading-relaxed text-muted">
            {tips.map((tip) => (
              <li key={tip}>• {tip}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
