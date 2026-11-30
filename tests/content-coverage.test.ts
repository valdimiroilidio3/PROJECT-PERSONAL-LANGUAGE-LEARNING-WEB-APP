import { describe, expect, it } from 'vitest';
import { lessons, lessonsFor } from '../lib/content';
import { normalizeAnswer } from '../lib/scoring';
import type { Exercise, LanguageId } from '../lib/types';

/**
 * Auditoria de cobertura e integridade pedagógica do conteúdo (MEGAPROMPT 3, FASE 1/2).
 *
 * O `validateLessons` do módulo já garante o mínimo estrutural em load-time.
 * Estes testes cobrem o que ele NÃO verifica: o equilíbrio entre tipos de
 * exercício e classes de defeito subtis (opções duplicadas, vocab duplicado,
 * blankIndex fora de alcance, answer que não é permutação dos chips).
 */

const RECEPTIVE = new Set(['multiple-choice', 'listening', 'reading', 'matching', 'dialogue']);
const PRODUCTIVE = new Set(['translation', 'sentence', 'fill-blank', 'word-order']);

describe('cobertura e integridade pedagógica do conteúdo', () => {
  it('cada lição combina pelo menos 4 tipos de exercício distintos', () => {
    for (const lesson of lessons) {
      const distinct = new Set(lesson.exercises.map((item) => item.type)).size;
      expect(distinct, `${lesson.id} tem apenas ${distinct} tipos distintos`).toBeGreaterThanOrEqual(4);
    }
  });

  it('cada lição tem pelo menos um exercício recetivo e um produtivo', () => {
    for (const lesson of lessons) {
      expect(lesson.exercises.some((item) => RECEPTIVE.has(item.type)), `${lesson.id} sem exercício recetivo`).toBe(true);
      expect(lesson.exercises.some((item) => PRODUCTIVE.has(item.type)), `${lesson.id} sem exercício produtivo`).toBe(true);
    }
  });

  it('nenhuma opção repetida (normalizada) dentro de uma questão de escolha', () => {
    for (const lesson of lessons) {
      for (const exercise of lesson.exercises) {
        if (!('options' in exercise)) continue;
        const keys = exercise.options.map(normalizeAnswer);
        expect(new Set(keys).size, `${lesson.id}/${exercise.id}: opções duplicadas`).toBe(keys.length);
        for (const option of exercise.options) {
          expect(option.trim().length, `${lesson.id}/${exercise.id}: opção vazia`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('vocabulário único por lição, com exemplo e tradução preenchidos', () => {
    for (const lesson of lessons) {
      const seen = new Set<string>();
      for (const item of lesson.vocabulary) {
        const key = normalizeAnswer(item.term);
        expect(seen.has(key), `${lesson.id}: termo duplicado "${item.term}"`).toBe(false);
        seen.add(key);
        expect(item.example.trim().length, `${lesson.id}: vocabulário "${item.term}" sem exemplo`).toBeGreaterThan(0);
        expect(item.translation.trim().length, `${lesson.id}: vocabulário "${item.term}" sem tradução`).toBeGreaterThan(0);
      }
    }
  });

  it('listening tem audioText, reading tem texto e dialogue tem índice válido', () => {
    for (const lesson of lessons) {
      for (const exercise of lesson.exercises) {
        if (exercise.type === 'listening') {
          expect(exercise.audioText.trim().length, `${lesson.id}/${exercise.id}: sem audioText`).toBeGreaterThan(0);
        }
        if (exercise.type === 'reading') {
          expect(exercise.passage.trim().length, `${lesson.id}/${exercise.id}: sem passage`).toBeGreaterThan(0);
        }
        if (exercise.type === 'dialogue') {
          expect(exercise.blankIndex, `${lesson.id}/${exercise.id}: blankIndex inválido`).toBeGreaterThanOrEqual(0);
          expect(exercise.blankIndex, `${lesson.id}/${exercise.id}: blankIndex inválido`).toBeLessThan(exercise.lines.length);
          for (const [index, line] of exercise.lines.entries()) {
            if (index !== exercise.blankIndex) {
              expect(line.trim().length, `${lesson.id}/${exercise.id}: linha ${index} vazia`).toBeGreaterThan(0);
            }
          }
        }
      }
    }
  });

  it('matching sem termos ou traduções duplicadas', () => {
    for (const lesson of lessons) {
      for (const exercise of lesson.exercises) {
        if (exercise.type !== 'matching') continue;
        const terms = exercise.pairs.map((pair) => normalizeAnswer(pair.term));
        const translations = exercise.pairs.map((pair) => normalizeAnswer(pair.translation));
        expect(new Set(terms).size, `${lesson.id}/${exercise.id}: termos duplicados`).toBe(terms.length);
        expect(new Set(translations).size, `${lesson.id}/${exercise.id}: traduções duplicadas`).toBe(translations.length);
      }
    }
  });

  it('word-order: a resposta é exatamente uma permutação dos fragmentos', () => {
    const multiset = (values: string[]) =>
      values.flatMap((value) => normalizeAnswer(value).split(' ')).filter(Boolean).sort();
    for (const lesson of lessons) {
      for (const exercise of lesson.exercises) {
        if (exercise.type !== 'word-order') continue;
        expect(multiset(exercise.words).join(' '), `${lesson.id}/${exercise.id}: answer não é permutação dos chips`)
          .toBe(multiset([exercise.answer]).join(' '));
      }
    }
  });

  it('cada idioma tem o pack mínimo de lições e nenhuma duplicada', () => {
    const packs: LanguageId[] = ['en', 'es', 'nl', 'fr', 'de', 'it', 'sv', 'nb', 'javascript', 'python'];
    for (const pack of packs) {
      const items = lessonsFor(pack);
      expect(items.length, `pack ${pack} sem lições`).toBeGreaterThanOrEqual(4);
      expect(new Set(items.map((lesson) => lesson.id)).size).toBe(items.length);
    }
  });

  it('inventário de tipos: tudo o que existe é usado (sem tipos órfãos)', () => {
    const used = new Set(lessons.flatMap((lesson) => lesson.exercises.map((exercise) => exercise.type)));
    for (const type of ['multiple-choice', 'listening', 'dialogue', 'reading', 'translation', 'sentence', 'fill-blank', 'word-order', 'matching'] as Exercise['type'][]) {
      expect(used.has(type), `tipo ${type} nunca usado`).toBe(true);
    }
  });
});
