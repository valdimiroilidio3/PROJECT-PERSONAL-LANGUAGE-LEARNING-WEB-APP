import { describe, expect, it } from 'vitest';
import {
  ONBOARDING_STEPS,
  canAdvance,
  defaultDraft,
  firstLessonFor,
  focusTipsFor,
  loadOnboardingDraft,
  ONBOARDING_DRAFT_KEY,
  parseOnboardingDraft,
  saveOnboardingDraft,
  toggleChallenge,
} from '../lib/onboarding';
import { writeKv } from '../lib/db';
import { lessonsFor } from '../lib/content';
import type { LanguageId } from '../lib/types';

describe('onboarding — lógica pura e tipos', () => {
  it('canAdvance bloqueia passos obrigatórios e libera os opcionais', () => {
    const draft = defaultDraft();
    expect(canAdvance('intro', draft)).toBe(true);
    expect(canAdvance('language', draft)).toBe(true); // inglês pré-selecionado
    expect(canAdvance('language', { ...draft, targetLanguage: 'xx' as LanguageId })).toBe(false);
    expect(canAdvance('language', { ...draft, targetLanguage: 'sv' as LanguageId })).toBe(true); // pack com conteúdo real
    expect(canAdvance('goal', draft)).toBe(false);
    expect(canAdvance('goal', { ...draft, goal: 'travel' })).toBe(true);
    expect(canAdvance('level', draft)).toBe(false);
    expect(canAdvance('level', { ...draft, level: 'elementary' })).toBe(true);
    // opcionais e ecrãs immersivos não exigem nada
    for (const step of ['source', 'challenges', 'daily', 'plan', 'prepare'] as const) {
      expect(canAdvance(step, draft), step).toBe(true);
    }
  });

  it('toggleChallenge adiciona, remove e ignora ids desconhecidos', () => {
    expect(toggleChallenge([], 'fear')).toEqual(['fear']);
    expect(toggleChallenge(['fear', 'time'], 'fear')).toEqual(['time']);
    expect(toggleChallenge(['fear'], 'bogus')).toEqual(['fear']);
  });

  it('firstLessonFor devolve a primeira lição real de cada pacote', () => {
    for (const id of ['en', 'es', 'nl', 'fr', 'de', 'it', 'sv', 'nb', 'javascript', 'python'] as LanguageId[]) {
      const first = firstLessonFor(id);
      const expected = lessonsFor(id)[0];
      expect(first.id).toBe(expected.id);
      expect(first.title).toBe(expected.title);
      expect(first.exercises).toBeGreaterThan(0);
    }
  });

  it('focusTipsFor reflete os desafios escolhidos (máx. 3) e ignora estranhos', () => {
    expect(focusTipsFor(['fear'])).toEqual([
      'Erros fazem parte do treino — cada tentativa conta como prática.',
    ]);
    expect(focusTipsFor(['a', 'fear', 'time', 'no-partner', 'bogus']).length).toBe(3);
    expect(focusTipsFor([])).toEqual([]);
  });

  it('parseOnboardingDraft aceita rascunhos válidos e rejeita corrompidos', () => {
    const valid = { ...defaultDraft(), step: 'level', targetLanguage: 'es', goal: 'work', dailyGoalMinutes: 15, challenges: ['fear', 'bogus', 'fear'] };
    const parsed = parseOnboardingDraft(valid);
    expect(parsed?.step).toBe('level');
    expect(parsed?.challenges).toEqual(['fear']);

    expect(parseOnboardingDraft(null)).toBeNull();
    expect(parseOnboardingDraft({})).toBeNull();
    expect(parseOnboardingDraft({ ...defaultDraft(), step: 'intro' })).not.toBeNull();
    expect(parseOnboardingDraft({ ...defaultDraft(), step: 'prepare', goal: 'travel', level: 'elementary' })).not.toBeNull();
    expect(parseOnboardingDraft({ ...defaultDraft(), step: 'welcome' })).toBeNull();
    expect(parseOnboardingDraft({ ...defaultDraft(), step: 'ready' })).toBeNull();
    expect(parseOnboardingDraft({ ...defaultDraft(), targetLanguage: 'xx' })).toBeNull();
    expect(parseOnboardingDraft({ ...defaultDraft(), goal: 'fluent' })).toBeNull();
    expect(parseOnboardingDraft({ ...defaultDraft(), dailyGoalMinutes: 7 })).toBeNull();
  });

  it('rascunho sobrevive a guardar/recarregar (IndexedDB local)', async () => {
    await writeKv(ONBOARDING_DRAFT_KEY, null);
    expect(await loadOnboardingDraft()).toBeNull();
    const draft = { ...defaultDraft(), step: 'challenges' as const, targetLanguage: 'fr' as const, goal: 'study' as const, level: 'intermediate' as const, challenges: ['speaking'] };
    await saveOnboardingDraft(draft);
    expect(await loadOnboardingDraft()).toEqual(draft);
    await writeKv(ONBOARDING_DRAFT_KEY, null);
    expect(await loadOnboardingDraft()).toBeNull();
  });

  it('sequência de passos esperada', () => {
    expect(ONBOARDING_STEPS).toEqual(['intro', 'language', 'goal', 'level', 'source', 'challenges', 'daily', 'plan', 'prepare']);
  });
});
