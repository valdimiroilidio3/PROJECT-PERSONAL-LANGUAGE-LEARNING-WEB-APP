// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../components/AppContext';
import OnboardingPage from '../app/onboarding/page';
import { ONBOARDING_DRAFT_KEY, defaultDraft } from '../lib/onboarding';
import { writeKv } from '../lib/db';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/onboarding',
}));

type AppApi = ReturnType<typeof useApp>;
let latest: AppApi | null = null;

function Probe() {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  return app.ready ? <OnboardingPage /> : null;
}

function renderIntro() {
  latest = null;
  return render(
    <AppProvider>
      <Probe />
    </AppProvider>,
  );
}

async function waitForReady() {
  await waitFor(() => expect(latest?.ready).toBe(true));
}

describe('apresentação da Nori (passo "intro" do onboarding)', () => {
  beforeEach(async () => {
    push.mockClear();
    window.localStorage.clear();
    await writeKv(ONBOARDING_DRAFT_KEY, null);
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('mostra a Nori e a primeira fala; o CTA nunca avança sozinho', async () => {
    renderIntro();
    await waitForReady();

    expect(screen.getByRole('img', { name: /nori, a loba mascote/i })).toBeTruthy();
    expect(screen.getByText(/eu sou a nori/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^continuar$/i })).toBeTruthy();
    // A segunda fala ainda não apareceu — a progressão é controlada pelo utilizador.
    expect(screen.queryByText(/perguntas rápidas/i)).toBeNull();
    expect(defaultDraft().step).toBe('intro');
  });

  it('Voltar regressa às boas-vindas (/) sem perder o rascunho', async () => {
    renderIntro();
    await waitForReady();

    fireEvent.click(screen.getByRole('button', { name: /voltar às boas-vindas/i }));
    expect(push).toHaveBeenCalledWith('/');
  });

  it('as duas falas avançam por clique do utilizador; a última leva às perguntas', async () => {
    renderIntro();
    await waitForReady();

    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    expect(await screen.findByText(/perguntas rápidas/i)).toBeTruthy();
    expect(screen.queryByText(/eu sou a nori/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /vamos às perguntas/i }));
    expect(await screen.findByText(/que língua queres aprender\?/i)).toBeTruthy();
  });

  it('com movimento reduzido, o conteúdo está imediatamente acessível', async () => {
    window.localStorage.setItem('lumio.reduceMotion', 'true');
    renderIntro();
    await waitForReady();

    expect(screen.getByText(/eu sou a nori/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    expect(await screen.findByText(/perguntas rápidas/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /vamos às perguntas/i }));
    expect(await screen.findByText(/que língua queres aprender\?/i)).toBeTruthy();
  });

  it('Nori tem animação viva apenas fora de movimento reduzido', async () => {
    const { unmount } = renderIntro();
    await waitForReady();
    // A preferência de movimento é lida num efeito — esperar por ela.
    await waitFor(() => expect(screen.getByRole('img', { name: /nori, a loba mascote/i }).classList.contains('nori-reaction-greet')).toBe(true));

    unmount();
    window.localStorage.setItem('lumio.reduceMotion', 'true');
    renderIntro();
    await waitForReady();
    await waitFor(() => expect(screen.getByRole('img', { name: /nori, a loba mascote/i }).classList.contains('nori-reaction-greet')).toBe(false));
  });
});
