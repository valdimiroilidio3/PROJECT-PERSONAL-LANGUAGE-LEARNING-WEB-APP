/**
 * O que a UI anuncia como "recompensa máxima"/"XP possíveis" tem de ser o
 * máximo REAL que o motor consegue atribuir (primeira conclusão perfeita:
 * 10 + 10 + 5 = 25). O campo `lesson.xp` no conteúdo é decorativo e não é
 * usado para exibir prémios — este teste prende a exibição à regra.
 * O conteúdo NÃO é reescrito aqui por decisão de auditoria (VALIDATION_REPORT,
 * linha 52: pendente de aprovação do utilizador).
 */
import { describe, expect, it } from 'vitest';
import { calculateLessonXp, maxLessonXp } from '../lib/scoring';

describe('teto de XP anunciado na UI', () => {
  it('o máximo atingível pela regra atual é 25 XP', () => {
    expect(calculateLessonXp({ totalExercises: 7, correctCount: 7, firstCompletion: true })).toBe(25);
  });

  it('maxLessonXp() deriva da regra, nunca é hardcoded', () => {
    expect(maxLessonXp()).toBe(
      calculateLessonXp({ totalExercises: 1, correctCount: 1, firstCompletion: true }),
    );
    expect(maxLessonXp()).toBe(25);
  });

  it('uma conclusão perfeita repetida vale 0 — o teto só cobre a primeira', () => {
    expect(calculateLessonXp({ totalExercises: 7, correctCount: 7, firstCompletion: false })).toBe(0);
  });
});
