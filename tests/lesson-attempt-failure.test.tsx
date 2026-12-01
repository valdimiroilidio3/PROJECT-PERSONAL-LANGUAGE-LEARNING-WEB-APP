// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Attempts (and only attempts) fail; the lesson completion itself must still succeed.
vi.mock('../lib/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/db')>();
  return {
    ...actual,
    putRecord: vi.fn((store: string, value: unknown) => {
      if (store === 'attempts') return Promise.reject(new Error('disk full: attempts'));
      return actual.putRecord(store as never, value as never);
    }),
  };
});

import { AppProvider, useApp } from '../components/AppContext';
import { LessonPlayer } from '../components/LessonPlayer';
import { getLesson } from '../lib/content';
import { correctAnswerOf } from '../lib/scoring';
import type { Exercise, Lesson } from '../lib/types';

import { waitForButtonEnabled } from './interaction';

type AppApi = ReturnType<typeof useApp>;
const lesson = getLesson('greetings') as Lesson;
let latest: AppApi | null = null;

function Probe() {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  return app.ready ? <LessonPlayer lesson={lesson} /> : null;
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

describe('attempt persistence failure during a lesson', () => {
  afterEach(() => cleanup());

  it('still completes the lesson and shows a non-blocking warning instead of a fake error', async () => {
    renderApp();
    await waitForReady();
    fireEvent.click(await screen.findByRole('button', { name: /Começar lição/ }));
    await waitFor(() => expect(screen.getByText('Exercício 1 de 7')).toBeTruthy());

    for (let index = 0; index < lesson.exercises.length; index += 1) {
      await answerExercise(lesson.exercises[index]);
      const advance = /Próximo exercício|Ver resultado/;
      // Timeout honesto sob carga (CI/2 CPUs): a asserção continua estrita — só a janela de espera é realista.
      await waitFor(() => expect(screen.getByRole('button', { name: advance })).toBeTruthy(), { timeout: 8000 });
      fireEvent.click(await screen.findByRole('button', { name: advance }, { timeout: 8000 }));
    }

    await screen.findByText('Lição concluída', {}, { timeout: 5000 });
    expect(screen.queryByText('Não conseguimos guardar a lição')).toBeNull();
    // The completion was committed (in memory fallback); attempts were not.
    expect(latest!.completions).toHaveLength(1);
    expect(latest!.attempts).toHaveLength(0);
    // Non-blocking warning tells the user what was not recorded.
    expect(screen.getByText(/não puderam ser registadas/)).toBeTruthy();
  }, 20_000);
});

async function answerExercise(exercise: Exercise) {
  if ('options' in exercise) {
    fireEvent.click(await screen.findByRole('button', { name: correctAnswerOf(exercise) }));
    await waitForButtonEnabled('Verificar resposta');
    fireEvent.click(await screen.findByRole('button', { name: 'Verificar resposta' }));
  } else if (exercise.type === 'translation' || exercise.type === 'sentence' || exercise.type === 'fill-blank') {
    fireEvent.change(await screen.findByLabelText('A tua resposta'), { target: { value: exercise.answers[0] } });
    await waitForButtonEnabled('Verificar resposta');
    fireEvent.click(await screen.findByRole('button', { name: 'Verificar resposta' }));
  } else if (exercise.type === 'word-order') {
    for (const token of exercise.answer.split(' ')) {
      const candidates = (await screen.findAllByRole('button', { name: token })).filter(
        (button: HTMLElement) => !button.hasAttribute('disabled'),
      );
      fireEvent.click(candidates[candidates.length - 1]);
    }
    await waitForButtonEnabled('Verificar frase');
    fireEvent.click(await screen.findByRole('button', { name: 'Verificar frase' }));
  } else if (exercise.type === 'matching') {
    for (const pair of exercise.pairs) {
      fireEvent.click(await screen.findByRole('button', { name: pair.term }));
      fireEvent.click(await screen.findByRole('button', { name: pair.translation }));
    }
    await waitForButtonEnabled('Verificar associações');
    fireEvent.click(await screen.findByRole('button', { name: 'Verificar associações' }));
  }
}
