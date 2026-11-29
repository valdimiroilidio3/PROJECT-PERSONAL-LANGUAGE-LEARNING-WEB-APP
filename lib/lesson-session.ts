import { deleteRecord, getAll, readKv, writeKv } from './db';

/**
 * Recuperação de sessão de lição.
 *
 * A sessão é guardada na KV do IndexedDB (o mesmo armazenamento do perfil e do sync),
 * com uma chave por lição. Guarda apenas o mínimo necessário para retomar:
 *   - o índice do próximo exercício (as questões são respondidas em ordem);
 *   - as respostas já confirmadas (exercícioId → certo/errado);
 *   - os erros confirmados (para reconstruir a revisão final).
 *
 * XP e conclusões NUNCA fazem parte deste snapshot — dependem exclusivamente
 * de `completeLesson`, que já impede duplicados. Um resumo reaberto após a
 * persistência continua a recusar XP repetido.
 *
 * Invariante forte: `index === Object.keys(results).length` (respostas em ordem).
 * Qualquer violação, dado em falta ou incompatível → a sessão é descartada e
 * apagada, sem bloquear a lição.
 */

export const LESSON_SESSION_PREFIX = 'lesson-session:';
export const LESSON_SESSION_VERSION = 1;
/** Acima disto a sessão é considerada abandonada (não vale a restauração). */
export const LESSON_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export interface LessonSessionWrongAnswer {
  exerciseId: string;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
}

export interface LessonSessionSnapshot {
  version: number;
  lessonId: string;
  /** Índice do PRÓXIMO exercício por responder. */
  index: number;
  results: Record<string, boolean>;
  wrongAnswers: LessonSessionWrongAnswer[];
  savedAt: string;
}

export const sessionKeyFor = (lessonId: string): string => `${LESSON_SESSION_PREFIX}${lessonId}`;

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

/** Valida um candidato desconhecido contra a lição atual. Nunca lança. */
export function parseLessonSession(
  candidate: unknown,
  lesson: { id: string; exercises: ReadonlyArray<{ id: string }> },
  now: number = Date.now(),
): LessonSessionSnapshot | null {
  if (!isPlainObject(candidate)) return null;
  if (candidate.version !== LESSON_SESSION_VERSION) return null;
  if (candidate.lessonId !== lesson.id) return null;

  const { index, results, wrongAnswers, savedAt } = candidate;

  if (typeof index !== 'number' || !Number.isInteger(index)) return null;
  const exerciseIds = new Set(lesson.exercises.map((item) => item.id));
  if (index < 0 || index > lesson.exercises.length) return null;

  if (!isPlainObject(results)) return null;
  for (const [key, value] of Object.entries(results)) {
    if (!exerciseIds.has(key) || typeof value !== 'boolean') return null;
  }
  // Invariante: respostas em ordem → o número de confirmadas é o índice atual.
  if (Object.keys(results).length !== index) return null;

  if (!Array.isArray(wrongAnswers)) return null;
  for (const entry of wrongAnswers) {
    if (!isPlainObject(entry)) return null;
    if (!isNonEmptyString(entry.exerciseId) || !exerciseIds.has(entry.exerciseId)) return null;
    if (!isNonEmptyString(entry.correctAnswer)) return null;
    if (typeof entry.prompt !== 'string' || typeof entry.userAnswer !== 'string' || typeof entry.explanation !== 'string') return null;
    // O erro só faz sentido se o exercício foi mesmo respondido errado.
    if (results[entry.exerciseId] !== false) return null;
  }
  if (new Set(wrongAnswers.map((entry) => entry.exerciseId)).size !== wrongAnswers.length) return null;

  if (typeof savedAt !== 'string') return null;
  const saved = Date.parse(savedAt);
  if (!Number.isFinite(saved)) return null;
  if (now - saved > LESSON_SESSION_TTL_MS || saved - now > 5 * 60 * 1000) return null;

  return {
    version: LESSON_SESSION_VERSION,
    lessonId: lesson.id,
    index,
    results: results as Record<string, boolean>,
    wrongAnswers: wrongAnswers as unknown as LessonSessionWrongAnswer[],
    savedAt,
  };
}

/** Carrega e valida a sessão; em dúvida, devolve null e apaga o registo. */
export async function loadLessonSession(
  lesson: { id: string; exercises: ReadonlyArray<{ id: string }> },
): Promise<LessonSessionSnapshot | null> {
  try {
    const raw = await readKv<unknown>(sessionKeyFor(lesson.id));
    if (raw === undefined) return null;
    const parsed = parseLessonSession(raw, lesson);
    if (!parsed) {
      await deleteRecord('kv', sessionKeyFor(lesson.id)).catch(() => undefined);
      return null;
    }
    return parsed;
  } catch {
    // Falha de leitura nunca bloqueia a lição nem prova que há sessão válida.
    return null;
  }
}

/** Guarda a sessão; nunca lança — devolve false se não for possível. */
export async function saveLessonSession(snapshot: LessonSessionSnapshot): Promise<boolean> {
  try {
    await writeKv(sessionKeyFor(snapshot.lessonId), snapshot);
    return true;
  } catch {
    return false;
  }
}

/** Apaga a sessão (conclusão, recomeço manual ou dados inválidos). */
export async function clearLessonSession(lessonId: string): Promise<void> {
  await deleteRecord('kv', sessionKeyFor(lessonId)).catch(() => undefined);
}

/** Todas as chaves de sessão atualmente guardadas (para "preservar em sync/backup"). */
export async function listSessionKeys(): Promise<string[]> {
  try {
    const records = await getAll<{ key: string }>('kv');
    return records.map((record) => record.key).filter((key) => key.startsWith(LESSON_SESSION_PREFIX));
  } catch {
    return [];
  }
}
