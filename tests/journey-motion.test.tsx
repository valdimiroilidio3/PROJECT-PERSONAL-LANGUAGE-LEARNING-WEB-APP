// @vitest-environment jsdom
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
const a1UnitId = buildJourney(en).find((unit) => unit.title === 'A1 · Bases')!.id;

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

// Geometria sintética não-zero para o jsdom: a rota medida desenha de verdade.
// Cada <ol> tem uma caixa grande; cada círculo recebe uma posição vertical
// estável baseada num contador (a ordem do querySelectorAll é a do documento).
let counter = 0;
const rectOf = (top: number, width: number, height: number): DOMRect =>
  ({ left: 100, top, right: 100 + width, bottom: top + height, width, height, x: 100, y: top, toJSON: () => ({}) }) as DOMRect;

function mockGeometry() {
  counter = 0;
  return vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.tagName === 'OL') return rectOf(0, 400, 100000);
    counter += 1;
    return rectOf(counter * 84, 64, 64);
  });
}

describe('percurso reativo (animação ligada a progresso real)', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('desenha a parte percorrida a partir de registos persistidos, sem animação no primeiro arranque', async () => {
    mockGeometry();
    const { container } = render(
      <JourneyPath lessons={en} visibleLevel="all" completions={completions([en[0].id])} currentId={en[1].id} />,
    );
    await waitFor(() => expect(container.querySelector('[data-testid="unit-route"]')).toBeTruthy());
    expect(container.querySelector('path[data-kind="walked"]')).toBeTruthy();
    expect(container.querySelector('path[data-kind="reveal"]')).toBeNull();
  });

  it('a conclusão de uma lição nova anima APENAS o último troço da rota', async () => {
    mockGeometry();
    const { container, rerender } = render(
      <JourneyPath lessons={en} visibleLevel="all" completions={completions([en[0].id])} currentId={en[1].id} />,
    );
    await waitFor(() => expect(container.querySelector('[data-testid="unit-route"]')).toBeTruthy());
    rerender(
      <JourneyPath lessons={en} visibleLevel="all" completions={completions([en[0].id, en[1].id])} currentId={en[2].id} celebrateId={en[1].id} />,
    );
    await waitFor(() => expect(container.querySelector('path[data-kind="reveal"]')).toBeTruthy());
  });

  it('re-renderizar com os mesmos registos NÃO repete a celebração da rota', async () => {
    mockGeometry();
    const stable = completions([en[0].id, en[1].id]);
    const { container, rerender } = render(
      <JourneyPath lessons={en} visibleLevel="all" completions={stable} currentId={en[2].id} />,
    );
    await waitFor(() => expect(container.querySelector('[data-testid="unit-route"]')).toBeTruthy());
    rerender(<JourneyPath lessons={en} visibleLevel="all" completions={stable} currentId={en[2].id} />);
    await waitFor(() => expect(container.querySelector('path[data-kind="reveal"]')).toBeNull());
    expect(container.querySelector('path[data-kind="walked"]')).toBeTruthy();
  });

  it('lição recém-guardada: celebração marcada uma vez; ao revisitar não repete', async () => {
    mockGeometry();
    const stable = completions([en[0].id]);
    const { container, unmount } = render(
      <JourneyPath lessons={en} visibleLevel="all" completions={stable} currentId={en[1].id} celebrateId={en[0].id} celebrateUnitId={null} />,
    );
    await waitFor(() => expect(container.querySelector('[data-celebrating="true"]')).toBeTruthy());
    expect(container.querySelector('[data-celebrate-ring]')).toBeTruthy();
    unmount();
    // Revisita do percurso sem a marca de sessão: nada celebra.
    const second = render(
      <JourneyPath lessons={en} visibleLevel="all" completions={stable} currentId={en[1].id} />,
    );
    expect(second.container.querySelector('[data-celebrating="true"]')).toBeNull();
  });

  it('unidade fechada nesta sessão: caixa aberta + CTA de continuação; revisitar não repete a festa', async () => {
    mockGeometry();
    const a1AllButLast = completions(a1.slice(0, -1).map((lesson) => lesson.id));
    const a1All = completions(a1.map((lesson) => lesson.id));
    const currentLast = a1[a1.length - 1];
    // Fluxo real: a unidade estava aberta (não completa) e fecha durante a sessão.
    const { container, rerender } = render(
      <JourneyPath lessons={en} visibleLevel="all" completions={a1AllButLast} currentId={currentLast.id} />,
    );
    await waitFor(() => expect(container.querySelector('[data-testid="unit-route"]')).toBeTruthy());
    expect(container.textContent).toContain('Faltam 1 lição');
    // Conclusão real: a unidade fecha, a caixa abre com o XP acumulado certo.
    rerender(
      <JourneyPath lessons={en} visibleLevel="all" completions={a1All} currentId={en.find((l) => l.level === 'A2')!.id} celebrateId={currentLast.id} celebrateUnitId={a1UnitId} />,
    );
    await waitFor(() => expect(container.textContent).toContain('Caixa da unidade aberta'));
    const cta = screen_query_seguir(container);
    expect(cta).toBeTruthy();
    expect(cta!.getAttribute('href')).toMatch(/^#journey-unit-/);
    expect(container.textContent).toContain(`${a1.length * 10} XP desta unidade ganhos`);
    // Revisitar (rerender sem as marcas de sessão): XP continua visível, festa não.
    rerender(<JourneyPath lessons={en} visibleLevel="all" completions={a1All} currentId={en.find((l) => l.level === 'A2')!.id} />);
    expect(screen_query_seguir(container)).toBeNull();
  });

  it('secção concluída muda para estado "done" (legível/visível sem cor)', async () => {
    mockGeometry();
    const part1Ids = a1.slice(0, 5).map((lesson) => lesson.id);
    const { container } = render(
      <JourneyPath lessons={en} visibleLevel="A1" completions={completions(part1Ids)} currentId={a1[5]?.id ?? null} />,
    );
    await waitFor(() => expect(container.querySelector('[data-testid="unit-route"]')).toBeTruthy());
    expect(container.querySelector('[data-section-state="done"]')).toBeTruthy();
  });
});

function screen_query_seguir(container: ParentNode) {
  return [...container.querySelectorAll('a')].find((a) => a.textContent?.includes('Seguir para a próxima unidade')) ?? null;
}
