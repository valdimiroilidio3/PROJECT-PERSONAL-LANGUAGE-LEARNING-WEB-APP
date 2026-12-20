import { describe, expect, it } from 'vitest';
import { normalizeSpeechText, speechMatchScore } from '../lib/pronunciation';
import { getLanguage } from '../lib/languages';

describe('correspondência textual da fala', () => {
  it('normaliza maiúsculas, pontuação e espaços sem alterar acentos', () => {
    expect(normalizeSpeechText('  Olá,   MUNDO!  ')).toBe('olá mundo');
    expect(speechMatchScore('Bom dia, Ana!', 'bom DIA ana')).toBe(100);
    expect(speechMatchScore("I'm here", 'im here')).toBe(100);
  });
  it('penaliza palavras omitidas, adicionadas ou trocadas e limita a pontuação', () => {
    expect(speechMatchScore('Good morning Ana', 'good ana')).toBe(67);
    expect(speechMatchScore('good morning', 'good evening')).toBe(50);
    expect(speechMatchScore('hello', 'hello hello')).toBe(50);
    expect(speechMatchScore('hello', '')).toBe(0);
    expect(speechMatchScore('', 'hello')).toBe(0);
  });
  it('usa as variantes de língua pedidas', () => {
    expect(['en', 'es', 'nl', 'fr', 'de', 'sv', 'nb', 'it'].map((id) => getLanguage(id as Parameters<typeof getLanguage>[0]).locale))
      .toEqual(['en-GB', 'es-ES', 'nl-NL', 'fr-FR', 'de-DE', 'sv-SE', 'nb-NO', 'it-IT']);
  });
});
