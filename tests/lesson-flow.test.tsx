// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProvider, useApp } from '../components/AppContext';
import { LessonPlayer } from '../components/LessonPlayer';
import { deriveAnalytics } from '../lib/analytics';
import { getLesson } from '../lib/content';
import { correctAnswerOf } from '../lib/scoring';
import type { Exercise, Lesson } from '../lib/types';

import { selectOption, waitForButtonEnabled } from './interaction';

type AppApi = ReturnType<typeof useApp>;

const lesson = getLesson('greetings') as Lesson;
let latest: AppApi | null = null;

function Probe({ currentLesson }: { currentLesson: Lesson }) {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  return app.ready ? <LessonPlayer lesson={currentLesson} /> : null;
}

function renderApp() {
  latest = null;
  return render(
    <AppProvider>
      <Probe currentLesson={lesson} />
    </AppProvider>,
  );
}

async function waitForReady() {
  await waitFor(() => expect(latest?.ready).toBe(true));
}

async function clickByName(name: string | RegExp) {
  fireEvent.click(await screen.findByRole('button', { name }));
}

async function answerExercise(exercise: Exercise, shouldBeCorrect: boolean) {
  if ('options' in exercise) {
    const correct = correctAnswerOf(exercise);
    const target = shouldBeCorrect ? correct : (exercise.options.find((option) => option !== correct) ?? correct);
    await selectOption(target); // seleciona (alterável)…
    await waitForButtonEnabled('Verificar resposta');
    await clickByName('Verificar resposta'); // …e só a confirmação submete
  } else if (exercise.type === 'translation' || exercise.type === 'sentence' || exercise.type === 'fill-blank') {
    const input = await screen.findByLabelText('A tua resposta');
    fireEvent.change(input, {
      target: { value: shouldBeCorrect ? exercise.answers[0] : 'Resposta deliberadamente errada' },
    });
    await waitForButtonEnabled('Verificar resposta');
    await clickByName('Verificar resposta');
  } else if (exercise.type === 'word-order') {
    const sequence = shouldBeCorrect ? exercise.answer.split(' ') : [...exercise.words].reverse();
    for (const token of sequence) {
      const candidates = (await screen.findAllByRole('button', { name: token })).filter(
        (button: HTMLElement) => !button.hasAttribute('disabled'),
      );
      fireEvent.click(candidates[candidates.length - 1]);
    }
    await waitForButtonEnabled('Verificar frase');
    await clickByName('Verificar frase');
  } else if (exercise.type === 'matching') {
    for (const pair of exercise.pairs) {
      await clickByName(pair.term);
      await clickByName(shouldBeCorrect ? pair.translation : exercise.pairs.find((item) => item.term !== pair.term)!.translation);
    }
    await waitForButtonEnabled('Verificar associações');
    await clickByName('Verificar associações');
  }

  const explanation = await screen.findByText(exercise.explanation);
  expect(explanation).toBeTruthy();
  if (!shouldBeCorrect) {
    expect(screen.getByRole('button', { name: /Tentar novamente/ })).toBeTruthy();
  }
  if (exercise.type === 'listening') {
    expect(screen.getByText(/Transcrição:/)).toBeTruthy();
  }
  const advanceName = /Próximo exercício|Ver resultado/;
  await waitFor(() => expect(screen.getByRole('button', { name: advanceName })).toBeTruthy());
  await clickByName(advanceName);
}

async function runLesson(wrongIndex: number | null) {
  await waitFor(() => expect(screen.getByText('Exercício 1 de 7')).toBeTruthy());
  for (let index = 0; index < lesson.exercises.length; index += 1) {
    await answerExercise(lesson.exercises[index], index !== wrongIndex);
  }
  await screen.findByText('Muito bem!', {}, { timeout: 5000 });
}

afterEach(() => {
  cleanup();
});

describe('real lesson flow with persisted data', () => {
  it('scores answers, awards XP once, and restores data after a reload', async () => {
    const first = renderApp();
    await waitForReady();
    expect(latest?.completions).toHaveLength(0);

    await runLesson(1);
    await waitFor(() => expect(latest?.completions).toHaveLength(1));
    expect(await screen.findByRole('heading', { name: 'O encontro da Ana e da Nori' })).toBeTruthy();
    expect(screen.getByText('good morning')).toBeTruthy();
    expect(screen.getByText('My name is')).toBeTruthy();
    expect(latest?.completions[0].lessonId).toBe('greetings');
    expect(latest?.completions[0].correctCount).toBe(6);
    expect(latest?.completions[0].xpAwarded).toBe(19);
    expect(latest?.attempts).toHaveLength(7);
    expect(latest?.vocabulary).toHaveLength(lesson.vocabulary.length);
    expect(
      latest?.attempts.some((attempt) => attempt.correct === false && attempt.userAnswer === 'Resposta deliberadamente errada'),
    ).toBe(true);
    expect(await screen.findByText('19', undefined, { timeout: 5000 })).toBeTruthy();
    // 6/7 corretas → 85,7% → 2 estrelas (desempenho real, não um valor fixo).
    expect(screen.getByLabelText('2 de 3 estrelas')).toBeTruthy();

    // Simulate a full page reload: new provider instance reading the same IndexedDB database.
    first.unmount();
    renderApp();
    await waitForReady();
    await waitFor(() => expect(latest?.completions).toHaveLength(1));
    expect(latest?.attempts).toHaveLength(7);
    expect(latest?.vocabulary).toHaveLength(lesson.vocabulary.length);

    // Reopen the completed lesson: XP must stay unchanged.
    await runLesson(null);
    await waitFor(() => expect(screen.getByText(/não atribui XP duplicado/)).toBeTruthy());
    // Repetição perfeita → 3 estrelas, mas sempre sem XP duplicado.
    expect(screen.getByLabelText('3 de 3 estrelas')).toBeTruthy();
    expect(latest?.completions).toHaveLength(1);
    expect(latest?.completions[0].xpAwarded).toBe(19);

    const analytics = deriveAnalytics(latest!.completions, latest!.attempts, latest!.vocabulary);
    expect(analytics.totalXp).toBe(19);
    expect(analytics.completedLessons).toBe(1);
    expect(analytics.totalAttempts).toBe(14);
    expect(analytics.accuracy).toBe(93);
    expect(analytics.streak).toBe(1);

    // Two simultaneous completion calls must not both award XP.
    const nextLesson = getLesson('numbers-time') as Lesson;
    const input = {
      lesson: nextLesson,
      correctCount: 6,
      totalExercises: 6,
      durationMs: 1000,
      mistakes: [],
    };
    const rewards = await Promise.all([
      latest!.completeLesson(input),
      latest!.completeLesson(input),
    ]);
    expect(rewards.filter((xp) => xp > 0)).toHaveLength(1);
    await waitFor(() => expect(latest!.completions).toHaveLength(2));
  }, 20_000);
});
