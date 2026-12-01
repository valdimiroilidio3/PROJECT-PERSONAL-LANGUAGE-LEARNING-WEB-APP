// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Persistência controlável: `failStores` faz o store falhar com um erro.
let failStores: string[] = [];
vi.mock('../lib/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/db')>();
  return {
    ...actual,
    putRecord: vi.fn((store: string, value: unknown) => {
      if (failStores.includes(store)) return Promise.reject(new Error(`falha simulada no store ${store}`));
      return actual.putRecord(store as never, value as never);
    }),
  };
});

import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import ReviewPage from '../app/review/page';
import { replaceAll } from '../lib/db';
import { createVocabularyItem } from '../lib/vocabulary';

import { selectOption, waitForButtonEnabled } from './interaction';

type AppApi = ReturnType<typeof useApp>;
let latest: AppApi | null = null;

function Probe() {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  return app.ready ? <ReviewPage /> : null;
}

async function resetStore() {
  await replaceAll({ profile: defaultProfile, completions: [], attempts: [], vocabulary: [], sessions: [] });
}

async function renderReview() {
  latest = null;
  render(
    <AppProvider>
      <Probe />
    </AppProvider>,
  );
  await waitFor(() => expect(latest?.ready).toBe(true));
}

async function seedWord(term: string, translation: string) {
  const item = createVocabularyItem(
    { term, translation, example: `I want ${term}, please.`, context: 'Restaurante' },
    { source: 'manual', languageId: 'en', now: new Date('2026-01-01T00:00:00.000Z') },
  );
  await act(async () => {
    await latest!.addVocabulary(item);
  });
  return item;
}

async function answerTyped(text: string) {
  const input = await screen.findByLabelText(/Escreve/);
  fireEvent.change(input, { target: { value: text } });
  // O botão "Verificar" começa desativado até o input ter texto — espera-o,
  // em vez de clicar no vazio sob carga de CI.
  await waitForButtonEnabled('Verificar');
  fireEvent.click(screen.getByRole('button', { name: 'Verificar' }));
}

describe('review setup — lista de pendentes', () => {
  beforeEach(async () => {
    failStores = [];
    await resetStore();
  });
  afterEach(() => cleanup());

  it('mostra as palavras prioritárias com o estado real, sem inventar dados', async () => {
    await renderReview();
    await seedWord('apple', 'maçã');
    await seedWord('banana', 'banana');

    expect(await screen.findByText('Palavras que pedem atenção')).toBeTruthy();
    // As duas palavras novas aparecem com o significado e a etiqueta de estado real.
    expect(screen.getAllByText('apple').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('maçã').length).toBeGreaterThanOrEqual(1);
    // 'banana' é termo e tradução — visível em ambos os papéis, sem duplicados quebrados.
    expect(screen.getAllByText('banana').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Nova').length).toBeGreaterThanOrEqual(2);
    // Link honesto para o caderno completo.
    expect(screen.getByRole('link', { name: /caderno completo/i })).toBeTruthy();
  });
});

describe('smart review session', () => {
  beforeEach(async () => {
    failStores = [];
    await resetStore();
  });
  afterEach(() => cleanup());

  it('persists the grade before advancing and records exactly one attempt with XP', async () => {
    await renderReview();
    const item = await seedWord('apple', 'maçã');

    fireEvent.click(await screen.findByRole('button', { name: /Começar sessão/ }));
    // Caderno com uma só palavra → a carta cai para escrita (sem distratores suficientes).
    await answerTyped('maçã');

    expect(await screen.findByText(/Boa! \+1 XP/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Ver resumo/ }));

    expect(await screen.findByText('Sessão concluída')).toBeTruthy();
    const saved = latest!.vocabulary.find((word) => word.id === item.id);
    expect(saved?.correctCount).toBe(1);
    expect(saved?.history).toHaveLength(1);
    const reviewAttempts = latest!.attempts.filter((attempt) => attempt.exerciseId === `review-${item.id}`);
    expect(reviewAttempts).toHaveLength(1);
    expect(reviewAttempts[0].correct).toBe(true);
    expect(reviewAttempts[0].xpAwarded).toBe(1);
  }, 20_000);

  it('save failure: shows the error, persists nothing and keeps the card', async () => {
    await renderReview();
    const item = await seedWord('banana', 'banana');

    fireEvent.click(await screen.findByRole('button', { name: /Começar sessão/ }));
    failStores = ['vocabulary']; // a partir daqui a gravação da palavra falha
    await answerTyped('banana');

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText(/Boa!/)).toBeNull();
    const saved = latest!.vocabulary.find((word) => word.id === item.id);
    expect(saved?.correctCount).toBe(0);
    expect(saved?.history ?? []).toHaveLength(0);
    expect(latest!.attempts.filter((attempt) => attempt.exerciseId === `review-${item.id}`)).toHaveLength(0);
    // A carta continua por responder — o aluno pode tentar de novo.
    expect(screen.getByRole('button', { name: 'Verificar' })).toBeTruthy();
    failStores = [];
  }, 20_000);

  it('wrong answer enters the consolidation round without re-grading SRS', async () => {
    await renderReview();
    const item = await seedWord('cherry', 'cereja');

    fireEvent.click(await screen.findByRole('button', { name: /Começar sessão/ }));
    await answerTyped('uva'); // propositadamente errada

    expect(await screen.findByText('Ainda não.')).toBeTruthy();
    // A escrita no contexto segue a confirmação por promise — espera-a em vez de a assumir síncrona.
    await waitFor(() => expect(latest!.vocabulary.find((word) => word.id === item.id)?.incorrectCount).toBe(1));

    // Última carta da ronda principal → botão leva à ronda de consolidação.
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }));
    expect(await screen.findByText(/Ronda de consolidação/)).toBeTruthy();

    await answerTyped('cereja'); // agora certa — mas sem novo grade SRS
    expect(await screen.findByText(/A palavra está a assentar/)).toBeTruthy();

    await waitFor(() => expect(latest!.attempts.filter((attempt) => attempt.exerciseId === `review-${item.id}`)).toHaveLength(2));
    const saved = latest!.vocabulary.find((word) => word.id === item.id);
    expect(saved?.correctCount).toBe(0); // a ronda de erros nunca reclassifica a palavra
    expect(saved?.incorrectCount).toBe(1);
    expect(saved?.familiarity).toBe(0);
    const reviewAttempts = latest!.attempts.filter((attempt) => attempt.exerciseId === `review-${item.id}`);
    expect(reviewAttempts[0].correct).toBe(false);
    expect(reviewAttempts[1].correct).toBe(true);
    expect(reviewAttempts[1].xpAwarded).toBe(0); // consolidação não dá XP
  }, 20_000);
});
