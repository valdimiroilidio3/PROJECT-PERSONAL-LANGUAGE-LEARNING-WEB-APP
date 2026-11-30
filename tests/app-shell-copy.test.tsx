// @vitest-environment jsdom
/**
 * A barra lateral da app pública não pode prometer ações que não existem
 * (o export/backup foi removido da UI por decisão de produto — FASE 9/P5).
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { AppShell } from '../components/AppShell';
import { replaceAll } from '../lib/db';

let currentPath = '/';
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

describe('AppShell — cópia pública honesta', () => {
  beforeEach(async () => {
    currentPath = '/';
    await replaceAll({
      profile: { ...defaultProfile, onboarded: true, targetLanguage: 'en' },
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
    });
  });

  it('a barra lateral não promete exportar/backup e descreve a sincronização real', async () => {
    render(
      <AppProvider>
        <Probe>
          <p>conteúdo</p>
        </Probe>
      </AppProvider>,
    );
    await waitFor(() => expect(screen.getByText('Os teus dados ficam contigo')).toBeTruthy());

    expect(screen.queryByText(/exportar/i)).toBeNull();
    expect(screen.queryByText(/backup/i)).toBeNull();
    expect(screen.queryByText(/Repor progresso/i)).toBeNull();
    expect(screen.queryByText(/Vozes de leitura/i)).toBeNull();
    expect(screen.getByText(/ativares a sincronização nas Definições/)).toBeTruthy();
  });
});
