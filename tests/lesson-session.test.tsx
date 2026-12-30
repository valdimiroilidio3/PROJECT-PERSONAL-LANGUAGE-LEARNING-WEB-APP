// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { LessonPlayer } from '../components/LessonPlayer';
import { getLesson } from '../lib/content';
import { putRecord, readKv, replaceAll } from '../lib/db';
import { LESSON_SESSION_PREFIX } from '../lib/lesson-session';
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

/** Responde à questão atual (correta ou propositadamente errada) e avança. */
async function answerExercise(exercise: Exercise, shouldBeCorrect: boolean) {
  if ('options' in exercise) {
    const correct = correctAnswerOf(exercise);
    const target = shouldBeCorrect ? correct : (exercise.options.find((option) => option !== correct) ?? correct);
    await selectOption(target); // seleciona (alterável)…
    await waitForButtonEnabled('Verificar resposta');
    await clickByName('Verificar resposta'); // …confirma — só aqui submete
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

  await screen.findByText(exercise.explanation);
  await clickByName(/Próximo exercício|Ver resultado/);
}

async function resetStore() {
  await replaceAll({ profile: defaultProfile, completions: [], attempts: [], vocabulary: [], sessions: [] });
}

beforeEach(async () => {
  await resetStore();
});

afterEach(() => {
  cleanup();
});

describe('recuperação de sessão de lição interrompida', () => {
  it('abre diretamente na primeira pergunta quando não existe sessão guardada', async () => {
    renderApp();
    const heading = await screen.findByRole('heading', { name: lesson.exercises[0].prompt });
    expect(screen.getByText('Exercício 1 de 7')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Começar lição/ })).toBeNull();
    expect(screen.queryByText('Objetivo da lição')).toBeNull();
    expect(document.querySelector('img[src*="nori-lesson.jpg"]')).toBeNull();
    expect(document.querySelector('img[src*="ana-ola.webp"]')).toBeTruthy();
    expect(screen.getByText(/a Ana e a Nori chegam a um encontro de línguas/)).toBeTruthy();
    expect(screen.getByText('____! How are you?')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Good morning' })).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });

  it('oferece continuar e retoma na posição correta com os corações e erros reais', async () => {
    const first = renderApp();
    await waitForReady();

    await waitFor(() => expect(screen.getByText('Exercício 1 de 7')).toBeTruthy());

    // Exercício 1 certo, exercício 2 errado → 2 respostas confirmadas, sessão guardada.
    await answerExercise(lesson.exercises[0], true);
    await waitFor(() => expect(screen.getByText('Exercício 2 de 7')).toBeTruthy());
    await answerExercise(lesson.exercises[1], false);
    await waitFor(() => expect(screen.getByText('Exercício 3 de 7')).toBeTruthy());

    // Progresso ainda não é conclusão nem XP.
    expect(latest?.completions).toHaveLength(0);

    // Simula refresh/fecho: desmonta e remonta do zero.
    first.unmount();
    cleanup();

    renderApp();
    await waitForReady();
    await waitFor(() => expect(screen.getByText(/Tens uma sessão por terminar/)).toBeTruthy());
    expect(screen.getByText(/2 respostas confirmadas/)).toBeTruthy();

    await clickByName(/Continuar sessão/);
    await waitFor(() => expect(screen.getByText('Exercício 3 de 7')).toBeTruthy());
    // 1 erro confirmado antes da interrupção → 2 corações restantes.
    expect(screen.getByLabelText('2 corações restantes')).toBeTruthy();

    // Completar o resto corretamente; XP só no fim e só uma vez.
    for (let index = 2; index < lesson.exercises.length; index += 1) {
      await answerExercise(lesson.exercises[index], true);
    }
    await waitFor(() => expect(latest?.completions).toHaveLength(1));
    // 6 de 7 corretas → 6*3 - floor? — apenas garantir que é exatamente uma conclusão.
    expect(latest?.completions[0].correctCount).toBe(6);
    expect(latest?.attempts).toHaveLength(7);
  }, 20_000);

  it('recomeçar do zero descarta a sessão guardada', async () => {
    const first = renderApp();
    await waitForReady();
    await waitFor(() => expect(screen.getByText('Exercício 1 de 7')).toBeTruthy());
    await answerExercise(lesson.exercises[0], true);
    await waitFor(() => expect(screen.getByText('Exercício 2 de 7')).toBeTruthy());

    first.unmount();
    cleanup();

    renderApp();
    await waitForReady();
    await waitFor(() => expect(screen.getByText(/Tens uma sessão por terminar/)).toBeTruthy());
    await clickByName(/Recomeçar do zero/);
    await waitFor(() => expect(screen.getByText('Exercício 1 de 7')).toBeTruthy());
    expect(latest?.completions).toHaveLength(0);
    // A sessão antiga foi apagada.
    expect(await readKv(`${LESSON_SESSION_PREFIX}greetings`)).toBeUndefined();
  }, 20_000);

  it('ignora e apaga uma sessão corrompida, mostrando o início normal', async () => {
    await putRecord('kv', { key: `${LESSON_SESSION_PREFIX}greetings`, value: { version: 1, lessonId: 'greetings', index: 99, junk: true } });
    renderApp();
    await waitForReady();
    // Cai para o fluxo normal e o registo inválido é removido.
    await waitFor(() => expect(screen.getByText('Exercício 1 de 7')).toBeTruthy());
    expect(screen.queryByText(/Tens uma sessão por terminar/)).toBeNull();
    expect(await readKv(`${LESSON_SESSION_PREFIX}greetings`)).toBeUndefined();
  }, 20_000);

  it('acertar no segundo tentativo mantém a sessão válida e coerente', async () => {
    const first = renderApp();
    await waitForReady();
    await waitFor(() => expect(screen.getByText('Exercício 1 de 7')).toBeTruthy());

    // Exercício 1 (múltipla escolha): errar, tentar de novo, acertar.
    // Seleção é alterável; só "Verificar resposta" submete (FASE 5).
    const exercise = lesson.exercises[0];
    const correct = correctAnswerOf(exercise);
    const wrong = ('options' in exercise ? exercise.options : []).find((option) => option !== correct)!;
    await clickByName(wrong);
    await waitForButtonEnabled('Verificar resposta');
    await clickByName('Verificar resposta');
    await screen.findByText(exercise.explanation);
    await clickByName(/Tentar novamente/);
    await clickByName(correct);
    await waitForButtonEnabled('Verificar resposta');
    await clickByName('Verificar resposta');
    await screen.findByText(exercise.explanation);
    await clickByName(/Próximo exercício/);
    await waitFor(() => expect(screen.getByText('Exercício 2 de 7')).toBeTruthy());

    first.unmount();
    cleanup();

    renderApp();
    await waitForReady();
    // A repetição apagou o erro → sessão válida, 1 resposta confirmada, 3 corações.
    await waitFor(() => expect(screen.getByText(/Tens uma sessão por terminar/)).toBeTruthy());
    await clickByName(/Continuar sessão/);
    await waitFor(() => expect(screen.getByText('Exercício 2 de 7')).toBeTruthy());
    expect(screen.getByLabelText('3 corações restantes')).toBeTruthy();
  }, 20_000);
});
