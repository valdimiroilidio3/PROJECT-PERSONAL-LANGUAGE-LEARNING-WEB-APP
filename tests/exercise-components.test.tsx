// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Matching } from '../components/exercises/Matching';
import { ImageChoice } from '../components/exercises/ImageChoice';
import { getLesson } from '../lib/content';
import type { ImageChoiceExercise, MatchingExercise } from '../lib/types';

vi.mock('../components/Speech', () => ({ SpeakControl: () => null }));

const lesson = getLesson('en-weather-workshop', 'en')!;
const matching = lesson.exercises.find((e) => e.type === 'matching') as MatchingExercise;
const images = lesson.exercises.find((e) => e.type === 'image-choice') as ImageChoiceExercise;
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('componentes acessíveis de exercício', () => {
  it('associação tem cronómetro opcional, interrompe-o e não permite reutilizar uma tradução', () => {
    vi.useFakeTimers();
    render(<Matching exercise={matching} chosen={null} correctAnswer="" onSubmit={vi.fn()} />);
    const timer = screen.getByRole('button', { name: /Cronómetro opcional/ });
    expect(timer.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(timer);
    expect(timer.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'sunny' }));
    fireEvent.click(screen.getByRole('button', { name: 'solarengo' }));
    expect((screen.getByRole('button', { name: 'solarengo' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('sunny — solarengo').getAttribute('aria-live')).toBe('polite');
    fireEvent.click(screen.getByRole('button', { name: 'Limpar associações' }));
    expect((screen.getByRole('button', { name: 'solarengo' }) as HTMLButtonElement).disabled).toBe(false);
  });
  it('imagem usa nomes alternativos e exige confirmação explícita', () => {
    const submit = vi.fn();
    render(<ImageChoice exercise={images} chosen={null} correctAnswer="" onSubmit={submit} />);
    const choice = screen.getByRole('button', { name: 'Sol num céu azul' });
    fireEvent.click(choice);
    expect(choice.getAttribute('aria-pressed')).toBe('true');
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Verificar resposta' }));
    expect(submit).toHaveBeenCalledWith('sunny');
  });
});
