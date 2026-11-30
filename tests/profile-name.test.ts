import { describe, expect, it } from 'vitest';
import { displayNameInitials, isValidDisplayName, sanitizeDisplayName } from '../lib/profile';

describe('nome de apresentação', () => {
  it('aceita nomes legítimos e rejeita lixo', () => {
    expect(isValidDisplayName('Ana')).toBe(true);
    expect(isValidDisplayName('Gonçalo A. Silva')).toBe(true);
    expect(isValidDisplayName("D'Onofrio")).toBe(true);
    expect(isValidDisplayName('  ')).toBe(true); // vazio apaga o guardado
    expect(isValidDisplayName('<script>')).toBe(false);
    expect(isValidDisplayName('A'.repeat(41))).toBe(false);
    expect(isValidDisplayName('9vidas')).toBe(false);
  });

  it('normaliza espaços e limita a 40 caracteres', () => {
    expect(sanitizeDisplayName('  Ana   Maria  ')).toBe('Ana Maria');
    expect(sanitizeDisplayName('   ')).toBeUndefined();
    expect(sanitizeDisplayName('A'.repeat(50))).toHaveLength(40);
  });

  it('deriva iniciais de no máximo duas letras', () => {
    expect(displayNameInitials('Ana Maria Silva')).toBe('AS');
    expect(displayNameInitials('ana')).toBe('A');
    expect(displayNameInitials('')).toBe('');
    expect(displayNameInitials(undefined)).toBe('');
  });
});
