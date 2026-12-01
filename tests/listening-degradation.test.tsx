// @vitest-environment jsdom
/**
 * Audição sem síntese de fala no browser (jsdom não tem window.speechSynthesis).
 * A app tem de degradar com honestidade: explicar que o áudio não é possível
 * e nunca fingir um botão de áudio que não faz nada.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { act, useEffect, type ReactNode } from 'react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { LessonPlayer } from '../components/LessonPlayer';
import ReviewPage from '../app/review/page';
import { replaceAll } from '../lib/db';
import { createVocabularyItem } from '../lib/vocabulary';
import { createLesson, listen, v } from '../lib/content/builders';
import { speechSynthesisSupported } from '../lib/speech';
import type { Lesson } from '../lib/types';

import { waitForButtonEnabled } from './interaction';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/review',
}));

type AppApi = ReturnType<typeof useApp>;
let latest: AppApi | null = null;

function Probe({ children }: { children: ReactNode }) {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  if (!app.ready) return null;
  return <>{children}</>;
}

afterEach(() => cleanup());

describe('audição sem áudio no browser (degradação honesta)', () => {
  beforeEach(async () => {
    await replaceAll({
      profile: { ...defaultProfile, onboarded: true, targetLanguage: 'en' },
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
    });
  });

  it('jsdom não expõe speechSynthesis — o cenário de degradação é real neste teste', () => {
    expect(speechSynthesisSupported()).toBe(false);
  });

  it('lição: exercício de escuta explica a falta de áudio em vez de sugerir que este existe', async () => {
    const lesson: Lesson = createLesson(
      {
        id: 'teste-escuta',
        title: 'Escuta de teste',
        subtitle: 'Subtítulo',
        objective: 'Ouviste e distinguiste duas frases.',
        level: 'A1',
        category: 'Teste',
        minutes: 2,
        xp: 25,
        vocabulary: [
          v('good morning', 'bom dia', 'Good morning! How are you?', 'Saudações'),
          v('good night', 'boa noite', 'Good night, sleep well.', 'Saudações'),
          v('good evening', 'boa tarde', 'Good evening, everyone.', 'Saudações'),
          v('hello', 'olá', 'Hello, my name is Ana.', 'Saudações'),
        ],
      },
      [listen('Good morning! How are you?', 'O que ouviste?', ['Good morning! How are you?', 'Good night! Sleep well.'], 0, 'A frase começa com “Good morning”.')],
      'en',
    );

    render(
      <AppProvider>
        <Probe>
          <LessonPlayer lesson={lesson} />
        </Probe>
      </AppProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Começar lição/ }));

    // Sem síntese no browser: aviso honesto, sem o convite “Ouve quantas vezes…”.
    expect(await screen.findByText(/Este browser não consegue reproduzir áudio/)).toBeTruthy();
    expect(screen.queryByText(/Ouve quantas vezes quiseres/)).toBeNull();

    // O exercício continua a poder ser respondido; a transcrição só aparece no feedback.
    expect(screen.queryByText(/Transcrição:/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Good morning! How are you?' }));
    await waitForButtonEnabled('Verificar resposta');
    fireEvent.click(await screen.findByRole('button', { name: 'Verificar resposta' }));
    expect(await screen.findByText(/Transcrição:/)).toBeTruthy();
  }, 20_000);

  it('revisão: carta de audição cai para texto com aviso, em vez de botão morto', async () => {
    // Quatro palavras novas; a fila é estável (prioridade empatada → id).
    render(
      <AppProvider>
        <Probe>
          <ReviewPage />
        </Probe>
      </AppProvider>,
    );
    await waitFor(() => expect(latest?.ready).toBe(true));
    const seeds: Array<[string, string]> = [
      ['apple', 'maçã'],
      ['banana', 'banana'],
      ['cherry', 'cereja'],
      ['delta', 'uva'],
    ];
    for (const [term, translation] of seeds) {
      const item = createVocabularyItem(
        { term, translation, example: `I like ${term}.`, context: 'Comida' },
        { source: 'manual', languageId: 'en', now: new Date('2026-01-01T00:00:00.000Z') },
      );
      await act(async () => {
        await latest!.addVocabulary(item);
      });
    }

    fireEvent.click(await screen.findByRole('button', { name: /Começar sessão/ }));

    // 1.ª carta — reconhecimento ('apple')
    expect(await screen.findByRole('heading', { name: 'apple' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'maçã' }));
    await waitForButtonEnabled('Verificar');
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/ }));

    // 2.ª carta — escrita ('banana')
    expect(await screen.findByRole('heading', { name: 'banana' })).toBeTruthy();
    fireEvent.change(await screen.findByLabelText(/Escreve/), { target: { value: 'banana' } });
    await waitForButtonEnabled('Verificar');
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/ }));

    // 3.ª carta — tradução ('cherry')
    expect(await screen.findByRole('heading', { name: 'cereja' })).toBeTruthy();
    fireEvent.change(await screen.findByLabelText(/Escreve/), { target: { value: 'cherry' } });
    await waitForButtonEnabled('Verificar');
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }));
    fireEvent.click(await screen.findByRole('button', { name: /Continuar/ }));

    // 4.ª carta — audição: sem síntese no browser, cai para texto com aviso honesto.
    expect(await screen.findByText(/Audição indisponível neste browser/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'delta' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ouvir a palavra' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'uva' }));
    await waitForButtonEnabled('Verificar');
    fireEvent.click(screen.getByRole('button', { name: 'Verificar' }));
    expect(await screen.findByText(/Boa! \+1 XP/)).toBeTruthy();
  }, 25_000);
});
