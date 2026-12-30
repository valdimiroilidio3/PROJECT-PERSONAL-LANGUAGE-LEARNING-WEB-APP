// @vitest-environment jsdom
/**
 * Modo focado durante uma lição (/lesson/*): a app não pode mostrar
 * sidebar, navegação inferior nem seletor de língua — só header, skip-link
 * e a própria lição. O caminho de saída é o botão "Sair da lição" da
 * lição (a sessão é guardada a cada resposta, sair a meio não perde nada).
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { AppShell } from '../components/AppShell';
import { replaceAll } from '../lib/db';

let currentPath = '/lesson/greetings';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => currentPath,
}));

function Probe({ children }: { children: ReactNode }) {
  const app = useApp();
  useEffect(() => {
    void app;
  }, [app]);
  if (!app.ready) return null;
  return <AppShell>{children}</AppShell>;
}

afterEach(() => cleanup());

describe('AppShell — modo focado de lição', () => {
  beforeEach(async () => {
    currentPath = '/lesson/greetings';
    await replaceAll({
      profile: { ...defaultProfile, onboarded: true, targetLanguage: 'en' },
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
    });
  });

  it('esconde sidebar, navegação inferior e seletor de língua durante a lição', async () => {
    render(
      <AppProvider>
        <Probe>
          <p>lição</p>
        </Probe>
      </AppProvider>,
    );
    await waitFor(() => expect(screen.getByRole('main').textContent).toContain('lição'));

    expect(screen.queryByRole('navigation', { name: /navegação inferior/i })).toBeNull();
    expect(screen.queryByRole('complementary', { name: /barra lateral/i })).toBeNull();
    expect(screen.queryByRole('combobox', { name: /língua de aprendizagem/i })).toBeNull();
    expect(screen.queryByRole('banner')).toBeNull();
    // Skip-link e landmark principal continuam disponíveis.
    expect(screen.getByRole('link', { name: /saltar para o conteúdo/i })).toBeTruthy();
    expect(screen.getByRole('main').id).toBe('conteudo-principal');
    // O padding por baixo do nav não se aplica — a lição usa altura confortável.
    expect(screen.getByRole('main').className).toContain('pb-10');
    expect(screen.getByRole('main').className).not.toContain('pb-28');
  });

  it('fora da lição, o chrome completo continua a existir', async () => {
    currentPath = '/learn';
    render(
      <AppProvider>
        <Probe>
          <p>percurso</p>
        </Probe>
      </AppProvider>,
    );
    await waitFor(() => expect(screen.getByRole('navigation', { name: /navegação inferior/i })).toBeTruthy());

    expect(screen.getByRole('complementary', { name: /barra lateral/i })).toBeTruthy();
    expect(screen.getByRole('main').className).toContain('pb-28');
  });
});
