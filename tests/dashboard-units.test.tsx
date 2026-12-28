// @vitest-environment jsdom
/**
 * FASE 3/4 — Painel reorganizado: objetivo diário, revisão, mapa de unidades.
 * Os estados das unidades vêm das conclusões guardadas — nunca de aparência.
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, defaultProfile } from '../components/AppContext';
import { AppShell } from '../components/AppShell';
import { replaceAll } from '../lib/db';
import HomePage from '../app/page';
import { lessonsFor } from '../lib/content';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
}));

afterEach(cleanup);

beforeEach(() => {
  push.mockClear();
  window.localStorage.clear();
});

const lessons = lessonsFor('en');
const a1Ids = lessons.filter((l) => l.level === 'A1').map((l) => l.id);
const completion = (lessonId: string) => ({
  languageId: 'en' as const,
  lessonId,
  completedAt: '2026-11-20T10:00:00.000Z',
  correctCount: 7,
  totalExercises: 7,
  xpAwarded: 25,
  durationMs: 60_000,
  mistakes: [],
});

async function seed(completions: Array<ReturnType<typeof completion>>) {
  await replaceAll({
    profile: { ...defaultProfile, onboarded: true, targetLanguage: 'en', displayName: 'Ana Beatriz' },
    completions,
    attempts: [],
    vocabulary: [],
    sessions: [],
  });
}

function renderDashboard() {
  return render(
    <AppProvider>
      <AppShell>
        <HomePage />
      </AppShell>
    </AppProvider>,
  );
}

describe('painel — hierarquia de aprendizagem', () => {
  it('apresenta o destaque de ponta a ponta e mantém o conteúdo centrado', async () => {
    await seed([]);
    renderDashboard();
    const hero = await screen.findByRole('region', { name: 'Boas-vindas ao teu espaço' });
    const main = hero.closest('main');
    expect(main?.className).not.toContain('max-w-5xl');
    expect(main?.className).not.toContain('px-4');
    expect(hero.className).not.toContain('rounded-4xl');
    expect(within(hero).getByRole('link', { name: /continuar a aprender/i })).toBeTruthy();
    expect(screen.getByText(/o teu objetivo de hoje/i).closest('.max-w-5xl')).toBeTruthy();
  });

  it('utilizador sem progresso: vê objetivo de hoje, mapa de unidades com a 1.ª disponível e CTA Começar', async () => {
    await seed([]);
    renderDashboard();

    // Objetivo diário com valores reais (0 de XP; CTA real para a próxima lição)
    expect(await screen.findByText(/o teu objetivo de hoje/i)).toBeTruthy();

    // Mapa de unidades presente; a unidade A1 disponível com ação Começar
    expect(screen.getByText(/o teu percurso/i)).toBeTruthy();
    const a1 = screen.getByRole('article', { name: /unidade 01/i });
    expect(within(a1).getByText(/disponível/i)).toBeTruthy();
    expect(within(a1).getByRole('link', { name: /começar/i })).toBeTruthy();
  });

  it('utilizador com progresso parcial: unidade A1 em curso com progresso real e unidade seguinte bloqueada', async () => {
    await seed([completion('greetings'), completion('numbers-time')]);
    renderDashboard();

    await waitFor(() => expect(screen.getByRole('article', { name: /unidade 01/i })).toBeTruthy());
    const a1 = screen.getByRole('article', { name: /unidade 01/i });
    expect(within(a1).getByText(/em curso/i)).toBeTruthy();
    expect(within(a1).getByText(/2 de \d+ lições/i)).toBeTruthy();
    expect(within(a1).getByRole('link', { name: /continuar/i })).toBeTruthy();

    const a2 = screen.getByRole('article', { name: /unidade 02/i });
    expect(within(a2).getByText(/bloqueada/i)).toBeTruthy();
    expect(within(a2).queryByRole('link', { name: /começar/i })).toBeNull();
  });

  it('resumo compacto sem duplicar o cabeçalho: tiles Estudo/Lições/Precisão/Palavras', async () => {
    await seed([completion('greetings')]);
    renderDashboard();

    const resumo = await screen.findByLabelText('Resumo de progresso');
    // Os quatro indicadores essenciais, calculados de dados reais.
    for (const label of ['Estudo', 'Lições', 'Precisão', 'Palavras']) {
      expect(within(resumo).getByText(label)).toBeTruthy();
    }
    // Sequência e XP total vivem apenas nos chips do hero — sem repetição.
    expect(within(resumo).queryByText('Sequência')).toBeNull();
    expect(within(resumo).queryByText('XP total')).toBeNull();
    // Ação principal do hero aponta para uma lição real.
    const ctas = screen.getAllByRole('link', { name: /continuar a aprender/i });
    expect(ctas[0].getAttribute('href')).toMatch(/^\/lesson\//);
  });

  it('unidade A1 concluída: estado concluída, progresso 100%, e A2 passa a disponível', async () => {
    await seed(a1Ids.map(completion));
    renderDashboard();

    await waitFor(() => expect(screen.getByRole('article', { name: /unidade 01/i })).toBeTruthy());
    const a1 = screen.getByRole('article', { name: /unidade 01/i });
    expect(within(a1).getByText(/concluída/i)).toBeTruthy();
    expect(within(a1).getByText(new RegExp(`${a1Ids.length} de ${a1Ids.length} lições`))).toBeTruthy();

    const a2 = screen.getByRole('article', { name: /unidade 02/i });
    expect(within(a2).getByText(/disponível/i)).toBeTruthy();
  });
});
