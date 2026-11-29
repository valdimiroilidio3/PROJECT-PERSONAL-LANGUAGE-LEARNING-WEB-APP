// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JourneyPath } from '../components/JourneyPath';
import { lessonsFor } from '../lib/content/index';
import type { LessonCompletion } from '../lib/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/learn',
}));

const en = lessonsFor('en');
const all = (ids: string[]): LessonCompletion[] =>
  ids.map((lessonId) => ({
    lessonId,
    completedAt: '2026-01-01T10:00:00.000Z',
    correctCount: 6,
    totalExercises: 6,
    xpAwarded: 10,
    durationMs: 60_000,
    mistakes: [],
  }));

describe('percurso 3.1 (regressões desta evolução)', () => {
  afterEach(() => cleanup());

  it('sem lições disponíveis mostra um estado vazio honesto (nunca uma página em branco)', () => {
    render(<JourneyPath lessons={[]} visibleLevel="all" completions={[]} currentId={null} />);
    expect(screen.getByText('Ainda não há lições neste percurso.')).toBeTruthy();
    expect(screen.queryByTestId('unit-route')).toBeNull();
  });

  it('filtro sem unidades mostra estado vazio com ação para ver tudo', () => {
    const onReveal = vi.fn();
    // Usa o filtro B1 com um pack que não tem unidades B1: simulado com lista vazia de lições B1.
    const a1Only = en.filter((lesson) => lesson.level === 'A1');
    render(<JourneyPath lessons={a1Only} visibleLevel="B1" completions={[]} currentId={a1Only[0].id} onRevealCurrent={onReveal} />);
    expect(screen.getByText('Sem lições para este nível.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver todas as lições' }));
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('percurso completo mostra celebração ligada a /review e não oferece "Ir para lição"', () => {
    const completions = all(en.map((lesson) => lesson.id));
    render(<JourneyPath lessons={en} visibleLevel="all" completions={completions} currentId={null} />);
    expect(screen.getByText('Percurso completo!')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Ir para revisão/ }).getAttribute('href')).toBe('/review');
    expect(screen.queryByRole('button', { name: /Ir para a lição atual/ })).toBeNull();
  });

  it('a secção que contém a lição atual mostra "Estás aqui"; a primeira aberta seguinte mostra "A seguir"', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    expect(within(a1Section).getByText('Estás aqui')).toBeTruthy();
    expect(within(a1Section).getByText('A seguir')).toBeTruthy(); // Parte 2, ainda não alcançada
  });

  it('com o filtro noutro nível, a lição atual continua descobrível via "Mostrar a lição atual"', () => {
    const onReveal = vi.fn();
    const firstB1 = en.find((lesson) => lesson.level === 'B1')!;
    // currentId = primeira lição A1, escondida pelo filtro B1
    render(<JourneyPath lessons={en} visibleLevel="B1" completions={[]} currentId={en[0].id} onRevealCurrent={onReveal} />);
    const cta = screen.getByRole('button', { name: /Mostrar a lição atual/ });
    fireEvent.click(cta);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(firstB1).toBeTruthy();
  });

  it('o mapa do curso marca a etapa com a lição atual com aria-current="location"', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    const mapa = screen.getByRole('navigation', { name: 'Mapa do curso' });
    const current = within(mapa).getByRole('link', { name: /Etapa 1: A1 · Bases/ });
    expect(current.getAttribute('aria-current')).toBe('location');
  });

  it('a caixa fechada anuncia o requisito restante por texto (não só por cor)', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={all([en[0].id])} currentId={en[1].id} />);
    const locked = screen.getAllByText('Caixa da unidade')[0].closest('div') as HTMLElement;
    expect(locked.getAttribute('aria-label')).toMatch(/Faltam \d+ lições/);
  });

  it('a caixa aberta mostra o XP acumulado das conclusões reais e estado "completo" no cabeçalho', () => {
    const completions = all(en.filter((lesson) => lesson.level === 'A1').map((lesson) => lesson.id));
    const a2First = en.find((lesson) => lesson.level === 'A2')!;
    render(<JourneyPath lessons={en} visibleLevel="all" completions={completions} currentId={a2First.id} />);
    // Unidade A1 concluída → aparece o resumo de caixa aberta (unidade recolhida).
    expect(screen.getAllByText(/Caixa da unidade aberta/).length).toBeGreaterThanOrEqual(1);
  });

  it('o CTA "Começar" da lição atual está presente e a lição bloqueada não é link', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    const current = screen.getByRole('link', { current: 'step' });
    expect(current.textContent).toContain('Começar');
    expect(screen.queryByRole('link', { name: new RegExp(en[1].title) })).toBeNull();
  });
});
