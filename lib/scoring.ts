import type { Exercise } from './types';

/** Normalises learner input so that casing, accents and punctuation never cause a false negative. */
export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function answersEqual(value: string, accepted: string | string[]): boolean {
  const normalized = normalizeAnswer(value);
  if (!normalized) return false;
  const options = Array.isArray(accepted) ? accepted : [accepted];
  return options.some((option) => normalizeAnswer(option) === normalized);
}

export function correctAnswerOf(exercise: Exercise): string {
  switch (exercise.type) {
    case 'multiple-choice':
    case 'listening':
    case 'dialogue':
    case 'reading':
      return exercise.options[exercise.correctIndex] ?? '';
    case 'image-choice':
      return exercise.choices[exercise.correctIndex]?.alt ?? '';
    case 'matching':
      return exercise.pairs.map((pair) => `${pair.term} = ${pair.translation}`).join('; ');
    case 'translation':
    case 'sentence':
    case 'fill-blank':
      return exercise.answers[0] ?? '';
    case 'word-order':
      return exercise.answer;
  }
}

export type SubmittedAnswer = string | Array<[string, string]>;

export function isExerciseCorrect(exercise: Exercise, answer: SubmittedAnswer): boolean {
  if (exercise.type === 'matching') {
    if (!Array.isArray(answer) || answer.length !== exercise.pairs.length) return false;
    const expected = new Map(exercise.pairs.map((pair) => [normalizeAnswer(pair.term), normalizeAnswer(pair.translation)]));
    const seen = new Set<string>();
    return answer.every(([term, translation]) => {
      const key = normalizeAnswer(term);
      if (seen.has(key)) return false;
      seen.add(key);
      return expected.get(key) === normalizeAnswer(translation);
    });
  }
  if (Array.isArray(answer) || typeof answer !== 'string') return false;

  switch (exercise.type) {
    case 'image-choice':
      return answer === exercise.choices[exercise.correctIndex]?.id;
    case 'multiple-choice':
    case 'listening':
    case 'dialogue':
    case 'reading':
      return answersEqual(answer, exercise.options[exercise.correctIndex] ?? '');
    case 'translation':
    case 'sentence':
      return answersEqual(answer, exercise.answers);
    case 'fill-blank':
      return gradeText(answer, exercise.answers) !== 'incorrect';
    case 'word-order':
      return answersEqual(answer, [exercise.answer, ...(exercise.alternatives ?? [])]);
  }
}

/** Um único erro num termo longo; palavras curtas diferentes não são confundidas. */
export function gradeText(value: string, accepted: string[]): 'correct' | 'almost' | 'incorrect' {
  if (answersEqual(value, accepted)) return 'correct';
  const input = normalizeAnswer(value).split(' ').filter(Boolean);
  if (!input.length) return 'incorrect';
  for (const option of accepted) {
    const expected = normalizeAnswer(option).split(' ').filter(Boolean);
    if (input.length !== expected.length) continue;
    const changed = input.map((word, index) => word === expected[index] ? -1 : index).filter((index) => index >= 0);
    if (changed.length !== 1) continue;
    const actual = input[changed[0]];
    const target = expected[changed[0]];
    if (target.length < 5 || actual.length < 4 || Math.abs(actual.length - target.length) > 1) continue;
    let i = 0, j = 0, edits = 0;
    while (i < actual.length && j < target.length) {
      if (actual[i] === target[j]) { i++; j++; continue; }
      if (++edits > 1) break;
      if (actual.length > target.length) i++;
      else if (target.length > actual.length) j++;
      else if (actual[i] === target[j + 1] && actual[i + 1] === target[j]) { i += 2; j += 2; }
      else { i++; j++; }
    }
    edits += Number(i < actual.length || j < target.length);
    if (edits === 1) return 'almost';
  }
  return 'incorrect';
}

export function gradeExercise(exercise: Exercise, answer: SubmittedAnswer): 'correct' | 'almost' | 'incorrect' {
  if (typeof answer === 'string' && exercise.type === 'fill-blank') return gradeText(answer, exercise.answers);
  return isExerciseCorrect(exercise, answer) ? 'correct' : 'incorrect';
}

export interface XpInput {
  totalExercises: number;
  correctCount: number;
  firstCompletion: boolean;
}

/** XP is only granted once per lesson. Accuracy and a perfect run add small bonuses. */
export function calculateLessonXp({ totalExercises, correctCount, firstCompletion }: XpInput): number {
  if (!firstCompletion || totalExercises <= 0) return 0;
  const accuracy = Math.min(1, Math.max(0, correctCount / totalExercises));
  const perfectBonus = correctCount === totalExercises ? 5 : 0;
  return 10 + Math.round(accuracy * 10) + perfectBonus;
}

/**
 * Teto real de XP por lição, DERIVADO da regra — nunca um número hardcoded:
 * primeira conclusão com 100% de acertos = 10 + 10 + 5 = 25. A UI usa isto
 * (e não `lesson.xp`, decorativo) para nunca anunciar um prémio impossível.
 */
export function maxLessonXp(): number {
  return calculateLessonXp({ totalExercises: 1, correctCount: 1, firstCompletion: true });
}

export function accuracyPercent(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}
