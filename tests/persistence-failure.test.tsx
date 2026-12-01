// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompleteLessonInput } from '../components/AppContext';

// Total persistence failure: disk fails and even the memory fallback rejects.
vi.mock('../lib/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/db')>();
  return {
    ...actual,
    commitCompletion: vi.fn().mockRejectedValue(new Error('QuotaExceededError')),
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

const completionInput: CompleteLessonInput = {
  lesson,
  correctCount: 7,
  totalExercises: 7,
  durationMs: 60_000,
  mistakes: [],
};

describe('persistence failure', () => {
  afterEach(() => cleanup());

  it('propagates a total completion failure instead of returning success', async () => {
    renderApp();
    await waitForReady();
    await expect(latest!.completeLesson(completionInput)).rejects.toThrow('QuotaExceededError');
    await waitFor(() => expect(typeof latest!.error).toBe('string'));
    expect(latest!.completions).toHaveLength(0);
    expect(latest!.error).toMatch(/Não foi possível guardar/);
  });

  it('shows a blocking error with retry instead of a fake success summary', async () => {
    renderApp();
    await waitForReady();
    fireEvent.click(await screen.findByRole('button', { name: /Começar lição/ }));
    await waitFor(() => expect(screen.getByText('Exercício 1 de 7')).toBeTruthy());

    for (let index = 0; index < lesson.exercises.length; index += 1) {
      const exercise = lesson.exercises[index];
      await answerExercise(exercise);
      const advance = /Próximo exercício|Ver resultado/;
      // Timeout honesto sob carga (CI/2 CPUs): a asserção continua estrita — só a janela de espera é realista.
      await waitFor(() => expect(screen.getByRole('button', { name: advance })).toBeTruthy(), { timeout: 8000 });
      fireEvent.click(await screen.findByRole('button', { name: advance }, { timeout: 8000 }));
    }

    await screen.findByText('Não conseguimos guardar a lição', {}, { timeout: 5000 });
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy();
    expect(screen.queryByText('Lição concluída')).toBeNull();
    // Attempts from the session were still recorded; no fake XP was awarded.
    expect(latest!.attempts.length).toBe(lesson.exercises.length);
    expect(latest!.completions).toHaveLength(0);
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
