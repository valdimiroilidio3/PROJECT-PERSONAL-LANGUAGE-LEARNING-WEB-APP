// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../components/AppContext';
import OnboardingPage from '../app/onboarding/page';
import { ONBOARDING_DRAFT_KEY, defaultDraft } from '../lib/onboarding';
import { readKv, writeKv } from '../lib/db';
import { lessonsFor } from '../lib/content';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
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

function renderOnboarding() {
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

async function goToLanguageStep() {
  // Apresentação da Nori: duas falas, avança por clique.
  fireEvent.click(await screen.findByRole('button', { name: /^continuar$/i }));
  fireEvent.click(await screen.findByRole('button', { name: /vamos às perguntas/i }));
  await screen.findByText(/que língua queres aprender\?/i);
}

async function goToGoalStep() {
  await goToLanguageStep();
  fireEvent.click(screen.getByRole('button', { name: /^continuar$/i })); // língua (inglês pré-selecionado)
  await screen.findByText(/para que queres aprender\?/i);
}

describe('fluxo de onboarding (integração)', () => {
  beforeEach(async () => {
    push.mockClear();
    await writeKv(ONBOARDING_DRAFT_KEY, null);
  });

  afterEach(() => {
    cleanup();
  });

  it('fluxo completo: escolhas → plano → preparação → conclusão persistida e navegação', async () => {
    renderOnboarding();
    await waitForReady();

    // apresentação da Nori → língua
    await goToLanguageStep();
    await screen.findByRole('button', { name: /inglês/i });

    // língua — inglês vem pré-selecionado; o botão continua ativo
    expect(screen.getByRole('button', { name: /inglês/i }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));

    // objetivo — obrigatório
    expect(screen.getByRole('button', { name: /^continuar$/i }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /viajar pelo mundo/i }));
    expect(screen.getByRole('button', { name: /^continuar$/i }).hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));

    // nível — obrigatório (autoavaliação honesta)
    fireEvent.click(screen.getByRole('button', { name: /conheço algumas palavras/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));

    // fonte — opcional, saltar sem responder
    fireEvent.click(screen.getByRole('button', { name: /saltar esta pergunta/i }));

    // desafios — múltipla escolha com toggle
    fireEvent.click(screen.getByRole('button', { name: /medo de cometer erros/i }));
    fireEvent.click(screen.getByRole('button', { name: /ninguém para praticar/i }));
    fireEvent.click(screen.getByRole('button', { name: /medo de cometer erros/i })); // desmarca
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));

    // meta diária — default 10 min
    expect(screen.getByRole('button', { name: /10 minutos/i }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));

    // plano — resumo com dados reais do currículo
    expect(screen.getByText('O teu caminho começa aqui.')).toBeTruthy();
    expect(screen.getByText(lessonsFor('en')[0].title)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /estou pronto/i }));

    // preparação — executa o trabalho de verdade e só depois liberta a entrada
    expect(await screen.findByText('A preparar o teu curso…')).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Estás pronto para começar!')).toBeTruthy(), { timeout: 10_000 });
    fireEvent.click(screen.getByRole('button', { name: /começar a aprender/i }));

    await waitFor(() => expect(latest?.profile.onboarded).toBe(true));
    expect(latest?.profile.goal).toBe('travel');
    expect(latest?.profile.level).toBe('elementary');
    expect(latest?.profile.targetLanguage).toBe('en');
    expect(latest?.profile.dailyGoalMinutes).toBe(10);
    expect(latest?.profile.recommendedLessonId).toBe(lessonsFor('en')[0].id);
    expect(latest?.profile.challenges).toEqual(['no-partner']);
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/');
    // rascunho consumido
    expect(await readKv(ONBOARDING_DRAFT_KEY)).toEqual(null);
  });

  it('recarregar retoma um onboarding incompleto', async () => {
    await writeKv(ONBOARDING_DRAFT_KEY, {
      ...defaultDraft(),
      step: 'goal',
      targetLanguage: 'es',
      goal: 'work',
    });
    renderOnboarding();
    await waitForReady();
    expect(screen.getByText('Para que queres aprender?')).toBeTruthy();
    expect(screen.getByRole('button', { name: /conseguir melhores oportunidades/i }).getAttribute('aria-pressed')).toBe('true');
  });

  it('voltar preserva as respostas dadas', async () => {
    renderOnboarding();
    await waitForReady();
    await goToGoalStep();
    fireEvent.click(screen.getByRole('button', { name: /estudar e aprender mais/i }));
    fireEvent.click(screen.getByRole('button', { name: /voltar ao passo anterior/i }));
    expect(screen.getByText('Que língua queres aprender?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    expect(screen.getByRole('button', { name: /estudar e aprender mais/i }).getAttribute('aria-pressed')).toBe('true');
  });

  it('duplo clique no CTA final não conclui duas vezes', async () => {
    renderOnboarding();
    await waitForReady();
    await goToGoalStep();
    fireEvent.click(screen.getByRole('button', { name: /viajar pelo mundo/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    fireEvent.click(screen.getByRole('button', { name: /conheço algumas palavras/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    fireEvent.click(screen.getByRole('button', { name: /saltar esta pergunta/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    fireEvent.click(screen.getByRole('button', { name: /estou pronto/i }));
    await waitFor(() => expect(screen.getByText('Estás pronto para começar!')).toBeTruthy(), { timeout: 10_000 });
    const cta = screen.getByRole('button', { name: /começar a aprender/i });
    fireEvent.click(cta);
    fireEvent.click(cta);
    await waitFor(() => expect(push).toHaveBeenCalledTimes(1));
  });
  it('conclusão com armazenamento indisponível mostra erro; o rascunho sobrevive e o retry entra na app', async () => {
    renderOnboarding();
    await waitForReady();
    await goToGoalStep();
    fireEvent.click(screen.getByRole('button', { name: /comunicar no dia a dia/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    fireEvent.click(screen.getByRole('button', { name: /iniciante absoluto/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i }));
    fireEvent.click(screen.getByRole('button', { name: /saltar esta pergunta/i }));
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i })); // desafios (vazio)
    fireEvent.click(screen.getByRole('button', { name: /^continuar$/i })); // meta diária

    // força falha de escrita do perfil a partir daqui
    const db = await import('../lib/db');
    const originalWriteKv = db.writeKv;
    const spy = vi.spyOn(db, 'writeKv').mockImplementation((key: string, value: unknown) => {
      if (key === 'profile') return Promise.reject(new Error('quota exceeded'));
      return originalWriteKv(key, value);
    });

    fireEvent.click(screen.getByRole('button', { name: /estou pronto/i }));
    const alert = await screen.findByRole('alert', {}, { timeout: 10_000 });
    expect(alert.textContent).toMatch(/não foi possível guardar/i);
    expect(push).not.toHaveBeenCalled();

    // O rascunho continua em memória React durante o erro; a UI oferece a recuperação.
    expect(screen.getByRole('button', { name: /tentar novamente/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /voltar às minhas escolhas/i })).toBeTruthy();

    spy.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    await waitFor(() => expect(screen.getByText('Estás pronto para começar!')).toBeTruthy(), { timeout: 10_000 });
    fireEvent.click(screen.getByRole('button', { name: /começar a aprender/i }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
  });

});
