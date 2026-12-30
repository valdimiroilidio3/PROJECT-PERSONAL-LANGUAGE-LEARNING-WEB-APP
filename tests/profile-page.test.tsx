// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultProfile } from '../components/AppContext';
import ProfilePage from '../app/profile/page';
import { languages } from '../lib/languages';
import type { LessonCompletion } from '../lib/types';

const data = vi.hoisted(() => ({ completions: [] as LessonCompletion[] }));
vi.mock('../components/AppContext', async (original) => {
  const actual = await original<typeof import('../components/AppContext')>();
  return { ...actual, useApp: () => ({ profile: { ...actual.defaultProfile, displayName: 'Ana', createdAt: '2024-01-15T12:00:00Z' }, language: languages.find((item) => item.id === 'en'), completions: data.completions, attempts: [], vocabulary: [], sessions: [], allCompletions: data.completions, allAttempts: [] }) };
});

afterEach(() => { cleanup(); data.completions = []; });

describe('perfil', () => {
  it('liga o perfil às definições e apresenta um estado vazio honesto', () => {
    render(<ProfilePage />);
    expect(screen.getByRole('heading', { name: 'Ana' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir definições' }).getAttribute('href')).toBe('/settings');
    expect(screen.getByRole('link', { name: 'Fechar perfil e voltar ao início' }).getAttribute('href')).toBe('/');
    expect(screen.getByText('0 XP')).toBeTruthy();
    expect(screen.getByText(/ainda sem conquistas/i)).toBeTruthy();
    expect(screen.queryByText(/seguidores|adicionar amigos/i)).toBeNull();
    expect(defaultProfile.targetLanguage).toBe('en');
  });

  it('mostra XP, lições e conquista calculados a partir do progresso', () => {
    data.completions = [{ languageId: 'en', lessonId: 'greetings', completedAt: '2026-11-20T10:00:00Z', correctCount: 7, totalExercises: 7, xpAwarded: 25, durationMs: 60000, mistakes: [] }];
    render(<ProfilePage />);
    expect(screen.getByText('25 XP')).toBeTruthy();
    expect(screen.getByText('Primeiros passos')).toBeTruthy();
    expect(screen.queryByText(/ainda sem conquistas/i)).toBeNull();
  });
});
