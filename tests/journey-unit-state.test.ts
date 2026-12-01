import { describe, expect, it } from 'vitest';
import { buildJourney, nextLessonInUnit, unitMinutes, unitProgress, unitState } from '../lib/journey';
import { lessonsFor } from '../lib/content';
import type { LessonCompletion } from '../lib/types';

const lessons = lessonsFor('en');
const journey = buildJourney(lessons);
const a1 = journey[0];
const completion = (lessonId: string): LessonCompletion => ({
  languageId: 'en',
  lessonId,
  completedAt: '2026-11-20T10:00:00.000Z',
  correctCount: 7,
  totalExercises: 7,
  xpAwarded: 25,
  durationMs: 60_000,
  mistakes: [],
});
const completionsOf = (...ids: string[]) => ids.map(completion);
const idsOf = (items: LessonCompletion[]) => new Set(items.map((item) => item.lessonId));

describe('unitState — estados reais das unidades', () => {
  it('sem progresso: primeira unidade disponível, restantes bloqueadas', () => {
    const completedIds = new Set<string>();
    expect(unitState(journey[0], lessons, completedIds)).toBe('available');
    for (const unit of journey.slice(1)) {
      expect(unitState(unit, lessons, completedIds)).toBe('locked');
    }
  });

  it('unidade com algumas lições concluídas: em curso', () => {
    const completedIds = idsOf(completionsOf('greetings'));
    expect(unitState(a1, lessons, completedIds)).toBe('current');
    // a unidade seguinte continua bloqueada — nunca se desbloqueia por aparência
    expect(unitState(journey[1], lessons, completedIds)).toBe('locked');
  });

  it('unidade completa: concluída, com progresso máximo', () => {
    const completedIds = idsOf(completionsOf(...a1.lessons.map((lesson) => lesson.id)));
    expect(unitState(a1, lessons, completedIds)).toBe('completed');
    expect(unitProgress(a1, completedIds).percent).toBe(100);
    // a unidade seguinte passa a disponível (desbloqueada pela ordem do currículo)
    expect(unitState(journey[1], lessons, completedIds)).toBe('available');
  });

  it('sequência pedagógica respeitada: uma lição concluída na unidade seguinte abre-a, não a anterior', () => {
    const a2 = journey[1];
    const ids = idsOf(completionsOf(...a1.lessons.map((lesson) => lesson.id), a2.lessons[0].id));
    expect(unitState(a2, lessons, ids)).toBe('current');
  });
});

describe('nextLessonInUnit / unitMinutes — CTA e dados', () => {
  it('devolve a primeira lição desbloqueada por concluir', () => {
    const completedIds = idsOf(completionsOf('greetings'));
    expect(nextLessonInUnit(a1, lessons, completedIds)?.id).toBe('numbers-time');
  });

  it('devolve null quando a unidade está concluída', () => {
    const completedIds = idsOf(completionsOf(...a1.lessons.map((lesson) => lesson.id)));
    expect(nextLessonInUnit(a1, lessons, completedIds)).toBeNull();
  });

  it('minutos da unidade somam os dados reais das lições', () => {
    expect(unitMinutes(a1)).toBe(a1.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0));
    expect(unitMinutes(a1)).toBeGreaterThan(0);
  });
});
