import { describe, expect, it } from 'vitest';
import { hashSeed, mulberry32, seededShuffle } from '../lib/shuffle';

describe('seededShuffle — anti-enviesamento de posição determinístico', () => {
  it('produz sempre a mesma ordem para a mesma semente (todos os dispositivos)', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    expect(seededShuffle(items, 'opcoes|teste')).toEqual(seededShuffle(items, 'opcoes|teste'));
    expect(seededShuffle(items, 'semente\u0000a')).not.toEqual(seededShuffle(items, 'semente\u0000b'));
  });

  it('é sempre uma permutação exata da entrada (sem perder nem duplicar itens) e não muta a lista original', () => {
    const items = ['A', 'B', 'C', 'D', 'E', 'F'];
    const out = seededShuffle(items, 'permutação');
    expect(out).toHaveLength(items.length);
    expect([...out].sort()).toEqual([...items].sort());
    expect(items).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
  });

  it('varia a ordem entre semente diferentes (não é a identidade do conteúdo)', () => {
    const items = ['a', 'b', 'c', 'd'];
    const orders = new Set(
      ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].map((seed) => seededShuffle(items, seed).join(',')),
    );
    expect(orders.size).toBeGreaterThan(3);
  });

  it('hashSeed e mulberry32 são determinísticos e finitos', () => {
    expect(hashSeed('lumio')).toBe(hashSeed('lumio'));
    const next = mulberry32(hashSeed('lumio'));
    for (let i = 0; i < 10; i += 1) {
      const value = next();
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
