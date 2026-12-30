// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import ExamesPage from '../app/exames/page';
import { replaceAll } from '../lib/db';
import { examsFor } from '../lib/exams';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => '/exames' }));
type App = ReturnType<typeof useApp>;
let app: App | null = null;
function Probe() {
  const value = useApp();
  useEffect(() => { app = value; }, [value]);
  return value.ready ? <ExamesPage /> : null;
}
async function openExam() {
  render(<AppProvider><Probe /></AppProvider>);
  fireEvent.click(await screen.findByRole('button', { name: /Começar simulado/ }));
  expect(screen.getByRole('heading', { name: 'Where is Tom from?' })).toBeTruthy();
}
beforeEach(async () => {
  app = null;
  await replaceAll({ profile: { ...defaultProfile, targetLanguage: 'en', onboarded: true }, completions: [], attempts: [], vocabulary: [], sessions: [] });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('simulado com uma questão de cada vez', () => {
  it('mantém respostas alteráveis ao navegar e repete o texto partilhado', async () => {
    await openExam();
    expect(screen.getByText(/Questão 1 de/)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Anterior' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Manchester' }));
    expect(screen.getByText(/1 de \d+ respondidas/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Seguinte/ }));
    expect(screen.getByRole('heading', { name: 'Where does Tom work?' })).toBeTruthy();
    expect(screen.getByText(/My name is Tom/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Where is Tom from?' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    expect((screen.getByRole('radio', { name: 'Manchester' }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'London' }));
    expect((screen.getByRole('radio', { name: 'Manchester' }) as HTMLInputElement).checked).toBe(false);
  });

  it('pede confirmação antes de entregar questões em branco e regista a resposta escolhida', async () => {
    await openExam();
    fireEvent.click(screen.getByRole('radio', { name: 'Manchester' }));
    fireEvent.click(screen.getByRole('button', { name: 'Entregar' }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain(`${examsFor('en')[0].questions.length - 1} questões sem resposta`);
    fireEvent.click(within(alert).getByRole('button', { name: 'Continuar simulado' }));
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Entregar' }));
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Confirmar entrega' }));
    await screen.findByRole('heading', { name: 'Ainda não desta vez' });
    await waitFor(() => expect(app?.attempts.some((item) => item.exerciseId === 'en-a1-complete')).toBe(true));
    const attempt = app!.attempts.find((item) => item.exerciseId === 'en-a1-q1');
    expect(attempt?.correct).toBe(true);
    expect(attempt?.userAnswer).toBe('Manchester');
    expect(app!.attempts.filter((item) => item.exerciseId.endsWith('-complete'))).toHaveLength(1);
  });

  it('confirma abandono e mantém o simulado original se o idioma global mudar', async () => {
    await openExam();
    fireEvent.click(screen.getByRole('button', { name: 'Abandonar' }));
    expect(screen.getByRole('alert').textContent).toContain('respostas desta tentativa serão perdidas');
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Continuar simulado' }));
    await act(async () => { await app!.updateProfile({ targetLanguage: 'es' }); });
    expect(screen.getByRole('heading', { name: 'Where is Tom from?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entregar' }));
    fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Confirmar entrega' }));
    await waitFor(() => expect(app?.allAttempts?.some((item) => item.exerciseId === 'en-a1-complete')).toBe(true));
    expect(app!.allAttempts!.find((item) => item.exerciseId === 'en-a1-complete')?.languageId).toBe('en');
  });

  it('entrega automaticamente ao terminar o tempo', async () => {
    render(<AppProvider><Probe /></AppProvider>);
    const start = await screen.findByRole('button', { name: /Começar simulado/ });
    vi.useFakeTimers();
    fireEvent.click(start);
    act(() => { vi.advanceTimersByTime(10 * 60 * 1000); });
    vi.useRealTimers();
    expect(await screen.findByRole('heading', { name: 'Ainda não desta vez' })).toBeTruthy();
    await waitFor(() => expect(app?.attempts.some((item) => item.exerciseId === 'en-a1-complete')).toBe(true));
  });
});
