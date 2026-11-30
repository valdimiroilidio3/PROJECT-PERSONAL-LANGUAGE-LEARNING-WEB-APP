/**
 * packCompletions — o percurso de um idioma só conta conclusões desse pack.
 * Identidade de conclusão é (idioma, lição); packs são monolíngues.
 */
import { describe, expect, it } from 'vitest';
import { lessonsFor } from '../lib/content';
import { packCompletions } from '../lib/journey';
import type { LessonCompletion } from '../lib/types';

const en = lessonsFor('en');
const es = lessonsFor('es');

const completion = (lessonId: string, languageId?: LessonCompletion['languageId']): LessonCompletion => ({
  lessonId,
  languageId,
  completedAt: '2026-01-01T00:00:00.000Z',
  correctCount: 6,
  totalExercises: 7,
  xpAwarded: 25,
  durationMs: 60_000,
  mistakes: [],
});

describe('packCompletions', () => {
  it('mantém as conclusões do pack e exclui as de outros idiomas', () => {
    const data = [completion('greetings', 'en'), completion('es-saludos', 'es')];
    expect(packCompletions(data, en).map((item) => item.lessonId)).toEqual(['greetings']);
    expect(packCompletions(data, es).map((item) => item.lessonId)).toEqual(['es-saludos']);
  });

  it('uma conclusão noutro idioma mas com id de lição deste pack não conta', () => {
    // Corrupção defensiva: id de lição inglesa marcado como espanhol — fora do pack EN.
    const data = [completion('greetings', 'es')];
    expect(packCompletions(data, en)).toHaveLength(0);
  });

  it('conclusão legada sem idioma conta como inglês, como no resto da app', () => {
    const data = [completion('greetings')];
    expect(packCompletions(data, en).map((item) => item.lessonId)).toEqual(['greetings']);
    expect(packCompletions(data, es)).toHaveLength(0);
  });

  it('lista vazia devolve lista vazia', () => {
    expect(packCompletions([], en)).toEqual([]);
  });
});
