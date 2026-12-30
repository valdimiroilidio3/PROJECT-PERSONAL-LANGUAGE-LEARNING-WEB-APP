'use client';

import Link from 'next/link';
import { BookOpen, Check, Lock, Star } from 'lucide-react';
import { useMemo } from 'react';
import { buildJourney, nodeState, packCompletions } from '@/lib/journey';
import type { Lesson, LessonCompletion } from '@/lib/types';
import { Mascot } from './Mascot';

/** Percurso completo do idioma selecionado, na ordem real do currículo. */
export function HomeJourney({ lessons, completions, currentId }: { lessons: Lesson[]; completions: LessonCompletion[]; currentId: string }) {
  const journey = useMemo(() => buildJourney(lessons), [lessons]);
  const completedIds = useMemo(() => new Set(packCompletions(completions, lessons).map((item) => item.lessonId)), [completions, lessons]);
  const fullyComplete = lessons.length > 0 && lessons.every((lesson) => completedIds.has(lesson.id));
  const currentLesson = lessons.find((lesson) => lesson.id === currentId);
  const currentIsLater = Boolean(currentLesson && nodeState(currentLesson, lessons, completedIds, currentId) === 'current')
    && !journey[0]?.sections[0]?.nodes.some((node) => node.lesson.id === currentId);

  return (
    <div className="bg-surface px-4 pb-8 pt-4 sm:px-6 sm:pt-6">
      <div className="mx-auto max-w-xl">
        {journey.map((unit, unitIndex) => unit.sections.map((section, sectionIndex) => {
          const headingId = `home-journey-${section.id}`;
          const labelId = `${headingId}-part`;
          const isCurrentSection = section.nodes.some((node) => node.lesson.id === currentId);
          const sectionDone = section.nodes.filter((node) => completedIds.has(node.lesson.id)).length;
          const Heading = unitIndex === 0 && sectionIndex === 0 ? 'h1' : 'h2';
          return (
            <section key={section.id} aria-labelledby={`${labelId} ${headingId}`} className={unitIndex === 0 && sectionIndex === 0 ? '' : 'mt-8'}>
              <div className="flex items-center gap-4 rounded-3xl bg-brand px-5 py-5 text-white shadow-[0_5px_0_0_rgb(91,33,182)] sm:px-6">
                <div className="min-w-0 flex-1">
                  <p id={labelId} className="text-xs font-extrabold uppercase tracking-[0.13em] text-violet-100">Unidade {unitIndex + 1} · {section.label}</p>
                  <Heading id={headingId} className="mt-1 text-xl font-black leading-tight sm:text-2xl">{unit.title}</Heading>
                  <p className="mt-1 text-xs font-semibold text-violet-100">{fullyComplete ? 'Percurso concluído · podes voltar a praticar' : isCurrentSection ? 'O teu próximo passo no percurso' : 'Continua o teu percurso'}</p>
                  <p className="mt-1 text-xs font-bold text-violet-100">{sectionDone} de {section.nodes.length} lições concluídas nesta parte</p>
                </div>
                <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/30 bg-white/10"><BookOpen size={22} /></span>
              </div>
              {unitIndex === 0 && sectionIndex === 0 && currentIsLater && (
                <a href="#home-current-lesson" className="home-press mt-5 flex min-h-11 items-center justify-center rounded-2xl border border-brand/30 bg-brand-soft px-4 text-sm font-extrabold text-brand-ink">Ir para o meu ponto no percurso ↓</a>
              )}
              <ol aria-label={`Lições da unidade ${unitIndex + 1}, ${section.label}`} className="relative mx-auto mt-8 max-w-sm space-y-5 pb-4">
                {section.nodes.map((node, index) => {
                  const state = nodeState(node.lesson, lessons, completedIds, currentId);
                  const locked = state === 'locked';
                  const Icon = locked ? Lock : state === 'completed' ? Check : Star;
                  const label = `${node.lesson.title} — ${state === 'completed' ? 'concluída' : locked ? 'bloqueada' : state === 'current' ? 'lição atual' : 'disponível'}`;
                  const inner = <><span className={`flex h-16 w-16 items-center justify-center rounded-full border-2 ${locked ? 'border-line bg-cream text-muted shadow-[0_5px_0_0_rgb(var(--color-line))]' : state === 'completed' ? 'border-success bg-success text-white shadow-[0_5px_0_0_rgb(30,100,62)]' : 'border-brand bg-brand text-white shadow-[0_5px_0_0_rgb(91,33,182)]'}`}><Icon size={26} strokeWidth={2.8} aria-hidden /></span><span className="mt-2 max-w-[145px] text-center text-xs font-extrabold leading-snug text-ink">{node.lesson.title}</span><span className="mt-1 text-[10px] font-bold uppercase tracking-wide text-muted">{locked ? 'Bloqueada' : state === 'completed' ? 'Concluída' : 'Começar'}</span></>;
                  return <li key={node.lesson.id} id={state === 'current' ? 'home-current-lesson' : undefined} tabIndex={state === 'current' ? -1 : undefined} className="relative flex scroll-mt-24 justify-center" style={{ transform: `translateX(min(${[0, 48, 70, 42, 0][index] ?? 0}px, max(0px, calc(50vw - 96px))))` }}>
                    {unitIndex === 0 && sectionIndex === 0 && index === 1 && <Mascot className="pointer-events-none absolute right-[calc(50%+74px)] top-0 h-20 w-20" mood="happy" />}
                    {locked ? <span aria-label={label} className="flex w-40 flex-col items-center">{inner}</span> : <Link href={`/lesson/${node.lesson.id}`} aria-label={label} aria-current={state === 'current' ? 'step' : undefined} className="home-press flex w-40 flex-col items-center rounded-2xl">{inner}</Link>}
                  </li>;
                })}
              </ol>
            </section>
          );
        }))}
      </div>
    </div>
  );
}
