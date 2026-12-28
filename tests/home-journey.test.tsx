// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { HomeJourney } from '../components/HomeJourney';
import { lessonsFor } from '../lib/content';
import type { LessonCompletion } from '../lib/types';

afterEach(cleanup);
const lessons = lessonsFor('en');
const completion = (id: string): LessonCompletion => ({ languageId: 'en', lessonId: id, completedAt: '2026-01-01T00:00:00.000Z', correctCount: 1, totalExercises: 1, xpAwarded: 1, durationMs: 1000, mistakes: [] });

describe('percurso compacto no início', () => {
  it('liga a lição atual e não cria ligações para lições bloqueadas', () => {
    render(<HomeJourney lessons={lessons} completions={[]} currentId={lessons[0].id} />);
    const list = screen.getByRole('list', { name: 'Lições desta parte' });
    expect(within(list).getByRole('link', { name: /lição atual/i }).getAttribute('href')).toBe(`/lesson/${lessons[0].id}`);
    expect(within(list).queryAllByRole('link', { name: /bloqueada/i })).toHaveLength(0);
    expect(within(list).getAllByLabelText(/bloqueada/i).length).toBeGreaterThan(0);
  });
  it('mostra a parte da lição atual e usa conclusões do idioma certo', () => {
    const done = lessons.slice(0, 5).map((lesson) => completion(lesson.id));
    render(<HomeJourney lessons={lessons} completions={done} currentId={lessons[5].id} />);
    expect(screen.getByText(/Parte 2/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /lição atual/i }).getAttribute('href')).toBe(`/lesson/${lessons[5].id}`);
    cleanup();
    render(<HomeJourney lessons={lessons} completions={[{ ...completion(lessons[0].id), languageId: 'es' }]} currentId={lessons[0].id} />);
    expect(screen.getByRole('link', { name: /lição atual/i })).toBeTruthy();
  });
});
