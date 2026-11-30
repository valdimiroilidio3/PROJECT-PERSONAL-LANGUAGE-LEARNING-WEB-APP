'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Check, CheckCircle2, ChevronDown, ChevronUp, Circle, Gift, GraduationCap, Lock, Navigation, Play, Rocket, Star, Trophy } from 'lucide-react';
import {
  buildJourney,
  buildSmoothPath,
  walkedRouteEnd,
  completionIdSet,
  isCheckpoint,
  nodeState,
  offsetFor,
  packCompletions,
  starsFor,
  unitProgress,
  type JourneyNode,
  type JourneyUnit,
  type RoutePoint,
  type UnitAccent,
} from '@/lib/journey';
import { maxLessonXp } from '@/lib/scoring';
import { ProgressBar } from '@/components/ui';
import { Mascot } from '@/components/Mascot';
import type { Lesson, LessonCompletion, LessonLevel } from '@/lib/types';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

const accentStyles: Record<UnitAccent, { box: string; banner: string }> = {
  sun: { box: 'bg-sun text-onsun', banner: 'border-sun-ink/20 bg-sun-soft' },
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
      <span aria-hidden data-node-circle data-done="false" data-lesson-id={node.lesson.id} className={`${base} border-transparent bg-cream text-muted`}>
        <Lock size={22} />
      </span>
    );
  }
  if (state === 'completed') {
    return (
      <span aria-hidden data-node-circle data-done="true" data-lesson-id={node.lesson.id} className={`${base} border-success/40 bg-success-soft text-success`}>
        <Check size={26} strokeWidth={3} />
      </span>
    );
  }
  if (state === 'current') {
    return (
      <span aria-hidden data-node-circle data-done="false" data-lesson-id={node.lesson.id} className={`${base} border-sun-ink/30 bg-sun text-onsun shadow-lift ${checkpoint ? 'ring-4 ring-sun-soft' : ''}`}>
        {checkpoint ? <GraduationCap size={26} /> : <Play size={24} fill="currentColor" />}
      </span>
    );
  }
  return (
    <span aria-hidden data-node-circle data-done="false" data-lesson-id={node.lesson.id} className={`${base} ${checkpoint ? 'border-sun-ink/40 bg-sun-soft text-sun-ink' : 'border-line bg-surface text-ink'} shadow-card group-hover:-translate-y-0.5 group-hover:border-ink/30 group-focus-visible:-translate-y-0.5 group-active:scale-95 ${checkpoint ? 'ring-4 ring-sun-soft' : ''}`}>
      {checkpoint ? <GraduationCap size={24} /> : <Play size={24} fill="currentColor" />}
    </span>
  );
}

function Stars({ earned, pop = false }: { earned: number; pop?: boolean }) {
  const reduce = useReducedMotion();
  // `pop` só vem a true quando esta lição acabou de ser guardada nesta sessão —
  // lições já conhecidas renderizam estrelas estáticas (sem celebração repetida).
  return (
    <span className="mt-1 flex items-center gap-0.5" role="img" aria-label={`${earned} de 3 estrelas`} data-pop={pop || undefined}>
      {[0, 1, 2].map((index) => (
        <motion.span
          key={`${earned}-${index}`}
          initial={reduce || !pop || index >= earned ? false : { scale: 0.2, opacity: 0, rotate: -30 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 16, delay: reduce ? 0 : index * 0.09 }}
        >
          <Star
            size={12}
            aria-hidden
            className={index < earned ? 'fill-sun-ink text-sun-ink' : 'text-line'}
            strokeWidth={2}
          />
        </motion.span>
      ))}
    </span>
  );
}

function JourneyNodeRow({
  node,
  state,
  completion,
  registerRef,
  celebrate = false,
}: {
  node: JourneyNode;
  state: NodeState;
  completion?: LessonCompletion;
  registerRef: (id: string, el: HTMLLIElement | null) => void;
  /** true apenas quando esta lição foi guardada agora, nesta sessão. */
  celebrate?: boolean;
}) {
  const reduce = useReducedMotion();
  const checkpoint = node.kind === 'checkpoint';
  const offset = offsetFor(node.index);
  const reduceMotion = Boolean(reduce);
  const inner = (
    <>
      {checkpoint && <span className="mb-1.5 rounded-full bg-panel px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-sun">Checkpoint</span>}
      <NodeCircle node={node} state={state} />
      {state === 'current' ? (
        <span className="relative z-10 mt-3 flex w-56 flex-col items-center rounded-3xl border border-line bg-surface px-4 pb-3 pt-3.5 text-center shadow-card sm:w-60">
          <span aria-hidden className="absolute -top-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-l border-t border-line bg-surface" />
          <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-ink">Lição atual</span>
          <span className="mt-1 text-xs font-extrabold leading-snug">{node.lesson.title}</span>
          {node.lesson.objective && (
            <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted">{node.lesson.objective}</span>
          )}
          <span className="mt-1.5 text-[10px] font-bold text-muted">{node.lesson.minutes} min · {maxLessonXp()} XP</span>
          <span className="btn-primary mt-2 w-full !px-4 !py-1.5 text-[11px] shadow-lift group-active:translate-y-0.5 group-active:shadow-none">Começar</span>
        </span>
      ) : (
        <>
          <span className="mt-2 max-w-[136px] text-center text-xs font-extrabold leading-tight sm:max-w-[150px]">{node.lesson.title}</span>
          <span className={`mt-0.5 text-[10px] font-bold uppercase tracking-wider ${state === 'completed' ? 'text-success' : 'text-muted'}`}>
            {nodeStateLabels[state]}
          </span>
          {state === 'completed' && completion && <Stars pop={celebrate} earned={starsFor(completion.correctCount, completion.totalExercises)} />}
        </>
      )}
    </>
  );

  return (
    <motion.li
      ref={(el) => registerRef(node.lesson.id, el)}
      data-celebrating={celebrate || undefined}
      className="relative flex flex-col items-center py-2.5"
      style={{ x: Math.round(offset * 52) }}
      initial={reduceMotion ? false : { opacity: 0, y: 26 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -48px 0px' }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      {celebrate && !reduceMotion && (
        <motion.span
          aria-hidden
          data-celebrate-ring="true"
          className="absolute top-2.5 z-0 h-16 w-16 rounded-full border-4 border-success sm:h-[4.5rem] sm:w-[4.5rem]"
          initial={{ scale: 0.7, opacity: 0.9 }}
          animate={{ scale: 1.7, opacity: 0 }}
          transition={{ duration: 0.75, ease: 'easeOut' }}
        />
      )}
      {state === 'current' && !reduceMotion && (
        <motion.span
          aria-hidden
          className="absolute top-2.5 z-0 h-16 w-16 rounded-full border-4 border-brand sm:h-[4.5rem] sm:w-[4.5rem]"
          animate={{ scale: [1, 1.32], opacity: [0.85, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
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
          className="group relative flex flex-col items-center rounded-3xl outline-none transition-all duration-200 ease-out hover:-translate-y-0.5 focus-visible:bg-brand-soft/40 focus-visible:ring-4 focus-visible:ring-brand/40 active:scale-[0.97]"
        >
          {inner}
        </Link>
      )}
      {state === 'locked' && <span className="mt-1 max-w-[150px] text-center text-[10px] leading-snug text-muted">Conclui a lição anterior</span>}
    </motion.li>
  );
}

function SectionDivider({ label, topic, completed, total, active = false, next = false, celebrate = false }: { label: string; topic: string; completed: number; total: number; active?: boolean; next?: boolean; celebrate?: boolean }) {
  const done = total > 0 && completed === total;
  const reduce = useReducedMotion();
  const state = done ? 'done' : active ? 'active' : next ? 'next' : 'upcoming';
  const palette = done
    ? 'border-success/30 bg-success-soft text-success'
    : active
      ? 'border-brand/40 bg-brand-soft text-brand-ink'
      : 'border-line bg-surface text-muted';
  return (
    <div className="relative z-10 my-3 flex flex-col items-center gap-1" data-section-state={state}>
      <div className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] shadow-card ${palette}`}>
        {done && (celebrate && !reduce ? (
          <motion.span initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 16 }}>
            <CheckCircle2 size={13} aria-hidden />
          </motion.span>
        ) : (
          <CheckCircle2 size={13} aria-hidden />
        ))}
        <span>{label}</span>
        <span aria-hidden>·</span>
        <span className="normal-case tracking-normal">{completed}/{total}</span>
        {active && !done && (
          <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[9px] font-black normal-case tracking-normal text-white">
            <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
            Estás aqui
          </span>
        )}
        {next && !active && !done && (
          <span className="inline-flex items-center gap-1 rounded-full border border-line bg-cream px-2 py-0.5 text-[9px] font-black normal-case tracking-normal text-muted">
            A seguir
          </span>
        )}
      </div>
      {topic && <p className="max-w-[280px] text-center text-[10px] leading-snug text-muted">{topic}</p>}
    </div>
  );
}

function UnitChest({ earnedXp, celebrate = false, nextUnitAnchor, lastUnit = false }: { earnedXp: number; celebrate?: boolean; nextUnitAnchor?: string; lastUnit?: boolean }) {
  const reduce = useReducedMotion();
  // O estado "aberta" deriva das conclusões persistidas — nunca da animação.
  const interactive = celebrate && !reduce;
  return (
    <motion.li
      className="relative z-10 flex flex-col items-center py-2"
      data-celebrating={celebrate || undefined}
      initial={interactive ? { scale: 0.55, opacity: 0, y: 12 } : false}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 17 }}
    >
      <div className="flex flex-col items-center" aria-label={`Unidade concluída. Ganhaste ${earnedXp} XP nesta unidade.`}>
        <Mascot className="h-14 w-14" mood="celebrate" />
        <span aria-hidden className="mt-1 flex h-14 w-14 items-center justify-center rounded-2xl border border-success/40 bg-success-soft text-success">
          <Trophy size={26} />
        </span>
        <span className="mt-2 text-xs font-extrabold text-success">Caixa da unidade aberta</span>
        <span className="mt-0.5 text-[10px] font-bold text-muted">{earnedXp} XP desta unidade ganhos</span>
        {celebrate && (
          lastUnit || !nextUnitAnchor ? (
            <Link href="/review" className="btn-primary mt-2 !px-4 !py-1.5 text-[11px]">Ir para revisão <ArrowRight size={12} aria-hidden /></Link>
          ) : (
            <a href={`#journey-unit-${nextUnitAnchor}`} className="btn-primary mt-2 !px-4 !py-1.5 text-[11px]">Seguir para a próxima unidade <ArrowRight size={12} aria-hidden /></a>
          )
        )}
      </div>
    </motion.li>
  );
}

function ClosedChest({ remaining }: { remaining: number }) {
  return (
    <li className="relative z-10 flex flex-col items-center py-2" data-chest="locked">
      <span className="sr-only">Requisito: conclui todas as lições desta unidade para abrires a caixa.</span>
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
  current: 'border-brand/40 bg-brand-soft text-brand-ink',
  upcoming: 'border-line bg-surface text-muted',
  locked: 'border-line bg-cream text-muted',
};

export function JourneyPath({
  lessons,
  visibleLevel,
  completions,
  currentId,
  onRevealCurrent,
  celebrateId = null,
  celebrateUnitId = null,
}: {
  lessons: Lesson[];
  visibleLevel: LessonLevel | 'all';
  completions: LessonCompletion[];
  currentId: string | null;
  /** Limpa o filtro para a lição atual voltar a ser visível (opcional). */
  onRevealCurrent?: () => void;
  /** Lição guardada agora nesta sessão (animation do último troço e pop do nó). */
  celebrateId?: string | null;
  /** Unidade fechada por essa conclusão (pop da caixa aberta). */
  celebrateUnitId?: string | null;
}) {
  const reduceMotion = Boolean(useReducedMotion());
  // Conclusões fora do pack (outro idioma) nunca entram no percurso.
  const packScoped = useMemo(() => packCompletions(completions, lessons), [completions, lessons]);
  const completedIds = useMemo(() => completionIdSet(packScoped), [packScoped]);
  const completionByLesson = useMemo(
    () => new Map(packScoped.map((item) => [item.lessonId, item])),
    [packScoped],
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
    for (const completion of packScoped) {
      const unitId = unitByLesson.get(completion.lessonId);
      if (unitId) map.set(unitId, (map.get(unitId) ?? 0) + completion.xpAwarded);
    }
    return map;
  }, [journey, packScoped]);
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
  const olRefs = useRef(new Map<string, HTMLOListElement>());
  const pendingRevealRef = useRef(false);
  const routesSignature = useRef('');
  const prevWalkedEndRef = useRef(new Map<string, number>());
  const [reveal, setReveal] = useState<{ unitId: string; nonce: number } | null>(null);
  const [currentVisible, setCurrentVisible] = useState(true);
  const [routes, setRoutes] = useState<Map<string, { width: number; height: number; points: RoutePoint[] }>>(new Map());

  const registerRef = (id: string, el: HTMLLIElement | null) => {
    if (el) nodeRefs.current.set(id, el);
    else nodeRefs.current.delete(id);
  };

  const setOlRef = (unitId: string) => (el: HTMLOListElement | null) => {
    if (el) olRefs.current.set(unitId, el);
    else olRefs.current.delete(unitId);
  };

  // A rota é desenhada a partir das posições MEDIDAS dos círculos dos nós —
  // se o ecrã muda de tamanho, a <ol> se redimensiona ou uma animação desloca
  // o conteúdo, a rota acompanha. jsdom/SSR (geometria zero) não desenha nada.
  useEffect(() => {
    let cancelled = false;
    const pending = { raf2: 0 };
    const measure = () => {
      if (cancelled) return;
      const next = new Map<string, { width: number; height: number; points: RoutePoint[] }>();
      for (const [unitId, ol] of olRefs.current) {
        if (!ol.isConnected) continue;
        const olRect = ol.getBoundingClientRect();
        if (olRect.width <= 0 || olRect.height <= 0) continue;
        const circles = Array.from(ol.querySelectorAll<HTMLElement>('[data-node-circle]'));
        const points: RoutePoint[] = circles.map((circle) => {
          const rect = circle.getBoundingClientRect();
          return {
            x: rect.left + rect.width / 2 - olRect.left,
            y: rect.top + rect.height / 2 - olRect.top,
            done: circle.dataset.done === 'true',
          };
        });
        if (points.length < 2 || points.every((point) => point.x === 0 && point.y === 0)) continue;
        next.set(unitId, { width: Math.round(olRect.width), height: Math.round(olRect.height), points });
      }
      const signature = JSON.stringify([...next].map(([id, data]) => [id, data.width, data.height, data.points.map((p) => [Math.round(p.x), Math.round(p.y), p.done])]));
      if (signature !== routesSignature.current) {
        routesSignature.current = signature;
        setRoutes(next);
      }
    };
    const raf1 = requestAnimationFrame(() => { pending.raf2 = requestAnimationFrame(measure); });
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    for (const ol of olRefs.current.values()) observer?.observe(ol);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(pending.raf2);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [collapsed, visibleLevel, completedIds, currentId, journey]);

  // A rota só anima quando o troço percorrido CRESCE — nunca em refresh,
  // resize ou mudança de filtro. A primeira medição serve de baseline silenciosa.
  useEffect(() => {
    for (const [unitId, route] of routes) {
      const end = walkedRouteEnd(route.points);
      const previous = prevWalkedEndRef.current.get(unitId);
      if (previous === undefined) {
        prevWalkedEndRef.current.set(unitId, end);
        continue;
      }
      if (end > previous) {
        prevWalkedEndRef.current.set(unitId, end);
        setReveal({ unitId, nonce: Date.now() });
      } else if (end !== previous) {
        prevWalkedEndRef.current.set(unitId, end);
      }
    }
  }, [routes]);

  // A celebração do troço é de curta duração e única — depois desaparece.
  useEffect(() => {
    if (!reveal) return undefined;
    const timer = window.setTimeout(() => setReveal(null), 1200);
    return () => window.clearTimeout(timer);
  }, [reveal]);

  // Depois de "Mostrar a lição atual", limpa-se o filtro e faz-se scroll
  // para o nó — a única vez em que esta ação move a página.
  useEffect(() => {
    if (!pendingRevealRef.current) return undefined;
    pendingRevealRef.current = false;
    const raf = requestAnimationFrame(() => {
      const target = currentId ? nodeRefs.current.get(currentId) : undefined;
      target?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    });
    return () => cancelAnimationFrame(raf);
  }, [visibleLevel, currentId, reduceMotion]);

  const currentUnitId = useMemo(
    () => (currentId ? (journey.find((unit) => unit.lessons.some((lesson) => lesson.id === currentId))?.id ?? null) : null),
    [journey, currentId],
  );
  // A lição atual nunca pode ficar escondida dentro de uma unidade recolhida.
  const isCollapsedNow = (unitId: string) => collapsed.has(unitId) && unitId !== currentUnitId;
  const currentInFilter = currentId === null || visibleLevel === 'all' || units.some((unit) => unit.lessons.some((lesson) => lesson.id === currentId));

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
  }, [currentId, visibleLevel, lessons.length, collapsed]);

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
      <nav aria-label="Mapa do curso" className="no-scrollbar relative z-10 mb-4 flex snap-x items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
        <span className="mr-1 shrink-0 text-[10px] font-extrabold uppercase tracking-[0.14em] text-muted">Mapa do curso</span>
        {units.map((unit) => {
          const state = unitStates.get(unit.id) ?? 'upcoming';
          const index = journey.findIndex((item) => item.id === unit.id);
          return (
            <a
              key={unit.id}
              href={`#journey-unit-${unit.id}`}
              className={`flex min-h-[44px] shrink-0 snap-start items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-extrabold transition hover:-translate-y-0.5 ${unitStateStyles[state]}`}
              aria-label={`Etapa ${index + 1}: ${unit.title} — ${unitStateLabels[state]}`}
              aria-current={unit.id === currentUnitId ? 'location' : undefined}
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
        const isCurrentUnit = unit.id === currentUnitId;
        const isCollapsed = isCollapsedNow(unit.id);
        const earnedXp = earnedXpByUnit.get(unit.id) ?? 0;
        const checkpointNodes = unit.lessons.filter(isCheckpoint);
        const challengeBeaten = checkpointNodes.length > 0 && checkpointNodes.every((lesson) => completedIds.has(lesson.id));
        return (
          <section key={unit.id} id={`journey-unit-${unit.id}`} aria-labelledby={`journey-unit-title-${unit.id}`} className="mb-10 scroll-mt-6">
            <header className={`relative z-10 mb-4 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-3xl border p-4 sm:p-5 ${accent.banner}`}>
              <span aria-hidden className="pointer-events-none absolute -right-2 -top-5 select-none text-[6.5rem] font-black leading-none text-ink/5">{String(unitNumber).padStart(2, '0')}</span>
              <span aria-hidden className={`absolute left-0 top-0 h-full w-1.5 ${unit.accent === 'sun' ? 'bg-sun' : unit.accent === 'sky' ? 'bg-sky' : 'bg-lilac'}`} />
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
                className={`relative z-10 flex flex-wrap items-center justify-center gap-3 rounded-3xl border px-4 py-4 ${isComplete ? 'border-success/30 bg-success-soft' : 'border-line bg-surface'}`}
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
                    aria-expanded={true}
                    aria-controls={`path-${unit.id}`}
                    disabled={isCurrentUnit}
                    title={isCurrentUnit ? 'A lição atual está nesta unidade — conclui-a para poderes recolher' : undefined}
                    className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 !px-3 !py-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronUp size={13} aria-hidden /> {isComplete ? 'Ocultar lições concluídas' : 'Ocultar lições'}
                  </button>
                </div>
                <ol ref={setOlRef(unit.id)} className="relative mx-auto flex w-full max-w-md flex-col items-center">
                  {(() => {
                    const route = routes.get(unit.id);
                    if (!route) return null;
                    const total = buildSmoothPath(route.points);
                    const end = walkedRouteEnd(route.points);
                    const walked = end >= 1 ? buildSmoothPath(route.points.slice(0, end + 1)) : '';
                    const isRevealing = reveal !== null && reveal.unitId === unit.id && end >= 1;
                    // Durante a celebração: base estática (tudo menos o último
                    // troço) + troço novo desenhado do zero. Fora dela, uma só path.
                    const walkedBase = isRevealing ? buildSmoothPath(route.points.slice(0, end)) : '';
                    const walkedTip = isRevealing ? buildSmoothPath(route.points.slice(end - 1, end + 1)) : '';
                    const gradientId = `route-walk-${unit.id}`;
                    return (
                      <svg data-testid="unit-route" width={route.width} height={route.height} viewBox={`0 0 ${route.width} ${route.height}`} className="pointer-events-none absolute inset-0" aria-hidden="true" focusable="false">
                        <defs>
                          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={route.height}>
                            <stop offset="0%" stopColor="rgb(var(--color-sun-deep))" />
                            <stop offset="55%" stopColor="rgb(var(--color-sun))" />
                            <stop offset="100%" stopColor="rgb(var(--color-success))" />
                          </linearGradient>
                        </defs>
                        {total && <path d={total} fill="none" stroke="rgb(var(--color-line))" strokeWidth={5} strokeLinecap="round" strokeDasharray="0.5 15" />}
                        {isRevealing ? (
                          <>
                            {walkedBase && <path d={walkedBase} fill="none" stroke={`url(#${gradientId})`} strokeWidth={6} strokeLinecap="round" />}
                            {reduceMotion ? (
                              <path data-kind="walked" d={walkedTip} fill="none" stroke={`url(#${gradientId})`} strokeWidth={6} strokeLinecap="round" />
                            ) : (
                              <>
                                <motion.path
                                  key={`glow-${reveal.nonce}`}
                                  d={walkedTip}
                                  fill="none"
                                  stroke="rgb(var(--color-brand))"
                                  strokeWidth={11}
                                  strokeLinecap="round"
                                  style={{ filter: 'blur(7px)' }}
                                  initial={{ pathLength: 0, opacity: 0 }}
                                  animate={{ pathLength: [0, 1, 1], opacity: [0, 0.75, 0] }}
                                  transition={{ duration: 1.5, times: [0, 0.55, 1], ease: 'easeOut' }}
                                />
                                <motion.path
                                  key={reveal.nonce}
                                  data-kind="reveal"
                                  d={walkedTip}
                                  fill="none"
                                  stroke={`url(#${gradientId})`}
                                  strokeWidth={6}
                                  strokeLinecap="round"
                                  initial={{ pathLength: 0 }}
                                  animate={{ pathLength: 1 }}
                                  transition={{ duration: 0.85, ease: 'easeOut' }}
                                />
                              </>
                            )}
                          </>
                        ) : (
                          walked && <path data-kind="walked" d={walked} fill="none" stroke={`url(#${gradientId})`} strokeWidth={6} strokeLinecap="round" />
                        )}
                      </svg>
                    );
                  })()}

                  {(() => {
                    const activeIndex = unit.sections.findIndex((section) => currentId !== null && section.nodes.some((node) => node.lesson.id === currentId));
                    const firstOpenIndex = unit.sections.findIndex((section) => section.nodes.some((node) => !completedIds.has(node.lesson.id)));
                    // "A seguir": próxima etapa depois da atual — só faz sentido
                    // onde o aluno está em progresso (lição atual ou conclusões).
                    const unitEngaged = isCurrentUnit || unit.lessons.some((lesson) => completedIds.has(lesson.id));
                    const nextIndex = activeIndex >= 0
                      ? unit.sections.findIndex((section, index) => index > activeIndex && section.nodes.some((node) => !completedIds.has(node.lesson.id)))
                      : firstOpenIndex;
                    return unit.sections.map((section, sectionIndex) => {
                    const sectionCompleted = section.nodes.filter((node) => completedIds.has(node.lesson.id)).length;
                    const topic = [...new Set(section.nodes.map((node) => node.lesson.category))].join(' · ');
                    const sectionHasCurrent = currentId !== null && section.nodes.some((node) => node.lesson.id === currentId);
                    const sectionJustCompleted = celebrateId !== null && section.nodes.some((node) => node.lesson.id === celebrateId);
                    const isNext = unitEngaged && !sectionHasCurrent && sectionIndex === nextIndex && nextIndex >= 0;
                    return (
                      <li key={section.id} className="flex w-full flex-col items-center">
                        <SectionDivider label={section.label} topic={topic} completed={sectionCompleted} total={section.nodes.length} active={sectionHasCurrent} next={isNext} celebrate={sectionJustCompleted} />
                        <ol className="flex w-full flex-col items-center">
                          {section.nodes.map((node) => (
                            <JourneyNodeRow
                              key={node.lesson.id}
                              node={node}
                              state={nodeState(node.lesson, lessons, completedIds, currentId)}
                              completion={completionByLesson.get(node.lesson.id)}
                              registerRef={registerRef}
                              celebrate={celebrateId === node.lesson.id}
                            />
                          ))}
                        </ol>
                      </li>
                    );
                    });
                  })()}

                  {isComplete ? (
                    <UnitChest
                      earnedXp={earnedXp}
                      celebrate={celebrateUnitId === unit.id}
                      nextUnitAnchor={journey[journey.findIndex((item) => item.id === unit.id) + 1]?.id}
                      lastUnit={journey.findIndex((item) => item.id === unit.id) === journey.length - 1}
                    />
                  ) : (
                    <ClosedChest remaining={progress.total - progress.completed} />
                  )}
                </ol>
              </motion.div>
            )}
          </section>
        );
      })}

      {units.length === 0 && (
        <div className="card flex flex-col items-center gap-2 py-10 text-center" role="status">
          <BookOpen size={28} className="text-muted" aria-hidden />
          <p className="text-sm font-extrabold">{lessons.length === 0 ? 'Ainda não há lições neste percurso.' : 'Sem lições para este nível.'}</p>
          <p className="max-w-xs text-xs leading-relaxed text-muted">{lessons.length === 0 ? 'Quando o pack de lições estiver disponível, aparece aqui.' : 'Escolhe outro nível ou volta a ver o percurso completo.'}</p>
          {lessons.length > 0 && onRevealCurrent && (
            <button type="button" onClick={onRevealCurrent} className="btn-primary mt-1 !px-4 !py-2 text-xs">Ver todas as lições</button>
          )}
        </div>
      )}

      {currentId === null && units.length > 0 && (
        <div className="card mb-2 flex flex-wrap items-center gap-4 border-success/30 bg-success-soft !py-4" role="status">
          <Mascot className="h-16 w-16 shrink-0" mood="celebrate" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black text-success">Percurso completo!</p>
            <p className="text-xs leading-snug text-ink">Todas as lições deste percurso foram concluídas com base nos teus registos guardados.</p>
          </div>
          <Link href="/review" className="btn-ghost inline-flex min-h-[44px] shrink-0 items-center gap-1.5 !px-4 !py-2 text-xs">
            Ir para revisão <Navigation size={12} aria-hidden />
          </Link>
        </div>
      )}

      {currentId && !currentInFilter && onRevealCurrent && (
        <button
          type="button"
          onClick={() => { pendingRevealRef.current = true; onRevealCurrent(); }}
          className="btn-primary fixed bottom-24 right-4 z-40 inline-flex min-h-[44px] items-center gap-1.5 !px-4 !py-2 text-xs shadow-lift lg:bottom-8 lg:right-8"
        >
          <Navigation size={14} aria-hidden /> Mostrar a lição atual
        </button>
      )}

      {currentId && currentInFilter && !currentVisible && (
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
