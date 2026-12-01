// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { LessonPlayer } from '../components/LessonPlayer';
import { Confetti, CountUp } from '../components/effects';
import { DURATION, EASE, SPRING } from '../lib/motion';
import { replaceAll } from '../lib/db';
import { getLesson } from '../lib/content';
import type { Lesson } from '../lib/types';

import { waitForButtonEnabled } from './interaction';

type AppApi = ReturnType<typeof useApp>;

const lesson = getLesson('greetings') as Lesson;
let latest: AppApi | null = null;

function Probe({ currentLesson }: { currentLesson: Lesson }) {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  return app.ready ? <LessonPlayer lesson={currentLesson} /> : null;
}

function renderApp() {
  latest = null;
  return render(
    <AppProvider>
      <Probe currentLesson={lesson} />
    </AppProvider>,
  );
}

async function waitForReady() {
  await waitFor(() => expect(latest?.ready).toBe(true));
}

describe('lib/motion — tokens centrais de movimento', () => {
  it('microinterações ≤ 220 ms; componentes ≤ 350 ms; celebrações ≤ 900 ms', () => {
    expect(DURATION.instant).toBeGreaterThanOrEqual(0.1);
    expect(DURATION.instant).toBeLessThanOrEqual(0.22);
    expect(DURATION.quick).toBeLessThanOrEqual(0.22);
    expect(DURATION.base).toBeGreaterThan(0.2);
    expect(DURATION.base).toBeLessThanOrEqual(0.35);
    expect(DURATION.celebration).toBeLessThanOrEqual(0.9);
  });

  it('easings são tuplos cubic-bezier válidos em [0, 1]', () => {
    for (const easing of Object.values(EASE)) {
      expect(easing).toHaveLength(4);
      expect(easing[0]).toBeGreaterThanOrEqual(0);
      expect(easing[3]).toBeLessThanOrEqual(1);
      expect(easing[1]).toBeGreaterThanOrEqual(0);
      expect(easing[1]).toBeLessThanOrEqual(1);
      expect(easing[2]).toBeGreaterThanOrEqual(0);
      expect(easing[2]).toBeLessThanOrEqual(1);
    }
  });

  it('springs têm rigidez e amortecimento positivos e finitos', () => {
    for (const spring of Object.values(SPRING)) {
      expect(spring.type).toBe('spring');
      expect(Number.isFinite(spring.stiffness)).toBe(true);
      expect(Number.isFinite(spring.damping)).toBe(true);
      expect(spring.stiffness).toBeGreaterThan(0);
      expect(spring.damping).toBeGreaterThan(0);
    }
  });
});

describe('Confetti e CountUp — celebração leve', () => {
  beforeEach(() => {
    window.localStorage.removeItem('lumio.reduceMotion');
  });

  it('movimento reduzido elimina as partículas', () => {
    window.localStorage.setItem('lumio.reduceMotion', 'true');
    const { container } = render(<Confetti mode="rain" count={10} />);
    expect(container.querySelectorAll('span')).toHaveLength(0);
    window.localStorage.removeItem('lumio.reduceMotion');
  });

  it('movimento normal renderiza exatamente N peças', () => {
    const { container } = render(<Confetti mode="burst" count={9} />);
    expect(container.querySelectorAll('span')).toHaveLength(9);
  });

  it('CountUp termina exatamente no valor real (sem inventar)', () => {
    window.localStorage.setItem('lumio.reduceMotion', 'true');
    const { container } = render(<CountUp value={240} />);
    expect(container.textContent).toBe('240');
    window.localStorage.removeItem('lumio.reduceMotion');
  });
});

describe('Exercícios — microinterações com guarda de submissão', () => {
  beforeEach(async () => {
    await replaceAll({ profile: defaultProfile, completions: [], attempts: [], vocabulary: [], sessions: [] });
  });

  afterEach(() => {
    cleanup();
  });

  it('dois toques rápidos na mesma opção não registam duas tentativas', async () => {
    renderApp();
    await waitForReady();
    fireEvent.click(screen.getByRole('button', { name: /Começar lição/i }));
    const option = await screen.findByRole('button', { name: 'Good morning' });
    fireEvent.click(option);
    fireEvent.click(option); // segundo toque síncrono — reseleciona, não submete nada
    expect(latest?.attempts).toHaveLength(0); // nada registado antes da confirmação
    expect(option.getAttribute('aria-pressed')).toBe('true'); // seleção visível
    await waitForButtonEnabled('Verificar resposta');
    fireEvent.click(await screen.findByRole('button', { name: 'Verificar resposta' }));
    await waitFor(() => expect(latest?.attempts).toHaveLength(1));
    // O feedback apareceu uma vez; a questão seguinte só após "Próximo".
    expect(screen.getByText(/Correto!|Excelente!|É isso mesmo!|Boa!|Resposta certa!|Muito bem!/)).toBeTruthy();
  });
});
