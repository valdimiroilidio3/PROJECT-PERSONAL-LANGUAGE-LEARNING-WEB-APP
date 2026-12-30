// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HomePage from '../app/page';
import { JourneyUnits } from '../components/JourneyUnits';
import { defaultProfile } from '../components/AppContext';
import { lessonsFor } from '../lib/content';
import type { LessonCompletion } from '../lib/types';

const app = vi.hoisted(() => ({ completions: [] as LessonCompletion[] }));
vi.mock('../components/AppContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../components/AppContext')>();
  return { ...actual, useApp: () => ({ profile: actual.defaultProfile, completions: app.completions }) };
});

afterEach(() => { cleanup(); app.completions = []; });
const lessons = lessonsFor('en');
const completion = (lessonId: string): LessonCompletion => ({
  languageId: 'en', lessonId, completedAt: '2026-11-20T10:00:00.000Z', correctCount: 7,
  totalExercises: 7, xpAwarded: 25, durationMs: 60_000, mistakes: [],
});

describe('página de início — apenas o caminho', () => {
  it('mostra o caminho e não apresenta secções do antigo painel depois dele', () => {
    const { container } = render(<HomePage />);
    expect(screen.getAllByRole('list', { name: /lições da unidade/i }).length).toBeGreaterThan(1);
    expect(screen.getByRole('link', { name: /lição atual/i }).getAttribute('href')).toBe('/lesson/greetings');
    expect(container.children).toHaveLength(1);
    expect(container.firstElementChild?.tagName).toBe('DIV');
    for (const text of [/o teu objetivo de hoje/i, /boas-vindas ao teu espaço/i, /erros recentes/i, /esta semana/i]) {
      expect(screen.queryByText(text)).toBeNull();
    }
  });

  it('recomenda a lição seguinte apenas com conclusões do idioma selecionado', () => {
    app.completions = [completion('greetings'), { ...completion('numbers-time'), languageId: 'es' }];
    render(<HomePage />);
    expect(screen.getByRole('link', { name: /lição atual/i }).getAttribute('href')).toBe('/lesson/numbers-time');
    expect(defaultProfile.targetLanguage).toBe('en');
  });
});

describe('mapa de unidades — progresso guardado', () => {
  it('apresenta a primeira unidade disponível sem progresso', () => {
    render(<JourneyUnits lessons={lessons} completions={[]} />);
    const a1 = screen.getByRole('article', { name: /unidade 01/i });
    expect(within(a1).getByText(/disponível/i)).toBeTruthy();
    expect(within(a1).getByRole('link', { name: /começar/i })).toBeTruthy();
  });
  it('mostra progresso parcial e mantém a unidade seguinte bloqueada', () => {
    render(<JourneyUnits lessons={lessons} completions={[completion('greetings'), completion('numbers-time')]} />);
    const a1 = screen.getByRole('article', { name: /unidade 01/i });
    expect(within(a1).getByText(/em curso/i)).toBeTruthy();
    expect(within(a1).getByText(/2 de \d+ lições/i)).toBeTruthy();
    expect(within(a1).getByRole('link', { name: /continuar/i })).toBeTruthy();
    expect(within(screen.getByRole('article', { name: /unidade 02/i })).getByText(/bloqueada/i)).toBeTruthy();
  });
  it('marca A1 concluída e disponibiliza a unidade seguinte', () => {
    const a1Ids = lessons.filter((lesson) => lesson.level === 'A1').map((lesson) => lesson.id);
    render(<JourneyUnits lessons={lessons} completions={a1Ids.map(completion)} />);
    const a1 = screen.getByRole('article', { name: /unidade 01/i });
    expect(within(a1).getByText(/concluída/i)).toBeTruthy();
    expect(within(a1).getByText(new RegExp(`${a1Ids.length} de ${a1Ids.length} lições`))).toBeTruthy();
    expect(within(screen.getByRole('article', { name: /unidade 02/i })).getByText(/disponível/i)).toBeTruthy();
  });
});
