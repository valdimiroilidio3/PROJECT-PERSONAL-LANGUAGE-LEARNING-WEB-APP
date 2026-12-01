'use client';

import Link from 'next/link';
import { ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { useMemo } from 'react';
import type { Lesson, LessonCompletion } from '@/lib/types';
import { buildJourney, unitMinutes, unitProgress, unitState, nextLessonInUnit, type JourneyUnitState } from '@/lib/journey';
import { ProgressBar, Tag } from './ui';

const STATE_UI: Record<JourneyUnitState, { label: string; tone: 'green' | 'sun' | 'neutral' }> = {
  completed: { label: 'Concluída', tone: 'green' },
  current: { label: 'Em curso', tone: 'sun' },
  available: { label: 'Disponível', tone: 'neutral' },
  locked: { label: 'Bloqueada', tone: 'neutral' },
};

/**
 * Mapa de unidades do curso (secção principal do painel).
 * Todos os estados vêm das conclusões guardadas; a interface nunca
 * desbloqueia nada por conta própria.
 */
export function JourneyUnits({
  lessons,
  completions,
}: {
  lessons: Lesson[];
  completions: LessonCompletion[];
}) {
  const journey = useMemo(() => buildJourney(lessons), [lessons]);
  const completedIds = useMemo(
    () => new Set(completions.filter((item) => (item.languageId ?? 'en') === (lessons[0]?.languageId ?? 'en')).map((item) => item.lessonId)),
    [completions, lessons],
  );

  return (
    <div className="space-y-3">
      {journey.map((unit, index) => {
        const state = unitState(unit, lessons, completedIds);
        const progress = unitProgress(unit, completedIds);
        const next = state === 'locked' || state === 'completed' ? null : nextLessonInUnit(unit, lessons, completedIds);
        const stateUi = STATE_UI[state];
        const minutes = unitMinutes(unit);
        const number = String(index + 1).padStart(2, '0');

        return (
          <article
            key={unit.id}
            aria-label={`Unidade ${number} — ${unit.title}`}
            className={`card flex flex-wrap items-center gap-4 !p-4 sm:!p-5 ${state === 'locked' ? 'opacity-70' : ''}`}
          >
            <span
              aria-hidden
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-black ${
                state === 'completed' ? 'bg-success-soft text-success' : state === 'locked' ? 'bg-cream text-muted' : 'bg-brand-soft text-brand-ink'
              }`}
            >
              {state === 'completed' ? <CheckCircle2 size={22} /> : state === 'locked' ? <Lock size={18} /> : number}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-sm font-black sm:text-base">{unit.title}</h3>
                <Tag tone={stateUi.tone}>{stateUi.label}</Tag>
              </div>
              <p className="mt-0.5 hidden text-xs leading-relaxed text-muted sm:block">{unit.description}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <div className="min-w-[140px] flex-1">
                  <ProgressBar value={progress.completed} max={progress.total} color={state === 'completed' ? 'bg-success' : 'bg-brand'} label={`Progresso da unidade ${unit.title}`} />
                </div>
                <p className="text-[11px] font-bold text-muted">{progress.completed} de {progress.total} lições · ≈{minutes} min</p>
              </div>
            </div>
            <div className="shrink-0">
              {state === 'locked' ? (
                <p className="max-w-[120px] text-right text-[11px] leading-snug text-muted">Conclui a unidade anterior para desbloquear</p>
              ) : state === 'completed' ? (
                <Link href="/learn" className="btn-ghost !px-4 !py-2 text-xs">Ver</Link>
              ) : next ? (
                <Link href={`/lesson/${next.id}`} className="btn-primary !px-4 !py-2 text-xs">
                  {state === 'current' ? 'Continuar' : 'Começar'} <ArrowRight size={13} />
                </Link>
              ) : (
                <Link href="/learn" className="btn-ghost !px-4 !py-2 text-xs">Ver</Link>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
