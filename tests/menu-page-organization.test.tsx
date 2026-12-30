// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import LearnPage from '../app/learn/page';
import ReviewPage from '../app/review/page';
import VocabularyPage from '../app/vocabulary/page';
import ProgressPage from '../app/progress/page';
import { replaceAll } from '../lib/db';
import { lessonsFor } from '../lib/content';
import { createVocabularyItem } from '../lib/vocabulary';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }), usePathname: () => '/' }));

function Ready({ children }: { children: ReactNode }) {
  return useApp().ready ? <>{children}</> : null;
}
function show(page: ReactNode) { return render(<AppProvider><Ready>{page}</Ready></AppProvider>); }

const word = createVocabularyItem({ term: 'apple', translation: 'maçã', example: '', context: '' }, { source: 'manual', languageId: 'en' });

beforeEach(async () => {
  await replaceAll({ profile: { ...defaultProfile, onboarded: true, targetLanguage: 'en' }, completions: [], attempts: [], vocabulary: [word], sessions: [] });
});
afterEach(cleanup);

describe('organização das páginas do menu', () => {
  it('mostra o mapa de aprendizagem antes das sugestões secundárias', async () => {
    show(<LearnPage />);
    const map = await screen.findByRole('navigation', { name: 'Mapa do curso' });
    const suggestions = screen.getByText('O que fazer a seguir');
    expect(map.compareDocumentPosition(suggestions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Progresso do percurso' }).getAttribute('aria-valuenow')).toBe('0');
  });

  it('não contabiliza uma conclusão de outro idioma mesmo com o mesmo id de lição', async () => {
    const lesson = lessonsFor('en')[0];
    await replaceAll({ profile: { ...defaultProfile, onboarded: true, targetLanguage: 'en' }, completions: [{ languageId: 'es', lessonId: lesson.id, completedAt: '2026-01-01T00:00:00Z', correctCount: 1, totalExercises: 1, xpAwarded: 10, durationMs: 1000, mistakes: [] }], attempts: [], vocabulary: [], sessions: [] });
    show(<LearnPage />);
    const bar = await screen.findByRole('progressbar', { name: 'Progresso do percurso' });
    expect(bar.getAttribute('aria-valuenow')).toBe('0');
    expect(screen.getByRole('link', { name: new RegExp(`Continuar: ${lesson.title}`) }).getAttribute('href')).toBe(`/lesson/${lesson.id}`);
  });

  it('coloca o início da revisão antes dos simulados e mantém as opções operacionais', async () => {
    show(<ReviewPage />);
    const start = await screen.findByRole('button', { name: /Começar sessão/ });
    const exams = screen.getByRole('complementary', { name: 'Resultados dos simulados' });
    expect(start.compareDocumentPosition(exams) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Foco da sessão' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Tamanho da sessão' })).toBeTruthy();
  });

  it('permite pesquisar, filtrar e recuperar a lista do vocabulário', async () => {
    show(<VocabularyPage />);
    const search = await screen.findByRole('textbox', { name: 'Pesquisar vocabulário' });
    expect(screen.getByText('1 palavra encontrada')).toBeTruthy();
    const filters = screen.getByRole('group', { name: 'Filtrar vocabulário por estado' });
    fireEvent.click(within(filters).getByRole('button', { name: 'Dominadas' }));
    expect(screen.getByText('0 palavras encontradas')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'banana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Limpar pesquisa e filtros' }));
    expect((search as HTMLInputElement).value).toBe('');
    expect(within(filters).getByRole('button', { name: 'Todas' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('apple')).toBeTruthy();
  });

  it('apresenta o resumo antes de atalhos que apontam para secções reais', async () => {
    const { container } = show(<ProgressPage />);
    const nav = await screen.findByRole('navigation', { name: 'Secções do progresso' });
    const stat = screen.getByText('Tempo de estudo');
    expect(stat.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const link of within(nav).getAllByRole('link')) expect(container.querySelector(link.getAttribute('href')!)).toBeTruthy();
    await waitFor(() => expect(screen.getByText('Atividade dos últimos 7 dias')).toBeTruthy());
  });
});
