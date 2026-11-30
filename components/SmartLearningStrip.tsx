'use client';

import Link from 'next/link';
import { ArrowRight, BookOpenCheck, Route, Wrench } from 'lucide-react';
import { useMemo } from 'react';
import { useApp } from '@/components/AppContext';
import { deriveAnalytics, recommendLesson } from '@/lib/analytics';
import { lessonsFor } from '@/lib/content';
import { getLearningPlan } from '@/lib/recommendations';
import { eligibleReviewCount } from '@/lib/srs';
import { maxLessonXp } from '@/lib/scoring';

/**
 * Smart Learning — "o que fazer a seguir" no /learn.
 * Tile 1 é sempre o caminho obrigatório (nunca escondido); tiles 2 e 3 são
 * alternativas pedagógicas derivadas de dados reais (SRS + tentativas).
 */
export function SmartLearningStrip() {
  const { profile, completions, attempts, vocabulary } = useApp();
  const lessons = lessonsFor(profile.targetLanguage);
  const analytics = useMemo(
    () => deriveAnalytics(completions, attempts, vocabulary),
    [completions, attempts, vocabulary],
  );
  const plan = useMemo(
    () => getLearningPlan({ analytics, profile, lessons, completions, attempts, vocabulary }),
    [analytics, profile, lessons, completions, attempts, vocabulary],
  );
  const recommended = useMemo(() => recommendLesson(profile, lessons, completions), [profile, lessons, completions]);
  const eligible = useMemo(() => eligibleReviewCount(vocabulary), [vocabulary]);

  return (
    <section aria-labelledby="smart-learning-title" className="mb-7">
      <p id="smart-learning-title" className="mb-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-muted">
        O que fazer a seguir
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {/* Caminho obrigatório — sempre visível, nunca substituído pela revisão. */}
        <Link
          href={plan.lesson ? plan.lesson.href : '/practice'}
          className="group flex flex-col rounded-3xl bg-panel p-5 text-white shadow-card transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand text-white"><Route size={18} aria-hidden /></span>
          <span className="mt-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-sun">Continuar aprendizagem</span>
          <span className="mt-1 text-base font-black leading-snug">{plan.lesson ? plan.lesson.title : 'Percurso completo — pratica um cenário'}</span>
          <span className="mt-1 text-xs text-white/70">{plan.lesson ? `+${maxLessonXp()} XP · ${recommended.minutes} min · próxima lição do currículo` : 'Todas as lições concluídas neste idioma'}</span>
          <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-extrabold text-sun">
            {plan.lesson ? 'Continuar' : 'Praticar cenário'} <ArrowRight size={13} className="transition group-hover:translate-x-0.5" aria-hidden />
          </span>
        </Link>

        {/* Alternativa 1 — revisão espaçada (só com dados reais por rever). */}
        {plan.review ? (
          <Link
            href="/review"
            className="group flex flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:border-brand/40 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-sun-soft text-sun-ink"><BookOpenCheck size={18} aria-hidden /></span>
            <span className="mt-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">Rever palavras</span>
            <span className="mt-1 text-base font-black leading-snug">{eligible} {eligible === 1 ? 'palavra à tua espera' : 'palavras à tua espera'}</span>
            <span className="mt-1 text-xs text-muted">{plan.review.reason}</span>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-extrabold text-sun-ink">
              Rever agora <ArrowRight size={13} className="transition group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
        ) : (
          <Link
            href="/vocabulary"
            className="group flex flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-cream text-muted"><BookOpenCheck size={18} aria-hidden /></span>
            <span className="mt-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">Rever palavras</span>
            <span className="mt-1 text-base font-black leading-snug">Tudo em dia</span>
            <span className="mt-1 text-xs text-muted">Nenhuma palavra pede revisão agora — o algoritmo liberta o teu tempo.</span>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-extrabold text-muted group-hover:text-ink">
              Ver o caderno <ArrowRight size={13} aria-hidden />
            </span>
          </Link>
        )}

        {/* Alternativa 2 — consolidar uma dificuldade com evidência. */}
        {plan.difficulty ? (
          <Link
            href={plan.difficulty.href}
            className="group flex flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:border-danger/50 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-danger-soft text-danger"><Wrench size={18} aria-hidden /></span>
            <span className="mt-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">Consolidar uma dificuldade</span>
            <span className="mt-1 text-base font-black leading-snug">{plan.difficulty.title}</span>
            <span className="mt-1 text-xs text-muted">{plan.difficulty.reason}</span>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-extrabold text-danger">
              {plan.difficulty.cta} <ArrowRight size={13} className="transition group-hover:translate-x-0.5" aria-hidden />
            </span>
          </Link>
        ) : (
          <Link
            href="/review"
            className="group flex flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-cream text-muted"><Wrench size={18} aria-hidden /></span>
            <span className="mt-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">Consolidar uma dificuldade</span>
            <span className="mt-1 text-base font-black leading-snug">Sem erros repetidos</span>
            <span className="mt-1 text-xs text-muted">Ainda não há um padrão de erro com dados suficientes — boas respostas por agora.</span>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-extrabold text-muted group-hover:text-ink">
              Treinar vocabulário <ArrowRight size={13} aria-hidden />
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}
