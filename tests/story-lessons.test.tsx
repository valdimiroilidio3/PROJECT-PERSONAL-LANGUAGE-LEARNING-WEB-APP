// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { LessonPlayer } from '../components/LessonPlayer';
import { lessonsFor } from '../lib/content';
import { replaceAll } from '../lib/db';
import type { Lesson } from '../lib/types';

function Ready({ lesson }: { lesson: Lesson }) {
  return useApp().ready ? <LessonPlayer lesson={lesson} /> : null;
}

beforeEach(async () => {
  await replaceAll({ profile: { ...defaultProfile, targetLanguage: 'en', onboarded: true }, completions: [], attempts: [], vocabulary: [], sessions: [] });
});
afterEach(cleanup);

describe('histórias das aulas seguintes de inglês', () => {
  it('apresenta um cenário e ilustração contextual sem alterar o diálogo', async () => {
    const lesson = lessonsFor('en').find((item) => item.id === 'cafe')!;
    const { container } = render(<AppProvider><Ready lesson={lesson} /></AppProvider>);
    expect(await screen.findByText('História · Uma mesa no café')).toBeTruthy();
    expect(container.querySelector('img[src*="cafe.webp"]')).toBeTruthy();
    expect(screen.getByText('Good afternoon! ____')).toBeTruthy();
    expect(screen.getByText('A table for two, please.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Can I help you?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Can I help you?' }));
    fireEvent.click(screen.getByRole('button', { name: 'Verificar resposta' }));
    expect(await screen.findByText(lesson.exercises[0].explanation)).toBeTruthy();
  });

  it.each([
    ['numbers-time', 'Planear o encontro', 'half past seven'],
    ['family', 'Pessoas importantes', 'mother'],
    ['food-drinks', 'Hora de uma pausa', 'Estou com fome'],
  ])('%s mostra contexto original e conserva a confirmação da resposta', async (id, title, answer) => {
    const lesson = lessonsFor('en').find((item) => item.id === id)!;
    const { container } = render(<AppProvider><Ready lesson={lesson} /></AppProvider>);
    expect(await screen.findByText(`História · ${title}`)).toBeTruthy();
    expect(screen.getByText('Exercício 1 de 6')).toBeTruthy();
    expect(container.querySelector('img[src*="ana-ola.webp"]')).toBeTruthy();
    const option = screen.getByRole('button', { name: answer });
    fireEvent.click(option);
    expect(option.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText(lesson.exercises[0].explanation)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Verificar resposta' }));
    expect(await screen.findByText(lesson.exercises[0].explanation)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Próximo exercício' }));
    expect(await screen.findByText('Exercício 2 de 6')).toBeTruthy();
  });
});
