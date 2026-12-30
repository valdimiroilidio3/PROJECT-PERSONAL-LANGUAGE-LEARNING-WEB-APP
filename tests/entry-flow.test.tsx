// @vitest-environment jsdom
/**
 * FASE 10 — Fluxo de entrada app-first.
 * Cobre: novo utilizador (splash → boas-vindas), decisões dos CTAs, splash
 * única (não reaparece em navegação), utilizador existente com progresso,
 * sessão sem dados privados expostos, teclado e movimento reduzido.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { AppShell } from '../components/AppShell';
import { replaceAll } from '../lib/db';
import EntrarPage from '../app/entrar/page';
import HomePage from '../app/page';

const push = vi.fn();
const replace = vi.fn();
let currentPath = '/';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => currentPath,
}));

type AppApi = ReturnType<typeof useApp>;
let latest: AppApi | null = null;

function Probe({ children }: { children: ReactNode }) {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  return <AppShell>{children}</AppShell>;
}

function renderAt(path: string, options: ReactNode = <p>conteúdo protegido</p>) {
  currentPath = path;
  latest = null;
  return render(
    <AppProvider>
      <Probe>{options}</Probe>
    </AppProvider>,
  );
}

async function seedProfile({ onboarded, displayName }: { onboarded: boolean; displayName?: string }) {
  await replaceAll({
    profile: { ...defaultProfile, onboarded, targetLanguage: 'en', displayName },
    completions: [
      {
        lessonId: 'greetings',
        languageId: 'en',
        completedAt: '2026-11-20T10:00:00.000Z',
        xpAwarded: 25,
        correctCount: 7,
        totalExercises: 7,
        firstCompletion: true,
      },
    ],
    attempts: [],
    vocabulary: [],
    sessions: [],
  });
}

describe('fluxo de entrada app-first', () => {
  beforeEach(async () => {
    push.mockClear();
    replace.mockClear();
    currentPath = '/';
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('1+2 · novo utilizador vê a splash primeiro e, quando a app está pronta, as boas-vindas sem flash', async () => {
    await seedProfile({ onboarded: false });
    renderAt('/welcome');
    // A splash está imediatamente presente (antes de ready).
    expect(screen.getByRole('status', { name: 'Lumio English — a abrir' })).toBeTruthy();

    // Quando a app fica pronta, a splash dá lugar às boas-vindas.
    expect(await screen.findByRole('heading', { name: /lumio english/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /começar/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /já tenho conta/i })).toBeTruthy();
    await waitFor(() =>
      expect(screen.queryByRole('status', { name: 'Lumio English — a abrir' })).toBeNull(),
      { timeout: 7_000 },
    );
    // Sem chrome de app autenticada nem conteúdo protegido.
    expect(screen.queryByText('conteúdo protegido')).toBeNull();
  }, 10_000);

  it('3 · “Começar” inicia o onboarding', async () => {
    await seedProfile({ onboarded: false });
    renderAt('/welcome');
    fireEvent.click(await screen.findByRole('button', { name: /começar/i }));
    expect(push).toHaveBeenCalledWith('/onboarding');
  });

  it('4 · “Já tenho conta” encaminha para o fluxo de entrada existente (/entrar)', async () => {
    await seedProfile({ onboarded: false });
    renderAt('/welcome');
    fireEvent.click(await screen.findByRole('button', { name: /já tenho conta/i }));
    expect(push).toHaveBeenCalledWith('/entrar');
  });

  it('2b · / sem perfil redireciona para /welcome (a app nunca mostra boas-vindas na raiz)', async () => {
    await seedProfile({ onboarded: false });
    renderAt('/');
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/welcome'));
    // Sem conteúdo protegido enquanto redireciona.
    expect(screen.queryByText('conteúdo protegido')).toBeNull();
  });

  it('10 · utilizador existente chega ao seu dashboard com o progresso preservado (sem boas-vindas)', async () => {
    await seedProfile({ onboarded: true, displayName: 'Ana Beatriz' });
    renderAt('/', <HomePage />);
    // O painel oferece o CTA "Continuar a aprender" no hero e no cartão objetivo — pelo menos um tem de existir.
    expect((await screen.findAllByRole('link', { name: /continuar a aprender/i })).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /já tenho conta/i })).toBeNull();
    // O progresso guardado conta: XP/conclusões refletem a atividade semeada.
    expect(latest?.profile.onboarded).toBe(true);
    expect(latest?.allCompletions.map((item) => item.lessonId)).toContain('greetings');
  });

  it('11 · /entrar sem sessão disponível não expõe dados pessoais do perfil', async () => {
    await seedProfile({ onboarded: false, displayName: 'Ana Beatriz Secreta' });
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async () => new Response('unavailable', { status: 503 })) as unknown as typeof fetch;
    try {
      render(<EntrarPage />);
      expect(await screen.findByText(/a conta não está disponível neste ambiente/i)).toBeTruthy();
      expect(screen.queryByText(/Ana Beatriz Secreta/)).toBeNull();
      expect(document.body.textContent).not.toContain('Ana Beatriz Secreta');
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('13 · os CTAs das boas-vindas são botões reais, operáveis por teclado (Enter/Espaço nativos)', async () => {
    await seedProfile({ onboarded: false });
    renderAt('/welcome');
    const comecar = await screen.findByRole('button', { name: /começar/i });
    const entrar = screen.getByRole('button', { name: /já tenho conta/i });
    expect(comecar.tagName).toBe('BUTTON');
    expect(entrar.tagName).toBe('BUTTON');
    // Focáveis por teclado e com nome acessível não vazio.
    expect(comecar.getAttribute('tabindex')).not.toBe('-1');
    expect(comecar.textContent?.trim().length).toBeGreaterThan(0);
    comecar.focus();
    expect(document.activeElement).toBe(comecar);
    entrar.focus();
    expect(document.activeElement).toBe(entrar);
  });

  it('15 · com movimento reduzido, as boas-vindas funcionam na mesma', async () => {
    window.localStorage.setItem('lumio.reduceMotion', 'true');
    await seedProfile({ onboarded: false });
    renderAt('/welcome');
    fireEvent.click(await screen.findByRole('button', { name: /começar/i }));
    expect(push).toHaveBeenCalledWith('/onboarding');
  });

  it('16 · a splash não reaparece ao navegar internamente para /onboarding', async () => {
    await seedProfile({ onboarded: false });
    const view = renderAt('/welcome');
    expect(await screen.findByRole('heading', { name: /lumio english/i })).toBeTruthy();
    await waitFor(() =>
      expect(screen.queryByRole('status', { name: 'Lumio English — a abrir' })).toBeNull(),
      { timeout: 7_000 },
    );

    currentPath = '/onboarding';
    view.rerender(
      <AppProvider>
        <Probe>
          <p>conteúdo de onboarding</p>
        </Probe>
      </AppProvider>,
    );
    expect(screen.getByText('conteúdo de onboarding')).toBeTruthy();
    expect(screen.queryByRole('status', { name: 'Lumio English — a abrir' })).toBeNull();
  }, 10_000);
});
