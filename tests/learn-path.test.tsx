// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JourneyPath } from '../components/JourneyPath';
import { lessonsFor } from '../lib/content/index';
import { buildJourney } from '../lib/journey';
import type { LessonCompletion } from '../lib/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/learn',
}));

const en = lessonsFor('en');
const a1 = en.filter((lesson) => lesson.level === 'A1');
const b1 = en.filter((lesson) => lesson.level === 'B1');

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

  it('unidades concluídas começam recolhidas e desdobram-se ao toque/clique', () => {
    const { container } = render(
      <JourneyPath lessons={en} visibleLevel="all" completions={completions(a1.map((lesson) => lesson.id))} currentId={en[a1.length].id} />,
    );
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    // Recolhida por defeito: nós escondidos, resumo com a caixa aberta visível.
    expect(within(a1Section).queryByRole('link', { name: new RegExp(a1[0].title) })).toBeNull();
    const expand = within(a1Section).getByRole('button', { name: /Mostrar lições/ });
    fireEvent.click(expand);
    // +1: o cartão da unidade também mostra o estado "Concluída".
    expect(within(a1Section).getAllByText('Concluída').length).toBe(a1.length + 1);
    expect(within(a1Section).getByRole('button', { name: /Ocultar lições concluídas/ })).toBeTruthy();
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

  it('cada unidade mostra número, objetivo e estado explícito; A2 fica bloqueada sem A1', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    expect(screen.getByText('Unidade 1')).toBeTruthy();
    expect(screen.getByText('Unidade 2')).toBeTruthy();
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    expect(within(a1Section).getByText('Por começar')).toBeTruthy();
    expect(within(a1Section).getByText(/.+/, { selector: 'p.max-w-md' })).toBeTruthy();
    const a2Section = screen.getByRole('heading', { name: 'A2 · Elementar' }).closest('section') as HTMLElement;
    expect(within(a2Section).getAllByText('Bloqueada').length).toBeGreaterThanOrEqual(1);
    // Concluir A1 desbloqueia (estado deixa de ser Bloqueada) a unidade seguinte.
    cleanup();
    render(<JourneyPath lessons={en} visibleLevel="all" completions={completions(a1.map((lesson) => lesson.id))} currentId={en[a1.length].id} />);
    const a2Again = screen.getByRole('heading', { name: 'A2 · Elementar' }).closest('section') as HTMLElement;
    expect(within(a2Again).getByText('Por começar')).toBeTruthy();
  });

  it('o mapa do curso aponta para a secção certa e reflete o estado de cada etapa', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    const mapa = screen.getByRole('navigation', { name: 'Mapa do curso' });
    const link = within(mapa).getByRole('link', { name: /Etapa 1: A1 · Bases/ });
    expect(link.getAttribute('href')).toMatch(/^#journey-unit-/);
    expect(within(mapa).getByRole('link', { name: /Etapa 2: A2 · Elementar — Bloqueada/ })).toBeTruthy();
  });

  it('a lição atual aparece em destaque numa bolha de chamada com CTA', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    const current = within(a1Section).getByRole('link', { current: 'step' });
    expect(current.textContent).toContain('Lição atual');
    expect(current.textContent).toContain(en[0].title);
    expect(current.textContent).toContain(`${en[0].minutes} min`);
    expect(within(current as HTMLElement).getByText('Começar')).toBeTruthy();
  });

  it('qualquer unidade sem a lição atual pode ser recolhida e desdobrada (aria-expanded correto)', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    // B1 não contém a lição atual → pode ser recolhida e reaberta.
    const b1Section = screen.getByRole('heading', { name: 'B1 · Intermédio' }).closest('section') as HTMLElement;
    const hide = within(b1Section).getByRole('button', { name: /Ocultar lições/ });
    expect(hide.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(hide);
    // B1 está bloqueada (nada concluído) — verificar pelo texto do nó, não por link.
    expect(within(b1Section).queryByText(b1[0].title)).toBeNull();
    const show = within(b1Section).getByRole('button', { name: /Mostrar lições/ });
    expect(show.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(show);
    expect(within(b1Section).getByText(b1[0].title)).toBeTruthy();
  });

  it('a unidade com a lição atual nunca pode ser recolhida — a lição atual nunca fica escondida', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    const hide = within(a1Section).getByRole('button', { name: /Ocultar lições/ });
    expect(hide.hasAttribute('disabled')).toBe(true);
    fireEvent.click(hide); // não faz nada
    expect(within(a1Section).getByRole('link', { name: new RegExp(en[0].title) })).toBeTruthy();
  });

  it('o cabeçalho da unidade mostra o XP ganho acumulado das conclusões reais', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={completions([en[0].id, en[1].id])} currentId={en[2].id} />);
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    expect(within(a1Section).getByText('20 de ' + String(buildJourney(en).find((unit) => unit.title === 'A1 · Bases')!.xpTotal) + ' XP ganhos')).toBeTruthy();
  });

  it('as partes mostram sequência, ocupação e tópico derivado do conteúdo real', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={completions([en[0].id])} currentId={en[1].id} />);
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    const parte1 = within(a1Section).getByText('Parte 1').closest('div') as HTMLElement;
    expect(within(parte1).getByText('1/5')).toBeTruthy();
    // Tópico da parte: categorias das lições reais desta parte, sem inventar nada.
    expect(within(a1Section).getByText('Conversação · Numerais · Pessoas · Comida · Serviços')).toBeTruthy();
  });

  it('lições concluídas mostram estrelas calculadas do registo real; lições sem registo não mostram', () => {
    const strong: LessonCompletion[] = [
      { ...completions([en[0].id])[0], correctCount: en[0].exercises.length, totalExercises: en[0].exercises.length },
    ];
    render(<JourneyPath lessons={en} visibleLevel="all" completions={strong} currentId={en[1].id} />);
    expect(screen.getAllByLabelText('3 de 3 estrelas').length).toBe(1);
    cleanup();
    const weak: LessonCompletion[] = [
      { ...completions([en[0].id])[0], correctCount: 2, totalExercises: en[0].exercises.length },
    ];
    render(<JourneyPath lessons={en} visibleLevel="all" completions={weak} currentId={en[1].id} />);
    if (en[0].exercises.length >= 3) {
      expect(screen.queryByLabelText('3 de 3 estrelas')).toBeNull();
    }
    cleanup();
    render(<JourneyPath lessons={en} visibleLevel="all" completions={[]} currentId={en[0].id} />);
    expect(screen.queryByLabelText(/de 3 estrelas/)).toBeNull();
  });

  it('estudo rápido: contagens de secção e caixa refletem as conclusões reais', () => {
    render(<JourneyPath lessons={en} visibleLevel="all" completions={completions([en[0].id, en[1].id])} currentId={en[2].id} />);
    const a1Section = screen.getByRole('heading', { name: 'A1 · Bases' }).closest('section') as HTMLElement;
    expect(within(a1Section).getByText(`2 de ${a1.length} lições`)).toBeTruthy();
  });
});
