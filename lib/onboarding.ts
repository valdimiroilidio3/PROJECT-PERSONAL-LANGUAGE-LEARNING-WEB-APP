import { lessonsFor } from './content';
import { readKv, writeKv } from './db';
import type { LanguageId, LearnerGoal, LearnerLevel } from './types';

/** Passos do novo onboarding, pela ordem de apresentação. */
export const ONBOARDING_STEPS = ['welcome', 'language', 'goal', 'level', 'source', 'challenges', 'daily', 'plan', 'ready'] as const;
export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number];

export const ONBOARDING_DRAFT_KEY = 'onboarding-draft';

/** Línguas com conteúdo real já disponível. Nunca mostrar packs sem lições. */
export const ONBOARDING_PACKS: { id: LanguageId; label: string; emblem: string; group: 'natural' | 'code' }[] = [
  { id: 'en', label: 'Inglês', emblem: '🇬🇧', group: 'natural' },
  { id: 'es', label: 'Espanhol', emblem: '🇪🇸', group: 'natural' },
  { id: 'fr', label: 'Francês', emblem: '🇫🇷', group: 'natural' },
  { id: 'it', label: 'Italiano', emblem: '🇮🇹', group: 'natural' },
  { id: 'de', label: 'Alemão', emblem: '🇩🇪', group: 'natural' },
  { id: 'nl', label: 'Neerlandês', emblem: '🇳🇱', group: 'natural' },
  { id: 'javascript', label: 'JavaScript', emblem: '📜', group: 'code' },
  { id: 'python', label: 'Python', emblem: '🐍', group: 'code' },
];

export const GOAL_OPTIONS: { id: LearnerGoal; emblem: string; label: string }[] = [
  { id: 'travel', emblem: '✈️', label: 'Viajar pelo mundo' },
  { id: 'work', emblem: '💼', label: 'Conseguir melhores oportunidades' },
  { id: 'everyday', emblem: '💬', label: 'Comunicar no dia a dia' },
  { id: 'study', emblem: '🎓', label: 'Estudar e aprender mais' },
  { id: 'fluency', emblem: '❤️', label: 'Aprender por interesse pessoal' },
];

/** Mapeamento honesto: autoavaliação simples → modelo de níveis existente. */
export const LEVEL_OPTIONS: { id: LearnerLevel; emblem: string; label: string }[] = [
  { id: 'beginner', emblem: '🌱', label: 'Iniciante absoluto' },
  { id: 'elementary', emblem: '📗', label: 'Conheço algumas palavras' },
  { id: 'intermediate', emblem: '💬', label: 'Consigo formar frases simples' },
  { id: 'advanced', emblem: '🚀', label: 'Consigo conversar, mas quero melhorar' },
];

export const DAILY_OPTIONS: { value: 5 | 10 | 15 | 20; label: string; hint: string }[] = [
  { value: 5, label: '5 minutos', hint: 'começar devagar' },
  { value: 10, label: '10 minutos', hint: 'criar consistência' },
  { value: 15, label: '15 minutos', hint: 'avançar com regularidade' },
  { value: 20, label: '20 minutos', hint: 'praticar intensivamente' },
];

export const ONBOARDING_SOURCES = ['YouTube', 'TikTok', 'Pesquisa no Google', 'Amigos ou família', 'App Store', 'Redes sociais', 'Outros'] as const;

export const CHALLENGE_OPTIONS: { id: string; label: string }[] = [
  { id: 'speaking', label: '🗣️ Entendo, mas tenho dificuldade em falar' },
  { id: 'fear', label: '😰 Tenho medo de cometer erros' },
  { id: 'no-partner', label: '👥 Não tenho ninguém para praticar' },
  { id: 'forget', label: '🧠 Esqueço palavras quando falo' },
  { id: 'motivation', label: '🔥 Perco a motivação rapidamente' },
  { id: 'time', label: '⏰ Não tenho muito tempo para estudar' },
];

const CHALLENGE_TIPS: Record<string, string> = {
  speaking: 'Começa pelas situações de prática com frases curtas e úteis.',
  fear: 'Erros fazem parte do treino — cada tentativa conta como prática.',
  'no-partner': 'O tutor por voz pode ser o teu parceiro de conversa.',
  forget: 'A revisão espaçada devolve as palavras na hora certa.',
  motivation: 'Metas pequenas e sequência diária mantêm o ritmo.',
  time: 'Até 5 minutos por dia contam — a consistência ganha.',
};

export const GOAL_LABELS: Record<LearnerGoal, string> = Object.fromEntries(GOAL_OPTIONS.map((item) => [item.id, item.label])) as Record<LearnerGoal, string>;
export const LEVEL_LABELS: Record<LearnerLevel, string> = Object.fromEntries(LEVEL_OPTIONS.map((item) => [item.id, item.label])) as Record<LearnerLevel, string>;
export const PACK_LABELS: Record<string, string> = Object.fromEntries(ONBOARDING_PACKS.map((item) => [item.id, `${item.emblem} ${item.label}`]));

export interface OnboardingDraft {
  step: OnboardingStepId;
  targetLanguage: LanguageId;
  goal: LearnerGoal | null;
  level: LearnerLevel | null;
  source: string | null;
  challenges: string[];
  dailyGoalMinutes: 5 | 10 | 15 | 20;
}

export const defaultDraft = (): OnboardingDraft => ({
  step: 'welcome',
  targetLanguage: 'en',
  goal: null,
  level: null,
  source: null,
  challenges: [],
  dailyGoalMinutes: 10,
});

const STEP_IDS = new Set<string>(ONBOARDING_STEPS);
const PACK_IDS = new Set<string>(ONBOARDING_PACKS.map((item) => item.id));
const GOAL_IDS = new Set<string>(GOAL_OPTIONS.map((item) => item.id));
const LEVEL_IDS = new Set<string>(LEVEL_OPTIONS.map((item) => item.id));
const CHALLENGE_IDS = new Set<string>(CHALLENGE_OPTIONS.map((item) => item.id));

/** Valida um rascunho lido do armazenamento; devolve null se estiver corrompido. */
export function parseOnboardingDraft(raw: unknown): OnboardingDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (!STEP_IDS.has(String(value.step)) || !PACK_IDS.has(String(value.targetLanguage))) return null;
  const goal = value.goal == null ? null : GOAL_IDS.has(String(value.goal)) ? (value.goal as LearnerGoal) : undefined;
  const level = value.level == null ? null : LEVEL_IDS.has(String(value.level)) ? (value.level as LearnerLevel) : undefined;
  if (goal === undefined || level === undefined) return null;
  const source = value.source == null ? null : String(value.source);
  if (source !== null && source.length > 80) return null;
  const challenges = Array.isArray(value.challenges)
    ? [...new Set(value.challenges.map(String).filter((id) => CHALLENGE_IDS.has(id)))]
    : [];
  const daily = Number(value.dailyGoalMinutes);
  if (![5, 10, 15, 20].includes(daily)) return null;
  return {
    step: value.step as OnboardingStepId,
    targetLanguage: value.targetLanguage as LanguageId,
    goal,
    level,
    source,
    challenges,
    dailyGoalMinutes: daily as 5 | 10 | 15 | 20,
  };
}

export function canAdvance(step: OnboardingStepId, draft: OnboardingDraft): boolean {
  switch (step) {
    case 'welcome':
      return true;
    case 'language':
      return PACK_IDS.has(draft.targetLanguage);
    case 'goal':
      return draft.goal !== null;
    case 'level':
      return draft.level !== null;
    // fonte e desafios são opcionais
    default:
      return true;
  }
}

export function toggleChallenge(current: string[], id: string): string[] {
  if (!CHALLENGE_IDS.has(id)) return current;
  return current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
}

/** Primeira lição real do percurso escolhido — nunca um título inventado. */
export function firstLessonFor(languageId: LanguageId) {
  const lesson = lessonsFor(languageId)[0];
  return {
    id: lesson.id,
    title: lesson.title,
    objective: lesson.objective,
    minutes: lesson.minutes,
    exercises: lesson.exercises.length,
  };
}

/** Focos de estudo derivados dos desafios escolhidos (máximo 3). */
export function focusTipsFor(challenges: string[]): string[] {
  return challenges.map((id) => CHALLENGE_TIPS[id]).filter((tip): tip is string => Boolean(tip)).slice(0, 3);
}

export async function loadOnboardingDraft(): Promise<OnboardingDraft | null> {
  try {
    return parseOnboardingDraft(await readKv(ONBOARDING_DRAFT_KEY));
  } catch {
    return null;
  }
}

export async function saveOnboardingDraft(draft: OnboardingDraft): Promise<void> {
  await writeKv(ONBOARDING_DRAFT_KEY, draft);
}

export async function clearOnboardingDraft(): Promise<void> {
  await writeKv(ONBOARDING_DRAFT_KEY, null);
}
