import { describe, expect, it } from 'vitest';
import { mergeTombstones, parseTombstone, tombstoneIdSet } from '../lib/tombstones';
import type { Tombstone } from '../lib/types';

const tomb = (id: string, deletedAt = '2026-11-01T10:00:00.000Z', languageId = 'en'): Tombstone => ({
  entity: 'vocabulary',
  id,
  languageId: languageId as Tombstone['languageId'],
  deletedAt,
});

describe('parseTombstone', () => {
  it('aceita um tombstone válido e normaliza', () => {
    expect(parseTombstone(tomb('en:hello'))).toEqual(tomb('en:hello'));
  });
  it('rejeita entidade desconhecida', () => {
    expect(parseTombstone({ ...tomb('en:hello'), entity: 'session' })).toBeNull();
  });
  it('rejeita id vazio ou em falta', () => {
    expect(parseTombstone({ ...tomb('en:hello'), id: '' })).toBeNull();
    expect(parseTombstone({ entity: 'vocabulary', deletedAt: '2026-11-01T10:00:00.000Z' })).toBeNull();
  });
  it('rejeita data inválida', () => {
    expect(parseTombstone(tomb('en:hello', 'not-a-date'))).toBeNull();
  });
  it('rejeita não-objetos e arrays', () => {
    expect(parseTombstone(null)).toBeNull();
    expect(parseTombstone('x')).toBeNull();
    expect(parseTombstone([])).toBeNull();
  });
});

describe('mergeTombstones', () => {
  it('união por (entidade, id); vence o deletedAt mais recente', () => {
    const older = tomb('en:hello', '2026-11-01T10:00:00.000Z');
    const newer = tomb('en:hello', '2026-11-05T10:00:00.000Z');
    expect(mergeTombstones([older], [newer])).toEqual([newer]);
    expect(mergeTombstones([newer], [older])).toEqual([newer]);
  });
  it('preserva eliminações distintas dos dois lados, ordenadas deterministicamente', () => {
    const a = tomb('en:b');
    const b = tomb('en:a');
    const merged = mergeTombstones([a], [b]);
    expect(merged.map((item) => item.id)).toEqual(['en:a', 'en:b']);
  });
  it('tolera arrays em falta (backups antigos sem tombstones)', () => {
    expect(mergeTombstones(undefined, undefined)).toEqual([]);
    expect(mergeTombstones([tomb('en:x')], undefined)).toEqual([tomb('en:x')]);
  });
  it('é idempotente e comutativa na união', () => {
    const left = [tomb('en:a', '2026-11-01T10:00:00.000Z'), tomb('en:b', '2026-11-02T10:00:00.000Z')];
    const right = [tomb('en:b', '2026-11-03T10:00:00.000Z'), tomb('en:c', '2026-11-04T10:00:00.000Z')];
    const merged = mergeTombstones(left, right);
    expect(mergeTombstones(merged, right)).toEqual(merged);
    expect(mergeTombstones(merged, left)).toEqual(merged);
  });
});

describe('tombstoneIdSet', () => {
  it('filtra por entidade', () => {
    const set = tombstoneIdSet([tomb('en:a'), tomb('en:b')], 'vocabulary');
    expect([...set].sort()).toEqual(['en:a', 'en:b']);
  });
});
