import { describe, expect, it } from 'vitest';
import { lessonsFor } from '../lib/content';
import { lessonStoryRecap, lessonStoryScene } from '../lib/lesson-stories';

const lesson = lessonsFor('en').find((item) => item.id === 'greetings')!;

describe('primeira história de inglês', () => {
  it('tem uma cena original para cada exercício real, mantendo identificadores e tipos', () => {
    expect(lesson.exercises.map((item) => item.id)).toEqual(Array.from({ length: 7 }, (_, index) => `greetings-e${index + 1}`));
    expect(lesson.exercises.map((item) => item.type)).toEqual(['multiple-choice', 'translation', 'word-order', 'matching', 'dialogue', 'listening', 'fill-blank']);
    for (const exercise of lesson.exercises) {
      const scene = lessonStoryScene('en', lesson.id, exercise.id);
      expect(scene?.title).toBeTruthy();
      expect(scene?.text).toBeTruthy();
      expect(['ana', 'nori', 'sam']).toContain(scene?.character);
    }
  });

  it.each(['numbers-time', 'family', 'food-drinks'])('cobre todos os exercícios reais de %s e recapitula vocabulário do pacote', (id) => {
    const current = lessonsFor('en').find((item) => item.id === id)!;
    expect(current.exercises).toHaveLength(6);
    current.exercises.forEach((exercise, index) => {
      expect(exercise.id).toBe(`${id}-e${index + 1}`);
      expect(lessonStoryScene('en', id, exercise.id)?.text).toBeTruthy();
    });
    const recap = lessonStoryRecap('en', id)!;
    for (const term of recap.terms) expect(current.vocabulary.some((item) => item.term === term)).toBe(true);
    expect(lessonStoryScene('es', id, current.exercises[0].id)).toBeUndefined();
  });

  it('cobre todos os exercícios reais do pacote de inglês com contexto e revisão', () => {
    const lessons = lessonsFor('en');
    expect(lessons.length).toBeGreaterThan(4);
    for (const current of lessons) {
      const recap = lessonStoryRecap('en', current.id, current);
      expect(recap, current.id).toBeTruthy();
      for (const term of recap!.terms) expect(current.vocabulary.some((item) => item.term === term)).toBe(true);
      for (const exercise of current.exercises) {
        const scene = lessonStoryScene('en', current.id, exercise.id, exercise);
        expect(scene?.title, exercise.id).toBeTruthy();
        expect(scene?.text, exercise.id).toBeTruthy();
        expect(['ana', 'nori', 'sam']).toContain(scene?.character);
        expect(lessonStoryScene('es', current.id, exercise.id, exercise)).toBeUndefined();
      }
    }
  });

  it('não associa histórias a outros idiomas, lições ou exercícios e usa vocabulário real na revisão', () => {
    expect(lessonStoryScene('es', 'greetings', 'greetings-e1')).toBeUndefined();
    expect(lessonStoryScene('en', 'numbers-time', 'greetings-e1')).toBeUndefined();
    expect(lessonStoryScene('en', 'greetings', 'desconhecido')).toBeUndefined();
    expect(lessonStoryRecap('es', 'greetings')).toBeUndefined();
    const recap = lessonStoryRecap('en', 'greetings')!;
    for (const term of recap.terms) expect(lesson.vocabulary.some((item) => item.term === term)).toBe(true);
  });
});
