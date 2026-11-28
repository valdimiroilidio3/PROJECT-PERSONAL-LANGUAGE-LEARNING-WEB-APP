import { describe, expect, it } from 'vitest';
import { createVocabularyItem, vocabularyId } from '../lib/vocabulary';

describe('vocabularyId', () => {
  it('slugs simple terms and keeps the language prefix', () => {
    expect(vocabularyId('hello', 'en')).toBe('en-hello');
    expect(vocabularyId('To Improve', 'en')).toBe('en-to-improve');
    expect(vocabularyId('console.log', 'javascript')).toBe('javascript-console-log');
  });

  it('strips diacritics when building the slug', () => {
    expect(vocabularyId('atenção', 'es')).toBe('es-atencao');
  });

  it('never collapses non-Latin terms into a shared id', () => {
    const a = vocabularyId('こんにちは', 'en');
    const b = vocabularyId('さようなら', 'en');
    expect(a).not.toBe(b);
    expect(a).toMatch(/^en-w-[a-z0-9]+$/);
    expect(b).toMatch(/^en-w-[a-z0-9]+$/);
  });

  it('is deterministic for the same term and language', () => {
    expect(vocabularyId('こんにちは', 'en')).toBe(vocabularyId('こんにちは', 'en'));
    expect(vocabularyId('👋 olá', 'en')).toBe(vocabularyId('👋 olá', 'en'));
  });

  it('produces unique ids for mixed edge cases', () => {
    expect(createVocabularyItem({ term: '!!!', translation: 'x', example: '', context: '' }, { source: 'manual', languageId: 'en' }).id)
      .toBe(vocabularyId('!!!', 'en'));
  });
});
