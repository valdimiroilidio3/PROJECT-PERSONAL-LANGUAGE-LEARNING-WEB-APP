// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { HomeJourney } from '../components/HomeJourney';
import { lessonsFor } from '../lib/content';
import { buildJourney } from '../lib/journey';
import type { LessonCompletion } from '../lib/types';

afterEach(cleanup);
const lessons = lessonsFor('en');
const completion = (id: string): LessonCompletion => ({ languageId: 'en', lessonId: id, completedAt: '2026-01-01T00:00:00.000Z', correctCount: 1, totalExercises: 1, xpAwarded: 1, durationMs: 1000, mistakes: [] });

describe('percurso completo no início', () => {
  it('apresenta todas as partes e níveis do currículo, na ordem real, sem inventar lições', () => {
    render(<HomeJourney lessons={lessons} completions={[]} currentId={lessons[0].id} />);
    const lists = screen.getAllByRole('list', { name: /lições da unidade/i });
    expect(lists).toHaveLength(buildJourney(lessons).reduce((sum, unit) => sum + unit.sections.length, 0));
    const nodes = lists.flatMap((list) => within(list).getAllByRole('listitem'));
    expect(nodes).toHaveLength(lessons.length);
    lessons.forEach((lesson, index) => expect(nodes[index].textContent).toContain(lesson.title));
    for (const unit of buildJourney(lessons)) expect(screen.getAllByRole('heading', { name: unit.title }).length).toBeGreaterThan(0);
    expect(within(lists[0]).getByRole('link', { name: /lição atual/i }).getAttribute('href')).toBe(`/lesson/${lessons[0].id}`);
    expect(screen.queryByRole('link', { name: /ir para o meu ponto no percurso/i })).toBeNull();
    expect(screen.queryAllByRole('link', { name: /bloqueada/i })).toHaveLength(0);
    expect(within(lists[lists.length - 1]).getAllByLabelText(/bloqueada/i).length).toBeGreaterThan(0);
  });
  it('mantém as partes anteriores visíveis ao avançar e respeita o idioma das conclusões', () => {
    const done = lessons.slice(0, 5).map((lesson) => completion(lesson.id));
    render(<HomeJourney lessons={lessons} completions={done} currentId={lessons[5].id} />);
    expect(screen.getByText(/Unidade 1 · Parte 2/)).toBeTruthy();
    const current = screen.getByRole('link', { name: /lição atual/i });
    expect(current.getAttribute('href')).toBe(`/lesson/${lessons[5].id}`);
    expect(current.getAttribute('aria-current')).toBe('step');
    expect(screen.getByRole('link', { name: /ir para o meu ponto no percurso/i }).getAttribute('href')).toBe('#home-current-lesson');
    expect(current.closest('li')?.id).toBe('home-current-lesson');
    expect(screen.getByRole('link', { name: /saudações e apresentações.*concluída/i })).toBeTruthy();
    cleanup();
    render(<HomeJourney lessons={lessons} completions={[{ ...completion(lessons[0].id), languageId: 'es' }]} currentId={lessons[0].id} />);
    expect(screen.getByRole('link', { name: /lição atual/i }).getAttribute('href')).toBe(`/lesson/${lessons[0].id}`);
    const firstSection = screen.getAllByRole('region')[0];
    expect(within(firstSection).getByText(/0 de \d+ lições concluídas nesta parte/)).toBeTruthy();
  });
  it('mostra somente o currículo real do idioma selecionado', () => {
    const spanish = lessonsFor('es');
    render(<HomeJourney lessons={spanish} completions={[]} currentId={spanish[0].id} />);
    const lists = screen.getAllByRole('list', { name: /lições da unidade/i });
    expect(lists.flatMap((list) => within(list).getAllByRole('listitem'))).toHaveLength(spanish.length);
    expect(screen.getByRole('link', { name: /lição atual/i }).getAttribute('href')).toBe(`/lesson/${spanish[0].id}`);
  });
});
