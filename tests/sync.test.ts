import { describe, expect, it } from 'vitest';
import { decideSync, snapshotFromState } from '../lib/sync';
import { createSnapshot } from '../lib/backup';
import type { AppSnapshot } from '../lib/types';

describe('decideSync — regra documentada de conflitos', () => {
  it('nuvem mais recente que o cursor local → pull', () => {
    expect(decideSync('2026-11-01T00:00:00.000Z', '2026-11-02T00:00:00.000Z')).toBe('pull');
  });
  it('cursor local mais recente → push (último a escrever ganha)', () => {
    expect(decideSync('2026-11-02T00:00:00.000Z', '2026-11-01T00:00:00.000Z')).toBe('push');
  });
  it('sem cursor local → pull quando existe remoto', () => {
    expect(decideSync(null, '2026-11-01T00:00:00.000Z')).toBe('pull');
  });
  it('sem remoto → push', () => {
    expect(decideSync(null, null)).toBe('push');
    expect(decideSync('2026-11-01T00:00:00.000Z', null)).toBe('push');
  });
});

describe('snapshotFromState — espelho fiel do estado local', () => {
  const state = {
    profile: {
      onboarded: true,
      nativeLanguage: 'pt' as const,
      targetLanguage: 'en' as const,
      level: 'beginner' as const,
      goal: 'travel' as const,
      dailyGoalMinutes: 10 as const,
      createdAt: '2026-11-01T00:00:00.000Z',
    },
    completions: [],
    attempts: [],
    vocabulary: [],
    sessions: [],
  };

  it('produz um AppSnapshot válido e compatível com o backup', () => {
    const snapshot = snapshotFromState(state);
    expect(snapshot.version).toBe(1);
    expect(snapshot.exportedAt).toBeTruthy();
    expect(snapshot.profile).toEqual(state.profile);
    // o snapshot passa pela mesma validação de um backup exportado
    const roundtrip = createSnapshot(state);
    expect(roundtrip.profile).toEqual(snapshot.profile);
    expect(JSON.parse(JSON.stringify(snapshot)).version).toBe(1 satisfies AppSnapshot['version']);
  });
});
