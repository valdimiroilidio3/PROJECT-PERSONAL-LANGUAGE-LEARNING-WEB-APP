// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { replaceAll } from '../lib/db';
import { AppShell } from '../components/AppShell';
import HomePage from '../app/page';
import LearnPage from '../app/learn/page';
import ReviewPage from '../app/review/page';
import TutorPage from '../app/tutor/page';
import SettingsPage from '../app/settings/page';
import ProfilePage from '../app/profile/page';
import VocabularyPage from '../app/vocabulary/page';
import ProgressPage from '../app/progress/page';
import ExamesPage from '../app/exames/page';
import OnboardingPage from '../app/onboarding/page';
import { LessonPlayer } from '../components/LessonPlayer';
import MistakesPage from '../app/mistakes/page';
import { getLesson } from '../lib/content';
import type { Lesson } from '../lib/types';

let currentPath = '/';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => currentPath,
}));

type AppApi = ReturnType<typeof useApp>;
let latest: AppApi | null = null;

function Probe({ children }: { children: ReactNode }) {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  if (!app.ready) return null;
  return <AppShell>{children}</AppShell>;
}

function renderAudited(node: ReactNode) {
  latest = null;
  return render(
    <AppProvider>
      <Probe>{node}</Probe>
    </AppProvider>,
  );
}

async function waitForReady() {
  await waitFor(() => expect(latest?.ready).toBe(true));
}

/** jsdom cannot compute layout, so colour-contrast is audited manually (see VALIDATION_REPORT). */
async function expectNoViolations(container: HTMLElement) {
  // Guarda contra auditorias vazias: a página auditada TEM de ter conteúdo real.
  expect((container.textContent ?? '').trim().length).toBeGreaterThan(40);
  const results = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } },
  });
  const formatted = results.violations
    .map((violation) => {
      const nodes = violation.nodes
        .map((node) => node.html.replace(/\s+/g, ' ').slice(0, 160))
        .join('\n    ');
      return `${violation.id} (${violation.impact}): ${violation.help}\n    ${nodes}`;
    })
    .join('\n\n');
  expect(results.violations, `Violações de acessibilidade encontradas:\n${formatted}`).toEqual([]);
}

describe('acessibilidade automática (axe-core)', () => {
  // O gate de onboarding (setup primeiro) exige perfil concluído; semeamos um
  // perfil onboarded para continuar a auditar as páginas reais — nunca páginas vazias.
  beforeEach(async () => {
    await replaceAll({
      profile: { ...defaultProfile, onboarded: true, targetLanguage: 'en' },
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
    });
  });
  afterEach(() => cleanup());

  it('dashboard não tem violações axe', async () => {
    currentPath = '/';
    const { container } = renderAudited(<HomePage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('percurso (/learn) não tem violações axe', async () => {
    currentPath = '/learn';
    const { container } = renderAudited(<LearnPage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('revisão de vocabulário não tem violações axe', async () => {
    currentPath = '/review';
    const { container } = renderAudited(<ReviewPage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('praticar erros (/mistakes) sem erros pendentes não tem violações axe', async () => {
    currentPath = '/mistakes';
    const { container } = renderAudited(<MistakesPage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('praticar erros (/mistakes) com fila pendente não tem violações axe', async () => {
    await replaceAll({
      profile: { ...defaultProfile, onboarded: true, targetLanguage: 'en' },
      completions: [],
      attempts: [
        {
          id: 1,
          languageId: 'en',
          lessonId: 'greetings',
          exerciseId: 'greetings-e1',
          exerciseType: 'multiple-choice',
          category: 'Conversação',
          timestamp: '2026-11-29T10:00:00.000Z',
          correct: false,
          userAnswer: 'Good night',
          correctAnswer: 'Good morning',
          durationMs: 1200,
          xpAwarded: 0,
          source: 'lesson',
        },
      ],
      vocabulary: [],
      sessions: [],
    });
    currentPath = '/mistakes';
    const { container } = renderAudited(<MistakesPage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('tutor não tem violações axe', async () => {
    currentPath = '/tutor';
    const { container } = renderAudited(<TutorPage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('vocabulário não tem violações axe', async () => {
    currentPath = '/vocabulary';
    const { container } = renderAudited(<VocabularyPage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('progresso não tem violações axe', async () => {
    currentPath = '/progress';
    const { container } = renderAudited(<ProgressPage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('questão e confirmação do simulado não têm violações axe', async () => {
    currentPath = '/exames';
    const { container } = renderAudited(<ExamesPage />);
    await waitForReady();
    fireEvent.click(screen.getByRole('button', { name: /começar simulado/i }));
    await expectNoViolations(container);
    fireEvent.click(screen.getByRole('button', { name: 'Entregar' }));
    await expectNoViolations(container);
  }, 20_000);

  it('perfil não tem violações axe', async () => {
    currentPath = '/profile';
    const { container } = renderAudited(<ProfilePage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('definições não tem violações axe', async () => {
    currentPath = '/settings';
    const { container } = renderAudited(<SettingsPage />);
    await waitForReady();
    await expectNoViolations(container);
    container.querySelectorAll<HTMLDetailsElement>('details.group').forEach((detail) => { detail.open = true; });
    await expectNoViolations(container);
  }, 20_000);

  it('boas-vindas (entrada app-first) não tem violações axe', async () => {
    // Entrada para quem ainda não concluiu o setup: /welcome mostra as boas-vindas.
    await replaceAll({
      profile: { ...defaultProfile, onboarded: false, targetLanguage: 'en' },
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
    });
    currentPath = '/welcome';
    const { container } = renderAudited(<HomePage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('onboarding não tem violações axe', async () => {
    currentPath = '/onboarding';
    const { container } = renderAudited(<OnboardingPage />);
    await waitForReady();
    await expectNoViolations(container);
  }, 20_000);

  it('pergunta da lição não tem violações axe', async () => {
    currentPath = '/lesson/greetings';
    const lesson = getLesson('greetings') as Lesson;
    const { container } = renderAudited(<LessonPlayer lesson={lesson} />);
    await waitForReady();
    await screen.findByText('Exercício 1 de 7');
    await expectNoViolations(container);
  }, 20_000);
});
