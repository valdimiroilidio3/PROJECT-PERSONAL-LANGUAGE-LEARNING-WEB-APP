import type { Lesson, LessonCompletion, LessonLevel } from './types';
import { maxLessonXp } from './scoring';

/**
 * Learning-journey model derived from the real curriculum.
 * Hierarchy: COURSE → UNIT (course level) → PART (deterministic chunk of ≤5
 * lessons, labelled "Parte N") → LESSON (or CHECKPOINT, i.e. an exam-prep
 * lesson that verifies readiness). Nothing is fabricated: every node maps to
 * an actual persisted lesson.
 */

export const SECTION_SIZE = 5;

/** Categories used by the exam-prep lessons across all packs (real content). */
export const CHECKPOINT_CATEGORIES = new Set(['Exames', 'Exámenes', 'Examens', 'Prüfungen', 'Esami', 'Provas']);

export type JourneyNodeState = 'completed' | 'current' | 'available' | 'locked';
export type JourneyNodeKind = 'lesson' | 'checkpoint';

export interface JourneyNode {
  lesson: Lesson;
  kind: JourneyNodeKind;
  /** Position in the full course order (0-based). Deterministic across renders. */
  index: number;
}

export interface JourneySection {
  id: string;
  /** "Parte 1", "Parte 2"… — a deterministic chunk of the unit. */
  label: string;
  nodes: JourneyNode[];
}

export type UnitAccent = 'sun' | 'sky' | 'lilac';

export interface JourneyUnit {
  /** Unique per unit within a build (level may repeat, e.g. trailing checkpoint unit). */
  id: string;
  level: LessonLevel;
  /** True when every lesson in the unit is a checkpoint/exam-prep node. */
  onlyCheckpoints: boolean;
  title: string;
  description: string;
  accent: UnitAccent;
  sections: JourneySection[];
  lessons: Lesson[];
  xpTotal: number;
}

const unitMeta: Record<LessonLevel, { title: string; description: string; accent: UnitAccent }> = {
  A1: { title: 'A1 · Bases', description: 'Comunicar no dia a dia: cumprimentos, comida, compras, cidade e viagens.', accent: 'sun' },
  A2: { title: 'A2 · Elementar', description: 'Contar histórias no passado, falar do futuro, saúde e trabalho.', accent: 'sky' },
  B1: { title: 'B1 · Intermédio', description: 'Opinar e argumentar com segurança sobre temas do mundo real.', accent: 'lilac' },
  L1: { title: 'Iniciação', description: 'A sintaxe fundamental e os primeiros programas.', accent: 'sun' },
  L2: { title: 'Intermédio', description: 'Funções, estruturas de dados e lógica de controlo.', accent: 'sky' },
  L3: { title: 'Avançado', description: 'Provas de consolidação para fechares o pack com confiança.', accent: 'lilac' },
};

export function isCheckpoint(lesson: Lesson): boolean {
  return CHECKPOINT_CATEGORIES.has(lesson.category) || /simulado/i.test(lesson.title);
}

export function buildJourney(lessons: Lesson[]): JourneyUnit[] {
  // Units are maximal runs of the same level, preserving the curriculum order
  // exactly — unlock rules and the visual path can never disagree.
  // A pack whose exam-prep lesson sits at the end forms its own final
  // checkpoint unit (e.g. English: A1 → A2 → B1 → Provas e checkpoints).
  const units: JourneyUnit[] = [];
  let index = 0;
  while (index < lessons.length) {
    const level = lessons[index].level;
    let end = index;
    while (end < lessons.length && lessons[end].level === level) end += 1;
    const unitLessons = lessons.slice(index, end);
    const allCheckpoints = unitLessons.every(isCheckpoint);
    const meta = unitMeta[level];
    const display = allCheckpoints
      ? { title: 'Provas e checkpoints', description: 'Provas para aferires o que já dominas — desbloqueadas a seguir às lições anteriores.', accent: 'lilac' as UnitAccent }
      : meta;
    const sections: JourneySection[] = [];
    for (let start = 0; start < unitLessons.length; start += SECTION_SIZE) {
      const chunk = unitLessons.slice(start, start + SECTION_SIZE);
      sections.push({
        id: `${level}-${units.length + 1}-parte-${sections.length + 1}`,
        label: `Parte ${sections.length + 1}`,
        nodes: chunk.map((lesson, offset) => ({
          lesson,
          kind: isCheckpoint(lesson) ? 'checkpoint' : 'lesson',
          index: index + start + offset,
        })),
      });
    }
    units.push({
      id: `${level}-${units.length + 1}`,
      level,
      onlyCheckpoints: allCheckpoints,
      title: display.title,
      description: display.description,
      accent: display.accent,
      sections,
      lessons: unitLessons,
      xpTotal: unitLessons.reduce((sum) => sum + maxLessonXp(), 0),
    });
    index = end;
  }
  return units;
}

/**
 * Deterministic winding offset in [-1, 1]. Pure sine of the node index —
 * the same lesson always lands in the same horizontal position.
 */
export function offsetFor(index: number): number {
  return Number(Math.sin(index * 1.15).toFixed(4));
}

export function unitProgress(unit: JourneyUnit, completedIds: ReadonlySet<string>): { completed: number; total: number; percent: number } {
  const total = unit.lessons.length;
  const completed = unit.lessons.filter((lesson) => completedIds.has(lesson.id)).length;
  return { completed, total, percent: total > 0 ? Math.round((completed / total) * 100) : 0 };
}

export function completionIdSet(completions: LessonCompletion[]): Set<string> {
  return new Set(completions.map((item) => item.lessonId));
}

/**
 * Filtra as conclusões para as lições do pack visível.
 * A identidade de uma conclusão é (idioma, lição); os packs são monolíngues,
 * por isso uma conclusão só conta para este pack se (a) a lição pertence ao
 * pack e (b) o idioma da conclusão coincide (em falta, assume-se 'en', como
 * no resto da app). Conclusões de outros idiomas nunca podem
 * inflar nem desbloquear caminho nenhum.
 */
export function packCompletions(completions: LessonCompletion[], lessons: Lesson[]): LessonCompletion[] {
  const packIds = new Set(lessons.map((lesson) => lesson.id));
  const packLanguage = lessons[0]?.languageId ?? 'en';
  return completions.filter(
    (item) => packIds.has(item.lessonId) && (item.languageId ?? 'en') === packLanguage,
  );
}

/**
 * Node state for the path. Unlock follows the same index-on-full-curriculum
 * rule as `isLessonUnlocked` — kept identical on purpose (single source of truth).
 */
export function nodeState(
  lesson: Lesson,
  lessons: Lesson[],
  completedIds: ReadonlySet<string>,
  currentLessonId: string | null,
): JourneyNodeState {
  if (completedIds.has(lesson.id)) return 'completed';
  const index = lessons.findIndex((item) => item.id === lesson.id);
  const unlocked = index <= 0 || completedIds.has(lessons[index - 1].id);
  if (!unlocked) return 'locked';
  if (lesson.id === currentLessonId) return 'current';
  return 'available';
}

/**
 * Estrelas (0–3) a partir de desempenho real persistido.
 * 0/0 exercícios → 0 estrelas. Limiares: ≥40% 1 estrela, ≥70% 2 estrelas, ≥90% 3 estrelas.
 */
export function starsFor(correctCount: number, totalExercises: number): number {
  if (totalExercises <= 0) return 0;
  const ratio = correctCount / totalExercises;
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.7) return 2;
  if (ratio >= 0.4) return 1;
  return 0;
}

/* ------------------------------------------------------------------ */
/* Rota contínua do percurso (medição real + curva suave)              */
/* ------------------------------------------------------------------ */

export interface RoutePoint {
  x: number;
  y: number;
  /** true quando o nó correspondente já tem conclusão persistida. */
  done: boolean;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Converte pontos medidos (centro do círculo de cada nó, relativos ao
 * contentor do percurso) numa curva cúbica suave (Catmull-Rom → Bézier).
 *
 * Propriedade importante: a curva PASSA exatamente por todos os pontos —
 * a rota nunca "desliga" dos nós, ao contrário de uma onda decorativa
 * fixa que pode desalinhar com o número real de lições ou com a
 * largura do ecrã. Devolve string vazia para menos de 2 pontos.
 */
export function buildSmoothPath(points: readonly RoutePoint[]): string {
  if (points.length < 2) return '';
  const first = points[0];
  let d = `M ${round1(first.x)} ${round1(first.y)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${round1(c1x)} ${round1(c1y)}, ${round1(c2x)} ${round1(c2y)}, ${round1(p2.x)} ${round1(p2.y)}`;
  }
  return d;
}

/**
 * Índice do último ponto da parte "percorrida" da rota: cobre todos os
 * nós concluídos E estende-se até ao primeiro nó ainda não concluído —
 * a linha alcança visualmente a lição atual. Se estiver tudo concluído,
 * devolve o último índice.
 */
export function walkedRouteEnd(points: readonly RoutePoint[]): number {
  if (points.length === 0) return -1;
  const firstOpen = points.findIndex((point) => !point.done);
  if (firstOpen === -1) return points.length - 1;
  // Sem nós concluídos: a rota começa no primeiro nó — mostrar apenas o
  // traço base (não "falso progresso" na linha).
  if (firstOpen === 0) return 0;
  return firstOpen;
}


/* ------------------------------------------------------------------ */
/* Estado da unidade (para o mapa no painel) — derivado, nunca guardado */
/* ------------------------------------------------------------------ */

export type JourneyUnitState = 'completed' | 'current' | 'available' | 'locked';

/**
 * Estado real de uma unidade. Derivação pura a partir das conclusões
 * guardadas — uma unidade nunca é "desbloqueada" na interface sem a
 * lógica de sequência permitir:
 *  - Concluída: todas as lições da unidade têm conclusão persistida.
 *  - Bloqueada: a primeira lição ainda não está desbloqueada pela ordem do currículo.
 *  - Em curso: há progresso dentro dela (lição concluída ou lição atual).
 *  - Disponível: desbloqueada, ainda sem progresso.
 */
export function unitState(
  unit: JourneyUnit,
  lessons: Lesson[],
  completedIds: ReadonlySet<string>,
): JourneyUnitState {
  if (unit.lessons.length > 0 && unit.lessons.every((lesson) => completedIds.has(lesson.id))) return 'completed';
  const first = unit.lessons[0];
  const firstIndex = lessons.findIndex((item) => item.id === first?.id);
  const firstUnlocked = unit.lessons.some((lesson) => completedIds.has(lesson.id))
    || (first != null && (firstIndex <= 0 || completedIds.has(lessons[firstIndex - 1].id)));
  if (!firstUnlocked) return 'locked';
  // "Em curso" exige progresso real — a lição recomendada ainda não é progresso.
  const hasProgress = unit.lessons.some((lesson) => completedIds.has(lesson.id));
  return hasProgress ? 'current' : 'available';
}

/** Minutos totais da unidade, somados a partir dos dados reais das lições. */
export function unitMinutes(unit: JourneyUnit): number {
  return unit.lessons.reduce((sum, lesson) => sum + (Number.isFinite(lesson.minutes) ? lesson.minutes : 0), 0);
}

/** Primeira lição da unidade que está desbloqueada e por concluir (para o CTA). */
export function nextLessonInUnit(
  unit: JourneyUnit,
  lessons: Lesson[],
  completedIds: ReadonlySet<string>,
): Lesson | null {
  for (const lesson of unit.lessons) {
    if (completedIds.has(lesson.id)) continue;
    const index = lessons.findIndex((item) => item.id === lesson.id);
    const unlocked = index <= 0 || completedIds.has(lessons[index - 1].id);
    if (unlocked) return lesson;
  }
  return null;
}
