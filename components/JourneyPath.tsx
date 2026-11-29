'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { BookOpen, Check, CheckCircle2, ChevronDown, ChevronUp, Circle, Gift, GraduationCap, Lock, Navigation, Play, Rocket, Star, Trophy } from 'lucide-react';
import {
  buildJourney,
  completionIdSet,
  isCheckpoint,
  nodeState,
  offsetFor,
  starsFor,
  unitProgress,
  type JourneyNode,
  type JourneyUnit,
  type UnitAccent,
} from '@/lib/journey';
import { ProgressBar } from '@/components/ui';
import { Mascot } from '@/components/Mascot';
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

const nodeStateLabels = { completed: 'Concluída', current: 'Em curso', available: 'Disponível', locked: 'Bloqueada' } as const;
type NodeState = keyof typeof nodeStateLabels;

type UnitState = 'completed' | 'current' | 'upcoming' | 'locked';
const unitStateLabels: Record<UnitState, string> = {
  completed: 'Concluída',
  current: 'Em curso',
  upcoming: 'Por começar',
  locked: 'Bloqueada',
};

function resolveUnitState(unit: JourneyUnit, completedIds: ReadonlySet<string>, lessons: Lesson[]): UnitState {
  const total = unit.lessons.length;
  const completed = unit.lessons.filter((lesson) => completedIds.has(lesson.id)).length;
  if (completed === total) return 'completed';
  if (completed > 0) return 'current';
  const anyUnlocked = unit.lessons.some((lesson) => {
    const index = lessons.findIndex((item) => item.id === lesson.id);
    return index <= 0 || completedIds.has(lessons[index - 1].id);
  });
  return anyUnlocked ? 'upcoming' : 'locked';
}

function NodeCircle({ node, state }: { node: JourneyNode; state: NodeState }) {
  const checkpoint = node.kind === 'checkpoint';
  const base = 'relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 transition-transform duration-200 sm:h-[4.5rem] sm:w-[4.5rem]';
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
      {checkpoint ? <GraduationCap size={24} /> : <Play size={24} fill="currentColor" />}
    </span>
  );
}

function Stars({ earned }: { earned: number }) {
  return (
    <span className="mt-1 flex items-center gap-0.5" role="img" aria-label={`${earned} de 3 estrelas`}>
      {[0, 1, 2].map((index) => (
        <Star
          key={index}
          size={12}
          aria-hidden
          className={index < earned ? 'fill-sun-ink text-sun-ink' : 'text-line'}
          strokeWidth={2}
        />
      ))}
    </span>
  );
}

function JourneyNodeRow({
  node,
  state,
  completion,
  registerRef,
}: {
  node: JourneyNode;
  state: NodeState;
  completion?: LessonCompletion;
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
      {state === 'current' ? (
        <span className="relative z-10 mt-3 flex w-56 flex-col items-center rounded-3xl border border-line bg-white px-4 pb-3 pt-3.5 text-center shadow-card sm:w-60">
          <span aria-hidden className="absolute -top-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-l border-t border-line bg-white" />
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-sun-ink">Lição atual</span>
          <span className="mt-1 text-xs font-extrabold leading-snug">{node.lesson.title}</span>
          {node.lesson.objective && (
            <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted">{node.lesson.objective}</span>
          )}
          <span className="mt-1.5 text-[10px] font-bold text-muted">{node.lesson.minutes} min · {node.lesson.xp} XP</span>
          <span className="btn-primary mt-2 w-full !px-4 !py-1.5 text-[11px]">Começar</span>
        </span>
      ) : (
        <>
          <span className="mt-2 max-w-[136px] text-center text-xs font-extrabold leading-tight sm:max-w-[150px]">{node.lesson.title}</span>
          <span className={`mt-0.5 text-[10px] font-bold uppercase tracking-wider ${state === 'completed' ? 'text-success' : 'text-muted'}`}>
            {nodeStateLabels[state]}
          </span>
          {state === 'completed' && completion && <Stars earned={starsFor(completion.correctCount, completion.totalExercises)} />}
        </>
      )}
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
        <div className="flex flex-col items-center" title="Conclui a lição anterior para desbloquear" aria-label={`${nodeStateLabels.locked}: ${node.lesson.title}. Conclui a lição anterior para desbloqueares.`}>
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

function SectionDivider({ label, topic, completed, total }: { label: string; topic: string; completed: number; total: number }) {
  const done = total > 0 && completed === total;
  return (
    <div className="relative z-10 my-3 flex flex-col items-center gap-1">
      <div className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] shadow-card ${done ? 'border-success/30 bg-success-soft text-success' : 'border-line bg-white text-muted'}`}>
        {done && <CheckCircle2 size={13} aria-hidden />}
        <span>{label}</span>
        <span aria-hidden>·</span>
        <span className="normal-case tracking-normal">{completed}/{total}</span>
      </div>
      {topic && <p className="max-w-[280px] text-center text-[10px] leading-snug text-muted">{topic}</p>}
    </div>
  );
}

function UnitChest({ earnedXp }: { earnedXp: number }) {
  return (
    <li className="relative z-10 flex flex-col items-center py-2">
      <div className="flex flex-col items-center" aria-label={`Unidade concluída. Ganhaste ${earnedXp} XP nesta unidade.`}>
        <Mascot className="h-14 w-14" mood="celebrate" />
        <span aria-hidden className="mt-1 flex h-14 w-14 items-center justify-center rounded-2xl border border-success/40 bg-success-soft text-success">
          <Trophy size={26} />
        </span>
        <span className="mt-2 text-xs font-extrabold text-success">Caixa da unidade aberta</span>
        <span className="mt-0.5 text-[10px] font-bold text-muted">{earnedXp} XP desta unidade ganhos</span>
      </div>
    </li>
  );
}

function ClosedChest({ remaining }: { remaining: number }) {
  return (
    <li className="relative z-10 flex flex-col items-center py-2">
      <div className="flex flex-col items-center" title="Conclui todas as lições da unidade para abrires a caixa" aria-label={`Caixa da unidade fechada. Faltam ${remaining} ${remaining === 1 ? 'lição' : 'lições'} para a abrires.`}>
        <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-cream text-muted">
          <Gift size={24} />
        </span>
        <span className="mt-2 text-xs font-extrabold text-muted">Caixa da unidade</span>
        <span className="mt-0.5 text-[10px] font-bold text-muted">Faltam {remaining} {remaining === 1 ? 'lição' : 'lições'}</span>
      </div>
    </li>
  );
}

const unitStateStyles: Record<UnitState, string> = {
  completed: 'border-success/40 bg-success-soft text-success',
  current: 'border-sun-ink/30 bg-sun text-sun-ink',
  upcoming: 'border-line bg-white text-muted',
  locked: 'border-line bg-cream text-muted',
};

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
  const reduceMotion = Boolean(useReducedMotion());
  const completedIds = useMemo(() => completionIdSet(completions), [completions]);
  const completionByLesson = useMemo(
    () => new Map(completions.map((item) => [item.lessonId, item])),
    [completions],
  );
  const journey = useMemo(() => buildJourney(lessons), [lessons]);
  const units = useMemo(
    () => (visibleLevel === 'all' ? journey : journey.filter((unit) => unit.level === visibleLevel)),
    [journey, visibleLevel],
  );
  const unitStates = useMemo(
    () => new Map(units.map((unit) => [unit.id, resolveUnitState(unit, completedIds, lessons)] as const)),
    [units, completedIds, lessons],
  );
  // XP ganho por unidade, acumulado a partir das conclusões reais.
  const earnedXpByUnit = useMemo(() => {
    const map = new Map<string, number>();
    const unitByLesson = new Map<string, string>();
    for (const unit of journey) {
      for (const lesson of unit.lessons) unitByLesson.set(lesson.id, unit.id);
    }
    for (const completion of completions) {
      const unitId = unitByLesson.get(completion.lessonId);
      if (unitId) map.set(unitId, (map.get(unitId) ?? 0) + completion.xpAwarded);
    }
    return map;
  }, [journey, completions]);
  // Completed units start collapsed to keep long journeys navigable.
  const [collapsed, setCollapsed] = useState<Set<string>>(
    () => new Set(units.filter((unit) => unitStates.get(unit.id) === 'completed').map((unit) => unit.id)),
  );
  const toggleUnit = (id: string) => {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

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
      setCurrentVisible(false);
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
    const behavior = reduceMotion ? 'auto' : 'smooth';
    const target = currentId ? nodeRefs.current.get(currentId) : undefined;
    if (target) {
      target.scrollIntoView({ behavior, block: 'center' });
      return;
    }
    if (!currentId) return;
    const unit = journey.find((item) => item.lessons.some((lesson) => lesson.id === currentId));
    if (unit) document.getElementById(`journey-unit-${unit.id}`)?.scrollIntoView({ behavior, block: 'start' });
  };

  return (
    <div className="relative">
      <p className="sr-only" role="status" aria-live="polite">{currentId ? 'O percurso marca a tua próxima lição.' : 'Todas as lições estão concluídas.'}</p>

      {/* Compact unit navigator */}
      <nav aria-label="Mapa do curso" className="relative z-10 mb-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-muted">Mapa do curso</span>
        {units.map((unit) => {
          const state = unitStates.get(unit.id) ?? 'upcoming';
          const index = journey.findIndex((item) => item.id === unit.id);
          return (
            <a
              key={unit.id}
              href={`#journey-unit-${unit.id}`}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-extrabold transition hover:-translate-y-0.5 ${unitStateStyles[state]}`}
              aria-label={`Etapa ${index + 1}: ${unit.title} — ${unitStateLabels[state]}`}
              title={`Etapa ${index + 1}: ${unit.title}`}
            >
              {state === 'completed' ? <Check size={12} strokeWidth={3} aria-hidden /> : state === 'locked' ? <Lock size={11} aria-hidden /> : <Circle size={9} aria-hidden fill="currentColor" />}
              {index + 1} · {unit.level}
            </a>
          );
        })}
      </nav>

      {units.map((unit) => {
        const progress = unitProgress(unit, completedIds);
        const state = unitStates.get(unit.id) ?? 'upcoming';
        const unitNumber = journey.findIndex((item) => item.id === unit.id) + 1;
        const Icon = unitIcon(unit);
        const accent = accentStyles[unit.accent];
        const isComplete = state === 'completed';
        const isCollapsed = collapsed.has(unit.id);
        const earnedXp = earnedXpByUnit.get(unit.id) ?? 0;
        const checkpointNodes = unit.lessons.filter(isCheckpoint);
        const challengeBeaten = checkpointNodes.length > 0 && checkpointNodes.every((lesson) => completedIds.has(lesson.id));
        return (
          <section key={unit.id} id={`journey-unit-${unit.id}`} aria-labelledby={`journey-unit-title-${unit.id}`} className="mb-10 scroll-mt-6">
            <header className={`relative z-10 mb-4 flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-4 sm:p-5 ${accent.banner}`}>
              <div className="flex min-w-0 items-center gap-3">
                <span aria-hidden className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${accent.box}`}>
                  <Icon size={22} />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-muted">Unidade {unitNumber}</p>
                  <h2 id={`journey-unit-title-${unit.id}`} className="text-lg font-black tracking-tight sm:text-xl">{unit.title}</h2>
                  <p className="mt-0.5 max-w-md text-xs leading-snug text-muted">{unit.description}</p>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${unitStateStyles[state]}`}>
                      {unitStateLabels[state]}
                    </span>
                    {challengeBeaten && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-success/40 bg-success-soft px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-success">
                        <GraduationCap size={10} aria-hidden /> Desafio final superado
                      </span>
                    )}
                  </span>
                </div>
              </div>
              <div className="w-full min-w-[180px] sm:w-56">
                <p className="mb-1 flex items-baseline justify-between text-[11px] font-extrabold text-muted">
                  <span>{progress.completed} de {progress.total} lições</span>
                  <span>{progress.percent}%</span>
                </p>
                <ProgressBar value={progress.completed} max={progress.total} label={`Progresso da unidade ${unit.title}`} />
                <p className="mt-1 text-right text-[10px] font-bold text-muted">{earnedXp} de {unit.xpTotal} XP ganhos</p>
              </div>
            </header>

            {isCollapsed ? (
              <motion.div
                id={`path-${unit.id}`}
                key="collapsed"
                initial={reduceMotion ? false : { opacity: 0, y: -6 }}
                animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className={`relative z-10 flex flex-wrap items-center justify-center gap-3 rounded-3xl border px-4 py-4 ${isComplete ? 'border-success/30 bg-success-soft' : 'border-line bg-white'}`}
              >
                {isComplete ? (
                  <>
                    <Mascot className="h-14 w-14" mood="celebrate" />
                    <div className="text-center sm:text-left">
                      <p className="text-sm font-extrabold text-success">Caixa da unidade aberta · {earnedXp} XP ganhos</p>
                      <p className="text-[11px] font-bold text-muted">{progress.total} lições concluídas</p>
                    </div>
                  </>
                ) : (
                  <div className="text-center sm:text-left">
                    <p className="text-sm font-extrabold">{progress.completed} de {progress.total} lições concluídas</p>
                    <p className="text-[11px] font-bold text-muted">Faltam {progress.total - progress.completed} {progress.total - progress.completed === 1 ? 'lição' : 'lições'} nesta unidade</p>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => toggleUnit(unit.id)}
                  aria-expanded={false}
                  aria-controls={`path-${unit.id}`}
                  className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 !px-4 !py-2 text-xs"
                >
                  <ChevronDown size={14} aria-hidden /> Mostrar lições
                </button>
              </motion.div>
            ) : (
              <motion.div
                id={`path-${unit.id}`}
                key="expanded"
                initial={reduceMotion ? false : { opacity: 0, y: -6 }}
                animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
              >
                <div className="relative z-10 mb-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => toggleUnit(unit.id)}
                    aria-expanded
                    aria-controls={`path-${unit.id}`}
                    className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 !px-3 !py-2 text-[11px]"
                  >
                    <ChevronUp size={13} aria-hidden /> {isComplete ? 'Ocultar lições concluídas' : 'Ocultar lições'}
                  </button>
                </div>
                <ol className="relative mx-auto flex max-w-md flex-col items-center">
                  <svg className="pointer-events-none absolute inset-y-0 left-1/2 h-full w-44 -translate-x-1/2 text-line" viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                    <path d={routePath} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.5 24" vectorEffect="non-scaling-stroke" />
                  </svg>

                  {unit.sections.map((section) => {
                    const sectionCompleted = section.nodes.filter((node) => completedIds.has(node.lesson.id)).length;
                    const topic = [...new Set(section.nodes.map((node) => node.lesson.category))].join(' · ');
                    return (
                      <li key={section.id} className="flex w-full flex-col items-center">
                        <SectionDivider label={section.label} topic={topic} completed={sectionCompleted} total={section.nodes.length} />
                        <ol className="flex w-full flex-col items-center">
                          {section.nodes.map((node) => (
                            <JourneyNodeRow
                              key={node.lesson.id}
                              node={node}
                              state={nodeState(node.lesson, lessons, completedIds, currentId)}
                              completion={completionByLesson.get(node.lesson.id)}
                              registerRef={registerRef}
                            />
                          ))}
                        </ol>
                      </li>
                    );
                  })}

                  {isComplete ? <UnitChest earnedXp={earnedXp} /> : <ClosedChest remaining={progress.total - progress.completed} />}
                </ol>
              </motion.div>
            )}
          </section>
        );
      })}

      {currentId && !currentVisible && (visibleLevel === 'all' || units.some((unit) => unit.lessons.some((lesson) => lesson.id === currentId))) && (
        <button
          type="button"
          onClick={scrollToCurrent}
          className="btn-primary fixed bottom-24 right-4 z-40 inline-flex min-h-[44px] items-center !px-4 !py-2 text-xs shadow-lift lg:bottom-8 lg:right-8"
        >
          <Navigation size={14} aria-hidden /> Ir para a lição atual
        </button>
      )}
    </div>
  );
}
