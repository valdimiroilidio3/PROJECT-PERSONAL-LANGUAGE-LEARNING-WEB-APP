// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JourneyPath } from '../components/JourneyPath';
import { lessonsFor } from '../lib/content/index';
import type { LessonCompletion } from '../lib/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/learn',
}));

const en = lessonsFor('en');
const a1 = en.filter((lesson) => lesson.level === 'A1');

const completions = (ids: string[]): LessonCompletion[] =>
  ids.map((lessonId) => ({
    lessonId,
    completedAt: '2026-01-01T10:00:00.000Z',
    correctCount: 6,
    totalExercises: 6,
    xpAwarded: 10,
    durationMs: 60_000,
    mistakes: [],
  }));

describe('percurso de aprendizagem (JourneyPath)', () => {
  afterEach(() => cleanup());

  it('renderiza as unidades e partes com nomes acessíveis', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    expect(screen.getByRole('heading', { name: 'A1 · Bases' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'A2 · Elementar' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'B1 · Intermédio' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Provas e checkpoints' })).toBeTruthy();
    expect(screen.getAllByText(/^Parte \d+$/).length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText('Checkpoint').length).toBeGreaterThanOrEqual(1);
  });

  it('a lição atual tem aria-current="step" e é um link; as bloqueadas não são interativas', () => {
    const { container } = render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    const current = screen.getByRole('link', { name: new RegExp(en[0].title) });
    expect(current.getAttribute('aria-current')).toBe('step');
    expect(current.getAttribute('href')).toBe(`/lesson/${en[0].id}`);
    // "Números e horas" (2.ª lição) está bloqueada: não pode ser um link.
    expect(screen.queryByRole('link', { name: new RegExp(en[1].title) })).toBeNull();
    expect(screen.getAllByText('Conclui a lição anterior').length).toBeGreaterThanOrEqual(1);
    expect(container.querySelectorAll('a[aria-current="step"]')).toHaveLength(1);
  });

  it('lições concluídas ficam marcadas e a caixa da unidade abre quando tudo termina', () => {
    const { container } = render(
      <JourneyPath lessons={en} visibleLevel="all" completions={completions(a1.map((lesson) => lesson.id))} currentId={en[a1.length].id} />,
    );
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    expect(within(a1Section).getByText('Caixa da unidade aberta')).toBeTruthy();
    expect(within(a1Section).getAllByText('Concluída').length).toBe(a1.length);
    // A unidade seguinte continua com caixa fechada.
    const a2Section = screen.getByRole('heading', { name: 'A2 · Elementar' }).closest('section') as HTMLElement;
    expect(within(a2Section).getByText('Caixa da unidade')).toBeTruthy();
    expect(container).toBeTruthy();
  });

  it('o filtro por nível mostra apenas a unidade escolhida', () => {
    render(<JourneyPath lessons={en} visibleLevel="B1" completions={[]} currentId={en[0].id} />);
    expect(screen.queryByRole('heading', { name: 'A1 · Bases' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'B1 · Intermédio' })).toBeTruthy();
  });

  it('mostra progresso por unidade calculado das conclusões reais', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={completions([en[0].id, en[1].id])} currentId={en[2].id} />);
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    expect(within(a1Section).getByText(`2 de ${a1.length} lições`)).toBeTruthy();
  });
});
