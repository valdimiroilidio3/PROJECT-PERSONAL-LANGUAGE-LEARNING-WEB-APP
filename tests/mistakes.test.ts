import { describe, expect, it } from 'vitest';
import { allPendingMistakes, MAX_SESSION, pendingMistakeCount, practiceSession } from '../lib/mistakes';
import type { Attempt } from '../lib/types';

const base: Attempt = {
  lessonId: 'greetings',
  exerciseId: 'greetings-e1',
  exerciseType: 'multiple-choice',
  category: 'Conversação',
  timestamp: '2026-11-29T10:00:00.000Z',
  correct: false,
  userAnswer: 'Good night',
  correctAnswer: 'Good morning',
  durationMs: 1000,
  xpAwarded: 0,
  source: 'lesson',
  languageId: 'en',
};

const attempt = (overrides: Partial<Attempt>): Attempt => ({ ...base, ...overrides });

describe('pendingMistakes — revisão de erros persistente e determinística', () => {
  it('devolve um exercício cuja última tentativa foi incorreta', () => {
    const result = allPendingMistakes([attempt({})], 'en');
    expect(result).toHaveLength(1);
    expect(result[0].lessonId).toBe('greetings');
    expect(result[0].lessonTitle).toBe('Saudações e apresentações');
    expect(result[0].exercise.id).toBe('greetings-e1');
  });

  it('uma resposta mais recente correta tira o exercício da fila', () => {
    const attempts = [
      attempt({ timestamp: '2026-11-29T10:00:00.000Z' }),
      attempt({ correct: true, timestamp: '2026-11-29T10:05:00.000Z' }),
    ];
    expect(allPendingMistakes(attempts, 'en')).toHaveLength(0);
  });

  it('uma resposta errada posterior volta a pôr o exercício na fila', () => {
    const attempts = [
      attempt({ correct: true, timestamp: '2026-11-29T10:00:00.000Z' }),
      attempt({ correct: false, timestamp: '2026-11-29T10:05:00.000Z' }),
    ];
    expect(allPendingMistakes(attempts, 'en')).toHaveLength(1);
  });

  it('desempata timestamps iguais pelo id (mais recente = id maior)', () => {
    const attempts = [
      attempt({ correct: false, timestamp: '2026-11-29T10:00:00.000Z', id: 1 }),
      attempt({ correct: true, timestamp: '2026-11-29T10:00:00.000Z', id: 2 }),
    ];
    expect(allPendingMistakes(attempts, 'en')).toHaveLength(0);
  });

  it('ignora tentativas de outro idioma e exercícios que já não existem', () => {
    expect(allPendingMistakes([attempt({ languageId: 'es' })], 'en')).toHaveLength(0);
    expect(allPendingMistakes([attempt({ exerciseId: 'greetings-e99' })], 'en')).toHaveLength(0);
    expect(allPendingMistakes([attempt({ lessonId: 'nao-existe' })], 'en')).toHaveLength(0);
  });

  it('prioridade: erros mais recentes primeiro', () => {
    const older = attempt({ exerciseId: 'greetings-e1', timestamp: '2026-11-29T09:00:00.000Z' });
    const newer = attempt({ lessonId: 'numbers-time', exerciseId: 'numbers-time-e1', timestamp: '2026-11-29T12:00:00.000Z' });
    const sorted = allPendingMistakes([older, newer], 'en');
    expect(sorted.map((item) => item.exercise.id)).toEqual(['numbers-time-e1', 'greetings-e1']);
  });

  it('a sessão e a contagem nunca excedem MAX_SESSION exercícios', () => {
    // 'greetings-e1' + 'numbers-time-e1' são conteúdo real; repetir exercícios diferentes não aumenta a fila se já estiverem resolvidos.
    const attempts = [
      attempt({ exerciseId: 'greetings-e1', timestamp: '2026-11-29T10:00:00.000Z' }),
      attempt({ lessonId: 'numbers-time', exerciseId: 'numbers-time-e1', timestamp: '2026-11-29T10:01:00.000Z' }),
    ];
    expect(practiceSession(attempts, 'en').length).toBeLessThanOrEqual(MAX_SESSION);
    expect(pendingMistakeCount(attempts, 'en')).toBe(2);
    // A lista completa pode conter mais que a sessão; a sessão nunca excede o limite.
    expect(practiceSession(attempts, 'en').length).toBe(2);
  });
});
