// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../components/AppContext';
import OnboardingPage from '../app/onboarding/page';
import { ONBOARDING_DRAFT_KEY, defaultDraft } from '../lib/onboarding';
import { writeKv } from '../lib/db';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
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

describe('FASE 8 — introdução cinematográfica (passo boas-vindas do onboarding)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await writeKv(ONBOARDING_DRAFT_KEY, null);
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renderiza o conteúdo original: título acessível, texto secundário, CTA e Nori', async () => {
    renderIntro();
    await waitForReady();

    expect(screen.getByRole('heading', { name: 'Vamos aprender uma nova língua?' })).toBeTruthy();
    expect(screen.getByText(/um pouco de prática todos os dias/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /vamos começar/i })).toBeTruthy();
    expect(screen.getByRole('img', { name: /nori, o robô tutor/i })).toBeTruthy();
    // O CTA nunca nasce desativado — a animação não bloqueia a interação.
    expect(screen.getByRole('button', { name: /vamos começar/i }).hasAttribute('disabled')).toBe(false);
    expect(defaultDraft().step).toBe('welcome');
  });

  it('clicar em "Vamos começar" avança para o passo de língua (fluxo de onboarding intacto)', async () => {
    renderIntro();
    await waitForReady();

    fireEvent.click(screen.getByRole('button', { name: /vamos começar/i }));
    // O CTA fica ocupado durante a saída curta, sem duplo clique nem salto.
    await waitFor(() => expect(screen.getByRole('button', { name: /a começar|vamos começar/i }).getAttribute('aria-busy')).toBe('true'));
    expect(await screen.findByText(/que língua queres aprender\?/i)).toBeTruthy();
  });

  it('com movimento reduzido, o conteúdo está imediatamente acessível e a navegação é instantânea', async () => {
    window.localStorage.setItem('lumio.reduceMotion', 'true');
    renderIntro();
    await waitForReady();

    fireEvent.click(screen.getByRole('button', { name: /vamos começar/i }));
    // Sem espera por animações: o passo seguinte fica disponível de imediato.
    await waitFor(() => expect(screen.getByText(/que língua queres aprender\?/i)).toBeTruthy());
  });

  it('Nori ganha animação viva apenas fora de movimento reduzido', async () => {
    const { unmount } = renderIntro();
    await waitForReady();
    expect(screen.getByRole('img', { name: /nori, o robô tutor/i }).classList.contains('nori-float')).toBe(true);

    unmount();
    window.localStorage.setItem('lumio.reduceMotion', 'true');
    renderIntro();
    await waitForReady();
    await waitFor(() =>
      expect(screen.getByRole('img', { name: /nori, o robô tutor/i }).classList.contains('nori-float')).toBe(false),
    );
  });

  it('pointer parallax não rebenta em jsdom (eventos de rato no palco)', async () => {
    renderIntro();
    await waitForReady();
    const stage = screen.getByRole('heading', { name: 'Vamos aprender uma nova língua?' }).closest('section');
    expect(stage).toBeTruthy();
    fireEvent.mouseMove(stage!, { clientX: 120, clientY: 80 });
    fireEvent.mouseMove(stage!, { clientX: 480, clientY: 300 });
    fireEvent.mouseLeave(stage!);
    expect(screen.getByRole('button', { name: /vamos começar/i })).toBeTruthy();
  });
});
