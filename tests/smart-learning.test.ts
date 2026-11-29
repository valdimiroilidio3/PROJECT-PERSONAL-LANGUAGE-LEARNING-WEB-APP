import { describe, expect, it } from 'vitest';
import { deriveAnalytics, deriveErrorProfile } from '../lib/analytics';
import { lessons } from '../lib/content';
import { getLearningPlan } from '../lib/recommendations';
import { answersMatch, buildReviewCards, normalizeAnswer } from '../lib/review-game';
import {
  buildReviewSession,
  eligibleReviewCount,
  masteryStatus,
  wordStatus,
} from '../lib/srs';
import { createVocabularyItem } from '../lib/vocabulary';
import type { Attempt, Profile, VocabularyItem } from '../lib/types';

const NOW = new Date('2026-11-26T12:00:00.000Z');
const PAST = new Date('2026-01-01T00:00:00.000Z');
const FUTURE = new Date('2027-06-01T00:00:00.000Z');

const seed = createVocabularyItem(
  { term: 'base', translation: 'base', example: '', context: 'Vocabulário' },
  { source: 'manual', languageId: 'en', now: PAST },
);
const mk = (overrides: Partial<VocabularyItem>): VocabularyItem => ({
  ...seed,
  ...overrides,
  id: overrides.id ?? `word-${Math.random().toString(36).slice(2, 8)}`,
});

const profile: Profile = {
  onboarded: true,
  nativeLanguage: 'pt',
  targetLanguage: 'en',
  level: 'beginner',
  goal: 'everyday',
  dailyGoalMinutes: 10,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const attempt = (overrides: Partial<Attempt> = {}): Attempt => ({
  lessonId: 'greetings',
  exerciseId: 'greetings-e1',
  exerciseType: 'word-order',
  category: 'Conversação',
  timestamp: '2026-01-01T10:00:00.000Z',
  correct: false,
  userAnswer: 'x',
  correctAnswer: 'y',
  durationMs: 4000,
  xpAwarded: 0,
  source: 'lesson',
  ...overrides,
});

function planInput(attempts: Attempt[], vocabulary: VocabularyItem[], dailyGoalMinutes: Profile['dailyGoalMinutes'] = 10) {
  return {
    analytics: deriveAnalytics([], attempts, vocabulary, NOW),
    profile: { ...profile, dailyGoalMinutes },
    lessons,
    completions: [],
    attempts,
    vocabulary,
    now: NOW,
  };
}

describe('wordStatus — classificação por evidência', () => {
  it('sem qualquer tentativa fica Nova (nunca presume domínio)', () => {
    expect(wordStatus(mk({ id: 'a', nextReviewAt: FUTURE.toISOString() }), NOW)).toBe('new');
  });

  it('uma palavra dominada mas atrasada pede revisão (A rever)', () => {
    const item = mk({ id: 'b', correctCount: 5, familiarity: 6, nextReviewAt: PAST.toISOString() });
    expect(wordStatus(item, NOW)).toBe('review');
  });

  it('piores provas recentes (again/hard) → A consolidar', () => {
    const item = mk({
      id: 'c',
      correctCount: 4,
      incorrectCount: 2,
      familiarity: 2,
      nextReviewAt: FUTURE.toISOString(),
      history: [
        { timestamp: '2026-11-20T10:00:00.000Z', quality: 'good', familiarityAfter: 1, intervalDays: 2 },
        { timestamp: '2026-11-25T10:00:00.000Z', quality: 'hard', familiarityAfter: 1, intervalDays: 4 },
      ],
    });
    expect(wordStatus(item, NOW)).toBe('consolidating');
  });

  it('mais erros do que acertos → A consolidar mesmo sem histórico detalhado', () => {
    const item = mk({ id: 'd', correctCount: 1, incorrectCount: 2, familiarity: 0, nextReviewAt: FUTURE.toISOString() });
    expect(wordStatus(item, NOW)).toBe('consolidating');
  });

  it('≥3 acertos sem erros → Dominada', () => {
    const item = mk({ id: 'e', correctCount: 3, incorrectCount: 0, familiarity: 2, nextReviewAt: FUTURE.toISOString() });
    expect(wordStatus(item, NOW)).toBe('mastered');
  });

  it('uma única resposta certa NÃO basta para Dominada', () => {
    const item = mk({ id: 'f', correctCount: 1, incorrectCount: 0, familiarity: 1, nextReviewAt: FUTURE.toISOString() });
    expect(wordStatus(item, NOW)).toBe('learning');
  });

  it('dados incompletos (sem history) não rebentam nem inventam domínio', () => {
    const item = mk({ id: 'g', correctCount: 0, incorrectCount: 0, history: undefined, nextReviewAt: FUTURE.toISOString() });
    expect(wordStatus(item, NOW)).toBe('new');
    expect(masteryStatus(item)).toBe('new'); // compatibilidade histórica
  });
});

describe('buildReviewSession — seleção determinística', () => {
  const overdueWrong = mk({ id: 'overdue-wrong', incorrectCount: 2, nextReviewAt: PAST.toISOString() });
  const fresh = mk({ id: 'fresh', nextReviewAt: NOW.toISOString() });
  const mastered = mk({ id: 'mastered', correctCount: 5, familiarity: 6, nextReviewAt: FUTURE.toISOString() });

  it('nunca devolve duplicadas na mesma sessão', () => {
    const session = buildReviewSession([fresh, fresh, overdueWrong, overdueWrong], { limit: 10, now: NOW });
    expect(new Set(session.map((item) => item.id)).size).toBe(session.length);
    expect(session).toHaveLength(2);
  });

  it('prioriza atrasadas com erros antes de palavras novas', () => {
    const session = buildReviewSession([fresh, overdueWrong], { limit: 1, now: NOW });
    expect(session[0].id).toBe('overdue-wrong');
  });

  it('respeita o tamanho pedido', () => {
    const items = Array.from({ length: 8 }, (_, index) => mk({ id: `w-${index}`, nextReviewAt: PAST.toISOString() }));
    expect(buildReviewSession(items, { limit: 5, now: NOW })).toHaveLength(5);
    expect(buildReviewSession(items, { limit: 15, now: NOW })).toHaveLength(8);
  });

  it('dominadas fora da elegibilidade dão lugar; com só dominadas, ainda devolve cartas', () => {
    expect(eligibleReviewCount([mastered], NOW)).toBe(1); // degrada em vez de sessão vazia
    const session = buildReviewSession([mastered, fresh], { limit: 5, now: NOW });
    expect(session.map((item) => item.id)).toContain('fresh');
  });

  it('lista vazia → lista vazia', () => {
    expect(buildReviewSession([], { limit: 5, now: NOW })).toEqual([]);
  });
});

describe('respostas escritas', () => {
  it('ignora maiúsculas, acentos e espaços extra', () => {
    expect(normalizeAnswer('  MaÇÃ  ')).toBe('maca');
    expect(answersMatch('maca', 'Maçã')).toBe(true);
  });

  it('aceita variantes separadas por ; / |', () => {
    expect(answersMatch('hi', 'hello; hi')).toBe(true);
    expect(answersMatch('salut', 'oi/olá')).toBe(false);
    expect(answersMatch('olá', 'oi/olá')).toBe(true);
  });

  it('resposta vazia nunca é aceite', () => {
    expect(answersMatch('   ', 'olá')).toBe(false);
  });
});

describe('buildReviewCards — variedade sem fallback silencioso', () => {
  it('com uma única palavra força escrita livre (sem opções inventadas)', () => {
    const item = mk({ id: 'solo' });
    const [card] = buildReviewCards([item], [item], { speech: true, rng: () => 0.5 });
    expect(card.type).toBe('recall');
    expect(card.options).toHaveLength(0);
  });

  it('com caderno suficiente gera múltipla escolha com 4 opções e a correta incluída', () => {
    const pool = Array.from({ length: 6 }, (_, index) => mk({ id: `p-${index}`, translation: `tradução-${index}` }));
    const cards = buildReviewCards(pool.slice(0, 4), pool, { speech: false, rng: () => 0.3 });
    for (const card of cards) {
      if (card.options.length > 0) {
        expect(card.options).toHaveLength(4);
        expect(card.options).toContain(card.correctOption);
      }
    }
  });

  it('listening só entra quando a língua tem fala', () => {
    const pool = Array.from({ length: 8 }, (_, index) => mk({ id: `q-${index}`, translation: `t-${index}` }));
    const withSpeech = buildReviewCards(pool, pool, { speech: true, rng: () => 0.9 }).map((card) => card.type);
    const withoutSpeech = buildReviewCards(pool, pool, { speech: false, rng: () => 0.9 }).map((card) => card.type);
    expect(withSpeech).toContain('listening');
    expect(withoutSpeech).not.toContain('listening');
  });
});

describe('deriveErrorProfile — só com evidência suficiente', () => {
  const wordOrderFailures = [
    attempt({ exerciseId: 'w1', category: 'Conversação', correctAnswer: 'a1' }),
    attempt({ exerciseId: 'w2', category: 'Gramática', correctAnswer: 'a2' }),
    attempt({ exerciseId: 'w3', category: 'Pronúncia', correctAnswer: 'a3' }),
  ];

  it('exige pelo menos 3 respostas do tipo', () => {
    const few = deriveErrorProfile(wordOrderFailures.slice(0, 2));
    expect(few.buckets).toHaveLength(0);
    expect(few.weakest).toBeNull();
  });

  it('deteta a dificuldade dominante com dados reais', () => {
    const profileData = deriveErrorProfile(wordOrderFailures);
    expect(profileData.weakest?.bucket).toBe('word-order');
    expect(profileData.weakest?.recommendation).toContain('ordem das palavras');
  });

  it('buckets fortes não são assinalados como dificuldade', () => {
    const successes = wordOrderFailures.map((item) => ({ ...item, correct: true }));
    const profileData = deriveErrorProfile(successes);
    expect(profileData.weakest).toBeNull();
  });
});

describe('plano de aprendizagem — caminho obrigatório + alternativas', () => {
  it('com ≥5 atrasadas, a revisão vira prioridade MAS a lição seguinte continua visível', () => {
    const overdueWords = Array.from({ length: 5 }, (_, index) => mk({ id: `due-${index}`, nextReviewAt: PAST.toISOString() }));
    const plan = getLearningPlan(planInput([], overdueWords));
    expect(plan.primary.id).toBe('review');
    expect(plan.lesson).not.toBeNull(); // a revisão nunca esconde o currículo
    expect(plan.lesson?.href).toBe('/lesson/greetings');
    expect(plan.review).not.toBeNull();
  });

  it('sem palavras pendentes, a lição é a prioridade', () => {
    const plan = getLearningPlan(planInput([], []));
    expect(plan.primary.id).toBe('lesson');
    expect(plan.review).toBeNull();
  });

  it('dificuldade por tipo de exercício (sem erros repetidos exatos) alimenta "Consolidar"', () => {
    const attempts = [
      attempt({ exerciseId: 'w1', category: 'Conversação', correctAnswer: 'a1' }),
      attempt({ exerciseId: 'w2', category: 'Gramática', correctAnswer: 'a2' }),
      attempt({ exerciseId: 'w3', category: 'Pronúncia', correctAnswer: 'a3' }),
    ];
    const plan = getLearningPlan(planInput(attempts, []));
    expect(plan.difficulty?.id).toBe('weak-skill');
    expect(plan.difficulty?.title).toBe('Consolidar ordem das palavras');
    expect(plan.difficulty?.href).toBe('/review');
    // ...e o caminho continua presente como alternativa
    expect(plan.lesson?.href).toBe('/lesson/greetings');
  });

  it('meta diária de 5 minutos ou menos sugere a sessão curta de revisão', () => {
    const oneDue = [mk({ id: 'due-short', nextReviewAt: PAST.toISOString() })];
    const plan = getLearningPlan(planInput([], oneDue, 5));
    expect(plan.primary.id).toBe('review');
    expect(plan.lesson).not.toBeNull();
  });

  it('sem qualquer evidência, o caminho curricular é a prioridade', () => {
    const plan = getLearningPlan(planInput([], []));
    expect(plan.difficulty).toBeNull();
    expect(plan.lesson).not.toBeNull();
  });
});
