import { describe, expect, it } from 'vitest';
import { createSnapshot, validateSnapshot, parseSnapshot } from '../lib/backup';
import { reconcileSnapshots } from '../lib/reconcile';

const base = () => ({
  version: 1 as const,
  exportedAt: '2026-11-10T10:00:00.000Z',
  profile: {
    onboarded: true,
    nativeLanguage: 'pt' as const,
    targetLanguage: 'en' as const,
    level: 'beginner' as const,
    goal: 'everyday' as const,
    dailyGoalMinutes: 10 as const,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  completions: [],
  attempts: [],
  vocabulary: [],
  sessions: [],
});

const deletion = { entity: 'vocabulary' as const, id: 'en:hello', languageId: 'en' as const, deletedAt: '2026-11-03T10:00:00.000Z' };

describe('validateSnapshot — eliminações (tombstones)', () => {
  it('BACKUP ANTIGO sem o campo deletions é aceite (sem eliminações)', () => {
    const snapshot = validateSnapshot(base());
    expect(snapshot.deletions).toEqual([]);
  });

  it('BACKUP NOVO com tombstones faz round-trip completo', () => {
    const exported = createSnapshot({ ...base(), deletions: [deletion] });
    const restored = validateSnapshot(JSON.parse(JSON.stringify(exported)));
    expect(restored.deletions).toEqual([deletion]);
  });

  it('tombstones duplicados no ficheiro são unidos (vence a eliminação mais recente)', () => {
    const older = { ...deletion, deletedAt: '2026-11-01T10:00:00.000Z' };
    const newer = { ...deletion, deletedAt: '2026-11-05T10:00:00.000Z' };
    const restored = validateSnapshot({ ...base(), deletions: [older, newer] });
    expect(restored.deletions).toEqual([newer]);
  });

  it('tombstone inválido rejeita o ficheiro inteiro — nunca apaga em silêncio', () => {
    expect(() => validateSnapshot({ ...base(), deletions: [{ entity: 'vocabulary', id: '', deletedAt: '2026-11-03T10:00:00.000Z' }] })).toThrow();
    expect(() => validateSnapshot({ ...base(), deletions: [{ entity: 'sessions', id: 'x', deletedAt: '2026-11-03T10:00:00.000Z' }] })).toThrow();
    expect(() => validateSnapshot({ ...base(), deletions: [{ ...deletion, deletedAt: 'não-é-data' }] })).toThrow();
    expect(() => validateSnapshot({ ...base(), deletions: 'não-é-array' })).toThrow();
  });

  it('parseSnapshot (fronteira de rede) normaliza deletions em falta para []', () => {
    const parsed = parseSnapshot(JSON.stringify(base()));
    expect(parsed.deletions).toEqual([]);
  });

  it('um snapshot com tombstones reconciliado mantém os marcadores', () => {
    const local = validateSnapshot({ ...base(), deletions: [deletion] });
    const remote = validateSnapshot(base());
    const { snapshot } = reconcileSnapshots(local, remote);
    expect(snapshot.deletions).toEqual([deletion]);
  });
});
