import type { DiagnosticQuestion, Exercise, LanguageId, Lesson, PracticeScenario } from '../types';
import { normalizeAnswer } from '../scoring';
import { a1Lessons } from './a1';
import { exerciseShowcase } from './exercise-showcase';
import { enExpandedLessons } from './en-expanded';
import { laterLessons } from './advanced';
import { esLessons } from './es';
import { esExpandedLessons } from './es-expanded';
import { nlLessons } from './nl';
import { nlExpandedLessons } from './nl-expanded';
import { frLessons } from './fr';
import { frExpandedLessons } from './fr-expanded';
import { deLessons } from './de';
import { deExpandedLessons } from './de-expanded';
import { itLessons } from './it';
import { itExpandedLessons } from './it-expanded';
import { svLessons } from './sv';
import { svExpandedLessons } from './sv-expanded';
import { nbLessons } from './nb';
import { nbExpandedLessons } from './nb-expanded';
import { javascriptLessons } from './javascript';
import { javascriptExpandedLessons } from './javascript-expanded';
import { pythonLessons } from './python';
import { pythonExpandedLessons } from './python-expanded';
import { examPrepLessons } from './examprep';
import { scenarios as enScenarios } from './scenarios.en';
import { extraScenarios } from './scenarios.extra';

/** Nível hierárquico para ordenação estável do percurso; L1–L3 equivalem a A1–B1. */
const LEVEL_RANK: Record<string, number> = { A1: 0, A2: 1, B1: 2, L1: 0, L2: 1, L3: 2 };
/** Categorias de exame/simulado — ficam sempre no fim do pack, como unidade final de checkpoints. */
const CHECKPOINT_CATEGORIES = new Set(['Exames', 'Exámenes', 'Examens', 'Prüfungen', 'Esami', 'Provas']);
const isCheckpointLesson = (lesson: Lesson): boolean =>
  CHECKPOINT_CATEGORIES.has(lesson.category) || /simulado/i.test(lesson.title);

/**
 * Ordena o pack por nível (A1→A2→B1 / L1→L2→L3) mantendo a ordem relativa
 * dentro de cada nível e deixando os simulados no fim — o percurso mostra
 * sempre unidades únicas por nível e preserva o acesso sequencial.
 */
function orderPack(items: Lesson[]): Lesson[] {
  const regular: Array<{ lesson: Lesson; index: number }> = [];
  const checkpoints: Lesson[] = [];
  items.forEach((lesson, index) => {
    if (isCheckpointLesson(lesson)) checkpoints.push(lesson);
    else regular.push({ lesson, index });
  });
  const sorted = regular
    .sort((a, b) => (LEVEL_RANK[a.lesson.level] ?? 99) - (LEVEL_RANK[b.lesson.level] ?? 99) || a.index - b.index)
    .map((item) => item.lesson);
  return [...sorted, ...checkpoints];
}

const packs: Record<LanguageId, Lesson[]> = {
  en: orderPack([...a1Lessons, ...exerciseShowcase, ...laterLessons, ...enExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'en')]),
  es: orderPack([...esLessons, ...esExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'es')]),
  nl: orderPack([...nlLessons, ...nlExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'nl')]),
  fr: orderPack([...frLessons, ...frExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'fr')]),
  de: orderPack([...deLessons, ...deExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'de')]),
  it: orderPack([...itLessons, ...itExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'it')]),
  sv: orderPack([...svLessons, ...svExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'sv')]),
  nb: orderPack([...nbLessons, ...nbExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'nb')]),
  javascript: orderPack([...javascriptLessons, ...javascriptExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'javascript')]),
  python: orderPack([...pythonLessons, ...pythonExpandedLessons, ...examPrepLessons.filter((lesson) => lesson.languageId === 'python')]),
};

export const lessons: Lesson[] = Object.values(packs).flat();
export const scenarios: PracticeScenario[] = [...enScenarios, ...extraScenarios];

/** Content is checked once at module load so a broken exercise cannot silently ship. */
export function validateLessons(items: Lesson[]): void {
  const lessonIds = new Set<string>();
  for (const lesson of items) {
    if (!lesson.id || lessonIds.has(lesson.id)) throw new Error(`Invalid or duplicate lesson id: ${lesson.id}`);
    lessonIds.add(lesson.id);
    if (!lesson.objective || !lesson.title || lesson.vocabulary.length < 4 || lesson.exercises.length < 6) {
      throw new Error(`Incomplete lesson: ${lesson.id}`);
    }
    const exerciseIds = new Set<string>();
    for (const exercise of lesson.exercises) {
      validateExercise(exercise, lesson.id);
      if (exerciseIds.has(exercise.id)) throw new Error(`Duplicate exercise ${exercise.id} in ${lesson.id}`);
      exerciseIds.add(exercise.id);
    }
  }
}

function validateExercise(exercise: Exercise, lessonId: string): void {
  const label = `${lessonId}/${exercise.id}`;
  if (!exercise.explanation.trim()) throw new Error(`Missing explanation in ${label}`);
  const assertAnswers = (answers: string[]) => {
    if (!answers.length || answers.some((answer) => !normalizeAnswer(answer))) {
      throw new Error(`Missing accepted answer in ${label}`);
    }
  };
  if ('options' in exercise) {
    if (exercise.options.length < 2 || exercise.correctIndex < 0 || exercise.correctIndex >= exercise.options.length) {
      throw new Error(`Invalid options in ${label}`);
    }
  }
  switch (exercise.type) {
    case 'listening':
      if (!exercise.audioText.trim()) throw new Error(`Missing listening audio in ${label}`);
      break;
    case 'image-choice':
      if (exercise.choices.length < 2 || !Number.isInteger(exercise.correctIndex) || exercise.correctIndex < 0 || exercise.correctIndex >= exercise.choices.length || new Set(exercise.choices.map((choice) => choice.id)).size !== exercise.choices.length || exercise.choices.some((choice) => !choice.id.trim() || !choice.alt.trim() || !/^\/images\/[a-zA-Z0-9/_-]+\.(png|jpg|jpeg|webp|svg)$/.test(choice.src))) throw new Error(`Invalid image choices in ${label}`);
      break;
    case 'translation':
    case 'sentence':
    case 'fill-blank':
      assertAnswers(exercise.answers);
      break;
    case 'word-order': {
      assertAnswers([exercise.answer]);
      const answerWords = normalizeAnswer(exercise.answer).split(' ');
      for (const word of exercise.words) {
        for (const token of normalizeAnswer(word).split(' ')) {
          if (!answerWords.includes(token)) throw new Error(`Word "${word}" is absent from the answer in ${label}`);
        }
      }
      break;
    }
    case 'matching':
      if (exercise.pairs.length < 3 || exercise.pairs.some((pair) => !pair.term || !pair.translation)) {
        throw new Error(`Invalid matching pairs in ${label}`);
      }
      break;
    default:
      break;
  }
}

validateLessons(lessons);

export function lessonsFor(languageId: LanguageId): Lesson[] {
  return packs[languageId] ?? packs.en;
}

export function getLesson(id: string, languageId?: LanguageId): Lesson | undefined {
  const pool = languageId ? lessonsFor(languageId) : lessons;
  return pool.find((lesson) => lesson.id === id);
}

export function scenariosFor(languageId: LanguageId): PracticeScenario[] {
  return scenarios.filter((scenario) => scenario.languageId === languageId);
}

export function getScenario(id: string, languageId?: LanguageId): PracticeScenario | undefined {
  const pool = languageId ? scenariosFor(languageId) : scenarios;
  return pool.find((scenario) => scenario.id === id);
}

/** Diagnostics are drawn from the pack's own exercises: no invented questions. */
export function diagnosticFor(languageId: LanguageId): DiagnosticQuestion[] {
  const first = lessonsFor(languageId)[0];
  if (!first) return [];
  return first.exercises
    .filter((exercise): exercise is Exercise & { options: string[]; correctIndex: number } => 'options' in exercise)
    .slice(0, 3)
    .map((exercise, index) => ({
      prompt: 'question' in exercise ? exercise.question : 'sentence' in exercise ? exercise.sentence : exercise.prompt,
      options: exercise.options,
      answerIndex: exercise.correctIndex,
      points: index + 1,
      hint: exercise.explanation,
    }));
}

/** Maps a indicative score onto a real lesson in the pack. */
export function lessonForScore(languageId: LanguageId, score: number): Lesson {
  const items = lessonsFor(languageId);
  const index = score <= 1 ? 0 : score <= 3 ? 1 : score <= 5 ? 2 : 3;
  return items[Math.min(index, items.length - 1)];
}
