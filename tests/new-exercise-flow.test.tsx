// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProvider, useApp } from '../components/AppContext';
import { LessonPlayer } from '../components/LessonPlayer';
import { getLesson } from '../lib/content';
import { replaceAll } from '../lib/db';
import type { Lesson } from '../lib/types';
import { defaultProfile } from '../components/AppContext';
import { selectOption, waitForButtonEnabled } from './interaction';

let api: ReturnType<typeof useApp> | null = null;
const lesson = getLesson('en-weather-workshop', 'en') as Lesson;
function Probe() { const app = useApp(); useEffect(() => { api = app; }, [app]); return app.ready ? <LessonPlayer lesson={lesson} /> : null; }
afterEach(() => { cleanup(); api = null; });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('lição com os novos exercícios', () => {
  it('mostra feedback acessível, aceita quase certo e mantém o XP real', async () => {
    await replaceAll({ profile: { ...defaultProfile, onboarded: true }, completions: [], attempts: [], vocabulary: [], sessions: [] });
    render(<AppProvider><Probe /></AppProvider>);
    fireEvent.click(await screen.findByRole('button', { name: /Começar lição/ }));
    await screen.findByRole('button', { name: 'Nuvem com chuva' });
    click('Nuvem com chuva'); click('Verificar resposta');
    expect((await screen.findByText(/Resposta correta:/)).textContent).toContain('Sol num céu azul');
    expect(document.querySelector('.nori-reaction-encourage')).toBeTruthy();
    expect(screen.getByText('Sol num céu azul')).toBeTruthy();
    click('Tentar novamente');
    click('Sol num céu azul'); click('Verificar resposta');
    expect(await screen.findByText('“Sunny” significa solarengo.')).toBeTruthy();
    expect(document.querySelector('.nori-reaction-celebrate')).toBeTruthy();
    click('Próximo exercício');
    await screen.findByRole('button', { name: 'Praticar como ditado' });
    click('Praticar como ditado');
    expect(await screen.findByText(/Áudio indisponível/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Escreve o que ouviste'), { target: { value: 'It is sunny todya' } });
    click('Verificar resposta');
    expect(await screen.findByText('Quase certo — resposta aceite!')).toBeTruthy();
    expect(screen.getAllByText('It is sunny today.').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Tentar novamente' })).toBeNull();
    await waitFor(() => expect(api?.attempts.some((a) => a.exerciseType === 'listening' && a.correct)).toBe(true));
    click('Próximo exercício');
    fireEvent.change(await screen.findByLabelText('A tua resposta'), { target: { value: 'rainy' } });
    click('Verificar resposta');
    await screen.findByText('“Rainy” significa chuvoso.'); click('Próximo exercício');
    await screen.findByRole('button', { name: 'It' });
    for (const token of ['It', 'is', 'cloudy', 'today']) click(token);
    click('Verificar frase');
    await screen.findByText('A ordem é “It is” + adjetivo + “today”.'); click('Próximo exercício');
    await screen.findByRole('button', { name: 'sunny' });
    for (const [term, translation] of [['sunny', 'solarengo'], ['rainy', 'chuvoso'], ['cloudy', 'nublado']]) { click(term); click(translation); }
    click('Verificar associações');
    await screen.findByText('Cada adjetivo descreve uma condição atmosférica.'); click('Próximo exercício');
    await selectOption('tempo atmosférico'); await waitForButtonEnabled('Verificar resposta'); click('Verificar resposta');
    await screen.findByText('“Weather” refere-se ao tempo atmosférico.'); click('Ver resultado');
    await waitFor(() => expect(api?.completions[0]?.xpAwarded).toBe(25));
  }, 15_000);
});
