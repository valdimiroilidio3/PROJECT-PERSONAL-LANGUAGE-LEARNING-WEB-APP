// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import MistakesPage from '../app/mistakes/page';
import { replaceAll } from '../lib/db';

import { waitForButtonEnabled } from './interaction';

type AppApi = ReturnType<typeof useApp>;
let latest: AppApi | null = null;

function Probe() {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  return app.ready ? <MistakesPage /> : null;
}

function renderApp() {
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

async function seedWrongAttempts() {
  await act(async () => {
    await latest!.recordAttempt({
      lessonId: 'greetings',
      exerciseId: 'greetings-e1',
      exerciseType: 'multiple-choice',
      category: 'Conversação',
      correct: false,
      userAnswer: 'Good night',
      correctAnswer: 'Good morning',
      durationMs: 1000,
      xpAwarded: 0,
      source: 'lesson',
    });
    await latest!.recordAttempt({
      lessonId: 'greetings',
      exerciseId: 'greetings-e2',
      exerciseType: 'translation',
      category: 'Conversação',
      correct: false,
      userAnswer: 'Wrong answer',
      correctAnswer: 'My name is Ana',
      durationMs: 1000,
      xpAwarded: 0,
      source: 'lesson',
    });
  });
}

beforeEach(async () => {
  await replaceAll({ profile: defaultProfile, completions: [], attempts: [], vocabulary: [], sessions: [] });
});

afterEach(() => {
  cleanup();
});

describe('Praticar os meus erros — fluxo completo', () => {
  it('mostra estado vazio quando não há erros pendentes', async () => {
    renderApp();
    await waitForReady();
    expect(screen.getByText('Sem erros por praticar')).toBeTruthy();
  });

  it('reconstrói a sessão a partir das tentativas, corrige o que sabe e mantém o resto', async () => {
    const view = renderApp();
    await waitForReady();
    await seedWrongAttempts();

    await waitFor(() => expect(screen.getByRole('heading', { name: 'exercícios pendentes' })).toBeTruthy());

    // Responde ao exercício visível (a ordem pode variar com timestamps iguais — irrelevante para a semântica).
    const answer = async (correct: boolean) => {
      if (screen.queryByText('____! How are you?')) {
        fireEvent.click(screen.getByRole('button', { name: correct ? 'Good morning' : 'Good night' }));
        await waitForButtonEnabled('Verificar resposta');
        fireEvent.click(await screen.findByRole('button', { name: 'Verificar resposta' }));
        return;
      }
      const input = screen.getByLabelText('A tua resposta');
      fireEvent.change(input, { target: { value: correct ? 'My name is Ana' : 'Resposta errada' } });
      await waitForButtonEnabled('Verificar resposta');
      fireEvent.click(await screen.findByRole('button', { name: 'Verificar resposta' }));
    };

    fireEvent.click(screen.getByRole('button', { name: /Começar sessão/ }));
    await screen.findByText('Exercício 1 de 2');
    await answer(true);
    await screen.findByText(/Boa!/, undefined, { timeout: 3000 });
    fireEvent.click(screen.getByRole('button', { name: /Próximo exercício/ }));

    await screen.findByText('Exercício 2 de 2');
    await answer(false);
    await screen.findByText(/Ainda não é desta/);
    expect(screen.getByText(/Resposta correta:/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Ver resultado/ }));

    // Resumo real: 1 resolvido de 2; nenhuma conclusão/XP criada.
    await screen.findByText('Prática concluída');
    expect(screen.getByText('1/2')).toBeTruthy();
    expect(screen.getByText(/continua pendente/)).toBeTruthy();
    expect(latest?.completions).toHaveLength(0);
    expect(latest?.attempts.filter((item) => item.source === 'practice')).toHaveLength(2);

    // Voltar ao setup: apenas o exercício ainda errado permanece na fila.
    fireEvent.click(screen.getByRole('button', { name: /Praticar novamente/ }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'exercício pendente' })).toBeTruthy());

    // Segunda sessão: acertar e ficar com fila vazia (estado persiste no registo).
    fireEvent.click(screen.getByRole('button', { name: /Começar sessão/ }));
    await screen.findByText('Exercício 1 de 1');
    answer(true);
    await screen.findByText(/Boa!/, undefined, { timeout: 3000 });
    fireEvent.click(screen.getByRole('button', { name: /Ver resultado/ }));
    await screen.findByText('Erros resolvidos!');

    // Remontagem (refresh simulado): a fila está persistentemente vazia.
    view.unmount();
    cleanup();
    renderApp();
    await waitForReady();
    await waitFor(() => expect(screen.getByText('Sem erros por praticar')).toBeTruthy());
    expect(latest?.attempts.filter((item) => item.source === 'practice')).toHaveLength(3);
    expect(latest?.completions).toHaveLength(0);
  }, 30_000);
});
