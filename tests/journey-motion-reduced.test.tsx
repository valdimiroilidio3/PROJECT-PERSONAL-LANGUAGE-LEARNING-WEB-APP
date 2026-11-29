// @vitest-environment jsdom
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { JourneyPath as JourneyPathType } from '../components/JourneyPath';
import { lessonsFor } from '../lib/content/index';
import type { LessonCompletion } from '../lib/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/learn',
}));

// matchMedia "reduce" tem de existir ANTES de o framer-motion ser importado
// (o módulo cacheia a preferência no primeiro acesso).
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: /reduce/i.test(query),
  media: query,
  onchange: null,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  addListener: () => undefined,
  removeListener: () => undefined,
  dispatchEvent: () => false,
}));

const en = lessonsFor('en');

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

let counter = 0;
const rectOf = (top: number, width: number, height: number): DOMRect =>
  ({ left: 100, top, right: 100 + width, bottom: top + height, width, height, x: 100, y: top, toJSON: () => ({}) }) as DOMRect;

let JourneyPath: typeof JourneyPathType;

describe('percurso com prefers-reduced-motion', () => {
  beforeAll(async () => {
    counter = 0;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.tagName === 'OL') return rectOf(0, 400, 100000);
      counter += 1;
      return rectOf(counter * 84, 64, 64);
    });
    ({ JourneyPath } = await import('../components/JourneyPath'));
  });

  afterEach(() => cleanup());

  it('a conclusão cresce o troço percorrido como path ESTÁTICO (sem reveal animado nem anel)', async () => {
    const { container, rerender } = render(
      <JourneyPath lessons={en} visibleLevel="all" completions={completions([en[0].id])} currentId={en[1].id} />,
    );
    await waitFor(() => expect(container.querySelector('[data-testid="unit-route"]')).toBeTruthy());
    rerender(
      <JourneyPath lessons={en} visibleLevel="all" completions={completions([en[0].id, en[1].id])} currentId={en[2].id} celebrateId={en[1].id} />,
    );
    await waitFor(() => expect(container.querySelector('path[data-kind="walked"]')).toBeTruthy());
    expect(container.querySelector('path[data-kind="reveal"]')).toBeNull();
    expect(container.querySelector('[data-celebrate-ring]')).toBeNull();
  });
});
