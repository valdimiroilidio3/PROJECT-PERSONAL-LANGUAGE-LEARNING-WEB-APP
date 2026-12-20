// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { readKv, replaceAll } from '../lib/db';
import { dateKey } from '../lib/analytics';
import type { Profile } from '../lib/types';

let api: ReturnType<typeof useApp> | undefined;
function Probe() { const app = useApp(); useEffect(() => { api = app; }, [app]); return null; }
afterEach(() => { cleanup(); api = undefined; });

describe('persistência da meta', () => {
  it('guarda a nova meta e a data de início no perfil local, sem alterar o XP', async () => {
    const profile = { ...defaultProfile, onboarded: true, dailyGoalMinutes: 5 as const };
    const completion = { lessonId: 'a', completedAt: new Date().toISOString(), correctCount: 1, totalExercises: 1, xpAwarded: 25, durationMs: 60000, mistakes: [] };
    await replaceAll({ profile, completions: [completion], attempts: [], vocabulary: [], sessions: [] });
    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(api?.ready).toBe(true));
    await act(async () => { await api!.updateProfile({ dailyGoalMinutes: 15 }); });
    const saved = await readKv<Profile>('profile');
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    expect(saved?.dailyGoalHistory).toEqual([{ from: '0001-01-01', minutes: 5 }, { from: dateKey(tomorrow), minutes: 15 }]);
    expect(api?.completions[0].xpAwarded).toBe(25);
  });
});
