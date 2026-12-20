import { describe, expect, it } from 'vitest';
import { getLesson, validateLessons } from '../lib/content';
import { gradeExercise, gradeText, isExerciseCorrect, correctAnswerOf } from '../lib/scoring';
import type { Exercise, Lesson } from '../lib/types';

const lesson = getLesson('en-weather-workshop', 'en') as Lesson;
const get = (type: Exercise['type']) => lesson.exercises.find((e) => e.type === type)!;

describe('validação dos exercícios', () => {
  it('associa cada par uma só vez com normalização', () => {
    const exercise = get('matching');
    expect(isExerciseCorrect(exercise, [[' SUNNY ', 'SOLARENGo'], ['RAINY', 'chuvoso'], ['CLOUDY', 'nubládo']])).toBe(true);
    expect(isExerciseCorrect(exercise, [['sunny', 'solarengo'], ['sunny', 'solarengo'], ['cloudy', 'nublado']])).toBe(false);
    expect(isExerciseCorrect(exercise, [['sunny', 'chuvoso'], ['rainy', 'solarengo'], ['cloudy', 'nublado']])).toBe(false);
  });
  it('compara a imagem pela identidade da opção, não pelo texto alternativo', () => {
    const exercise = get('image-choice');
    expect(isExerciseCorrect(exercise, 'sunny')).toBe(true);
    expect(isExerciseCorrect(exercise, 'rainy')).toBe(false);
    expect(correctAnswerOf(exercise)).toBe('Sol num céu azul');
  });
  it('verifica a ordem de palavras e espaços', () => {
    const exercise = get('word-order');
    expect(isExerciseCorrect(exercise, ' IT  IS CLOUDY TODAY ')).toBe(true);
    expect(isExerciseCorrect(exercise, 'today cloudy is it')).toBe(false);
  });
  it('identifica ditado correto, pequenos enganos e resposta errada', () => {
    const exercise = get('listening');
    if (exercise.type !== 'listening') throw new Error('tipo incorreto');
    expect(gradeText(' IT is SUNNY today! ', [exercise.audioText])).toBe('correct');
    expect(gradeText('It is sunny todya', [exercise.audioText])).toBe('almost');
    expect(gradeText('It in sunny today', [exercise.audioText])).toBe('incorrect');
    expect(gradeText('It is rainy today', [exercise.audioText])).toBe('incorrect');
  });
  it('completa com normalização e distingue quase certo de erro', () => {
    const exercise = get('fill-blank');
    expect(gradeExercise(exercise, '  RÁINY ')).toBe('correct');
    expect(gradeExercise(exercise, 'rainny')).toBe('almost');
    expect(gradeExercise(exercise, 'sunny')).toBe('incorrect');
    expect(isExerciseCorrect(exercise, 'rainny')).toBe(true);
  });
  it('rejeita imagens inválidas e ditado sem texto', () => {
    const image = get('image-choice');
    if (image.type !== 'image-choice') throw new Error('tipo incorreto');
    const bad = { ...lesson, exercises: lesson.exercises.map((e) => e === image ? { ...image, choices: [{ id: 'x', src: 'https://example.com/x', alt: 'x' }] } : e) } as Lesson;
    expect(() => validateLessons([bad])).toThrow('Invalid image choices');
    const dict = get('listening');
    if (dict.type !== 'listening') throw new Error('tipo incorreto');
    expect(() => validateLessons([{ ...lesson, exercises: lesson.exercises.map((e) => e === dict ? { ...dict, audioText: '' } : e) }])).toThrow();
  });
});
