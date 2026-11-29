import { lessonsFor } from './content';
import type { Attempt, Exercise, LanguageId } from './types';

/**
 * "Praticar os meus erros" — revisão de erros persistentes (MEGAPROMPT 3, FASE 6).
 *
 * Fonte única: as tentativas guardadas em IndexedDB/memória (`Attempt`).
 * Um exercício está PENDENTE quando a tentativa MAIS RECENTE sobre ele
 * (por lição + exercício, filtrando pelo idioma atual) foi incorreta.
 * Acertar numa sessão de prática faz, por consequência, o exercício sair da
 * lista na sessão seguinte — sem estado paralelo para manter em sincronia.
 *
 * Determinístico e testável (sem alegações de adaptatividade):
 *   - desempate por (timestamp, id) para ordenação estável;
 *   - a sessão mostra no máximo MAX_SESSION exercícios, os de erro mais recente primeiro;
 *   - exercícios cujo conteúdo já não existe são silenciosamente descartados
 *     (o conteúdo nunca é inventado).
 */

export const MAX_SESSION = 10;

export interface PendingMistake {
  lessonId: string;
  lessonTitle: string;
  exercise: Exercise;
  /** Timestamp da tentativa mais recente (que foi incorreta). */
  lastErroredAt: string;
}

const attemptKey = (attempt: Attempt): string => `${attempt.lessonId} ${attempt.exerciseId}`;

/** Todos os exercícios pendentes (sem limite), ordenados dos erros mais recentes para os mais antigos. */
export function allPendingMistakes(attempts: readonly Attempt[], languageId: LanguageId): PendingMistake[] {
  const byLesson = new Map(lessonsFor(languageId).map((lesson) => [lesson.id, lesson]));
  const latest = new Map<string, Attempt>();

  for (const attempt of attempts) {
    if (attempt.languageId && attempt.languageId !== languageId) continue;
    const key = attemptKey(attempt);
    const previous = latest.get(key);
    const isNewer =
      !previous
      || attempt.timestamp > previous.timestamp
      || (attempt.timestamp === previous.timestamp && (attempt.id ?? 0) >= (previous.id ?? 0));
    if (isNewer) latest.set(key, attempt);
  }

  const pending: PendingMistake[] = [];
  for (const attempt of latest.values()) {
    if (attempt.correct) continue;
    const lesson = byLesson.get(attempt.lessonId);
    const exercise = lesson?.exercises.find((item) => item.id === attempt.exerciseId);
    if (!lesson || !exercise) continue; // conteúdo já não existe — descartado, nunca inventado
    pending.push({
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      exercise,
      lastErroredAt: attempt.timestamp,
    });
  }

  pending.sort(
    (a, b) => b.lastErroredAt.localeCompare(a.lastErroredAt)
      || a.lessonId.localeCompare(b.lessonId)
      || a.exercise.id.localeCompare(b.exercise.id),
  );
  return pending;
}

/** A sessão de prática: os MAX_SESSION erros mais recentes (determinístico). */
export function practiceSession(attempts: readonly Attempt[], languageId: LanguageId): PendingMistake[] {
  return allPendingMistakes(attempts, languageId).slice(0, MAX_SESSION);
}

/** Nº total de exercícios pendentes (para cartões de entrada na UI). */
export function pendingMistakeCount(attempts: readonly Attempt[], languageId: LanguageId): number {
  return allPendingMistakes(attempts, languageId).length;
}
