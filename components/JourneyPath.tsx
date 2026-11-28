'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { BookOpen, Check, CheckCircle2, Gift, GraduationCap, Lock, Play, Rocket, Trophy, Navigation } from 'lucide-react';
import {
  buildJourney,
  completionIdSet,
  nodeState,
  offsetFor,
  unitProgress,
  type JourneyNode,
  type JourneyUnit,
  type UnitAccent,
} from '@/lib/journey';
import { ProgressBar } from '@/components/ui';
import type { Lesson, LessonCompletion, LessonLevel } from '@/lib/types';

const accentStyles: Record<UnitAccent, { box: string; banner: string }> = {
  sun: { box: 'bg-sun text-ink', banner: 'border-sun-ink/20 bg-sun-soft' },
  sky: { box: 'bg-sky text-ink', banner: 'border-ink/10 bg-sky/60' },
  lilac: { box: 'bg-lilac text-ink', banner: 'border-ink/10 bg-lilac/70' },
};

const unitIcons = { BookOpen, Rocket, Trophy } as const;

function unitIcon(unit: JourneyUnit) {
  if (unit.onlyCheckpoints) return unitIcons.Trophy;
  if (unit.level === 'A1' || unit.level === 'L1') return unitIcons.BookOpen;
  if (unit.level === 'A2' || unit.level === 'L2') return unitIcons.Rocket;
  return unitIcons.Trophy;
}

const stateLabels = { completed: 'Concluída', current: 'Em curso', available: 'Disponível', locked: 'Bloqueada' } as const;

function NodeCircle({ node, state }: { node: JourneyNode; state: keyof typeof stateLabels }) {
  const checkpoint = node.kind === 'checkpoint';
  const base = 'relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 transition-transform duration-200 sm:h-[4.5rem] sm:w-[4.5rem]';
  const Icon = checkpoint ? GraduationCap : state === 'completed' ? Check : Play;
  if (state === 'locked') {
    return (
      <span aria-hidden className={`${base} border-transparent bg-cream text-muted`}>
        <Lock size={22} />
      </span>
    );
  }
  if (state === 'completed') {
    return (
      <span aria-hidden className={`${base} border-success/40 bg-success-soft text-success`}>
        <Check size={26} strokeWidth={3} />
      </span>
    );
  }
  if (state === 'current') {
    return (
      <span aria-hidden className={`${base} border-sun-ink/30 bg-sun text-ink shadow-lift ${checkpoint ? 'ring-4 ring-sun-soft' : ''}`}>
        {checkpoint ? <GraduationCap size={26} /> : <Play size={24} fill="currentColor" />}
      </span>
    );
  }
  return (
    <span aria-hidden className={`${base} border-line bg-white text-ink shadow-card group-hover:-translate-y-0.5 group-hover:border-ink/30 group-focus-visible:-translate-y-0.5 ${checkpoint ? 'ring-4 ring-sun-soft' : ''}`}>
      {Icon ? <Icon size={24} fill={checkpoint ? 'none' : 'currentColor'} /> : null}
    </span>
  );
}

function JourneyNodeRow({
  node,
  state,
  registerRef,
}: {
  node: JourneyNode;
  state: keyof typeof stateLabels;
  registerRef: (id: string, el: HTMLLIElement | null) => void;
}) {
  const reduce = useReducedMotion();
  const checkpoint = node.kind === 'checkpoint';
  const offset = offsetFor(node.index);
  const reduceMotion = Boolean(reduce);
  const inner = (
    <>
      {checkpoint && <span className="mb-1.5 rounded-full bg-ink px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-sun">Checkpoint</span>}
      <NodeCircle node={node} state={state} />
      <span className="mt-2 max-w-[136px] text-center text-xs font-extrabold leading-tight sm:max-w-[150px]">{node.lesson.title}</span>
      <span className={`mt-0.5 text-[10px] font-bold uppercase tracking-wider ${state === 'completed' ? 'text-success' : state === 'current' ? 'text-sun-ink' : 'text-muted'}`}>
        {stateLabels[state]}
      </span>
      {state === 'current' && <span className="btn-primary mt-1.5 !px-4 !py-1.5 text-[11px]">Continuar</span>}
    </>
  );

  return (
    <motion.li
      ref={(el) => registerRef(node.lesson.id, el)}
      className="relative flex flex-col items-center py-2.5"
      style={{ transform: `translateX(${Math.round(offset * 52)}px)` }}
      initial={reduceMotion ? false : { opacity: 0, y: 26 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -48px 0px' }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      {state === 'current' && !reduceMotion && (
        <motion.span
          aria-hidden
          className="absolute top-2.5 z-0 h-16 w-16 rounded-full border-4 border-sun sm:h-[4.5rem] sm:w-[4.5rem]"
          animate={{ scale: [1, 1.35], opacity: [0.85, 0] }}
          transition={{ duration: 1.9, repeat: Infinity, ease: 'easeOut' }}
        />
      )}
      {state === 'locked' ? (
        <div className="flex flex-col items-center" aria-label={`${stateLabels.locked}: ${node.lesson.title}. Conclui a lição anterior para desbloqueares.`}>
          {inner}
        </div>
      ) : (
        <Link
          href={`/lesson/${node.lesson.id}`}
          aria-current={state === 'current' ? 'step' : undefined}
          className="group relative flex flex-col items-center rounded-3xl outline-none focus-visible:ring-4 focus-visible:ring-ink/25"
        >
          {inner}
        </Link>
      )}
      {state === 'locked' && <span className="mt-1 max-w-[150px] text-center text-[10px] leading-snug text-muted">Conclui a lição anterior</span>}
    </motion.li>
  );
}

function SectionDivider({ label, completed, total }: { label: string; completed: number; total: number }) {
  const done = total > 0 && completed === total;
  return (
    <div className="relative z-10 my-3 flex justify-center">
      <div className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] shadow-card ${done ? 'border-success/30 bg-success-soft text-success' : 'border-line bg-white text-muted'}`}>
        {done && <CheckCircle2 size={13} aria-hidden />}
        <span>{label}</span>
        <span aria-hidden>·</span>
        <span className="normal-case tracking-normal">{completed}/{total}</span>
      </div>
    </div>
  );
}

function UnitChest({ unit, completed }: { unit: JourneyUnit; completed: number }) {
  const total = unit.lessons.length;
  const open = completed === total;
  const remaining = total - completed;
  return (
    <li className="relative z-10 flex flex-col items-center py-2">
      {open ? (
        <div className="flex flex-col items-center" aria-label={`Unidade concluída. Ganhaste ${unit.xpTotal} XP nesta unidade.`}>
          <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-2xl border border-success/40 bg-success-soft text-success">
            <Trophy size={26} />
          </span>
          <span className="mt-2 text-xs font-extrabold text-success">Caixa da unidade aberta</span>
          <span className="mt-0.5 text-[10px] font-bold text-muted">{unit.xpTotal} XP desta unidade ganhos</span>
        </div>
      ) : (
        <div className="flex flex-col items-center" aria-label={`Caixa da unidade fechada. Faltam ${remaining} ${remaining === 1 ? 'lição' : 'lições'} para a abrires.`}>
          <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-cream text-muted">
            <Gift size={24} />
          </span>
          <span className="mt-2 text-xs font-extrabold text-muted">Caixa da unidade</span>
          <span className="mt-0.5 text-[10px] font-bold text-muted">Faltam {remaining} {remaining === 1 ? 'lição' : 'lições'}</span>
        </div>
      )}
    </li>
  );
}

export function JourneyPath({
  lessons,
  visibleLevel,
  completions,
  currentId,
}: {
  lessons: Lesson[];
  visibleLevel: LessonLevel | 'all';
  completions: LessonCompletion[];
  currentId: string | null;
}) {
  const reduce = useReducedMotion();
  const completedIds = useMemo(() => completionIdSet(completions), [completions]);
  const journey = useMemo(() => buildJourney(lessons), [lessons]);
  const units = useMemo(
    () => (visibleLevel === 'all' ? journey : journey.filter((unit) => unit.level === visibleLevel)),
    [journey, visibleLevel],
  );
  const nodeRefs = useRef(new Map<string, HTMLLIElement>());
  const [currentVisible, setCurrentVisible] = useState(true);

  const registerRef = (id: string, el: HTMLLIElement | null) => {
    if (el) nodeRefs.current.set(id, el);
    else nodeRefs.current.delete(id);
  };

  useEffect(() => {
    if (!currentId || typeof IntersectionObserver === 'undefined') {
      setCurrentVisible(true);
      return undefined;
    }
    const target = nodeRefs.current.get(currentId);
    if (!target) {
      setCurrentVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => setCurrentVisible(entries.some((entry) => entry.isIntersecting)),
      { rootMargin: '-72px 0px -72px 0px', threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [currentId, visibleLevel, lessons.length]);

  const routePath = useMemo(() => {
    let path = 'M 50 -2';
    const segments = 18;
    const step = 1000 / segments;
    for (let index = 0; index < segments; index += 1) {
      const direction = index % 2 === 0 ? 1 : -1;
      path += ` Q ${50 + 30 * direction} ${(step * (index + 0.5)).toFixed(1)}, 50 ${(step * (index + 1)).toFixed(1)}`;
    }
    return path;
  }, []);

  const scrollToCurrent = () => {
    const target = currentId ? nodeRefs.current.get(currentId) : undefined;
    target?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  };

  return (
    <div className="relative">
      <p className="sr-only" role="status" aria-live="polite">{currentId ? 'O percurso marca a tua próxima lição.' : 'Todas as lições estão concluídas.'}</p>

      {units.map((unit) => {
        const progress = unitProgress(unit, completedIds);
        const Icon = unitIcon(unit);
        const accent = accentStyles[unit.accent];
        return (
          <section key={unit.id} aria-labelledby={`journey-unit-${unit.id}`} className="mb-10">
            <header className={`relative z-10 mb-4 flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-4 sm:p-5 ${accent.banner}`}>
              <div className="flex min-w-0 items-center gap-3">
                <span aria-hidden className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${accent.box}`}>
                  <Icon size={22} />
                </span>
                <div className="min-w-0">
                  <h2 id={`journey-unit-${unit.id}`} className="text-lg font-black tracking-tight sm:text-xl">{unit.title}</h2>
                  <p className="mt-0.5 max-w-md text-xs leading-snug text-muted">{unit.description}</p>
                </div>
              </div>
              <div className="w-full min-w-[180px] sm:w-56">
                <p className="mb-1 flex items-baseline justify-between text-[11px] font-extrabold text-muted">
                  <span>{progress.completed} de {progress.total} lições</span>
                  <span>{progress.percent}%</span>
                </p>
                <ProgressBar value={progress.completed} max={progress.total} label={`Progresso da unidade ${unit.title}`} />
                <p className="mt-1 text-right text-[10px] font-bold text-muted">{unit.xpTotal} XP na unidade</p>
              </div>
            </header>

            <ol className="relative mx-auto flex max-w-md flex-col items-center">
              <svg className="pointer-events-none absolute inset-y-0 left-1/2 h-full w-44 -translate-x-1/2 text-line" viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                <path d={routePath} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.5 24" vectorEffect="non-scaling-stroke" />
              </svg>

              {unit.sections.map((section) => {
                const sectionCompleted = section.nodes.filter((node) => completedIds.has(node.lesson.id)).length;
                return (
                  <li key={section.id} className="flex w-full flex-col items-center">
                    <SectionDivider label={section.label} completed={sectionCompleted} total={section.nodes.length} />
                    <ol className="flex w-full flex-col items-center">
                      {section.nodes.map((node) => (
                        <JourneyNodeRow
                          key={node.lesson.id}
                          node={node}
                          state={nodeState(node.lesson, lessons, completedIds, currentId)}
                          registerRef={registerRef}
                        />
                      ))}
                    </ol>
                  </li>
                );
              })}

              <UnitChest unit={unit} completed={progress.completed} />
            </ol>
          </section>
        );
      })}

      {currentId && !currentVisible && (visibleLevel === 'all' || units.some((unit) => unit.lessons.some((lesson) => lesson.id === currentId))) && (
        <button
          type="button"
          onClick={scrollToCurrent}
          className="btn-primary fixed bottom-24 right-4 z-40 !px-4 !py-2 text-xs shadow-lift lg:bottom-8 lg:right-8"
        >
          <Navigation size={14} /> Ir para a lição atual
        </button>
      )}
    </div>
  );
}
