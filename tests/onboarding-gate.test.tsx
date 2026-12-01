// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const replaceMock = vi.fn();
let currentPath = '/';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: replaceMock, refresh: vi.fn() }),
  usePathname: () => currentPath,
}));

import { AppProvider, defaultProfile, useApp } from '../components/AppContext';
import { AppShell } from '../components/AppShell';
import { replaceAll } from '../lib/db';

function Probe({ children }: { children: ReactNode }) {
  const app = useApp();
  useEffect(() => { /* força re-render do efeito */ }, [app]);
  if (!app.ready) return null;
  return <AppShell>{children}</AppShell>;
}

async function renderShell(path: string, { onboarded }: { onboarded: boolean }) {
  currentPath = path;
  replaceMock.mockClear();
  await replaceAll({
    profile: { ...defaultProfile, onboarded, targetLanguage: 'en' },
    completions: [],
    attempts: [],
    vocabulary: [],
    sessions: [],
  });
  render(
    <AppProvider>
      <Probe>
        <p>conteúdo protegido</p>
      </Probe>
    </AppProvider>,
  );
}

describe('configuração obrigatória primeiro (gate de onboarding)', () => {
  beforeEach(() => {
    replaceMock.mockClear();
  });
  afterEach(() => cleanup());

  it('sem perfil concluído, uma página interior não renderiza e encaminha para /welcome (boas-vindas)', async () => {
    await renderShell('/review', { onboarded: false });
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/welcome'));
    expect(screen.queryByText('conteúdo protegido')).toBeNull();
    expect(screen.getByRole('link', { name: /Configurar agora/ }).getAttribute('href')).toBe('/welcome');
  });

  it('sem perfil concluído, / encaminha para /welcome', async () => {
    await renderShell('/', { onboarded: false });
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/welcome'));
    expect(screen.queryByText('conteúdo protegido')).toBeNull();
  });

  it('sem perfil concluído, /welcome mostra as boas-vindas (sem navegação da app)', async () => {
    await renderShell('/welcome', { onboarded: false });
    expect(await screen.findByRole('button', { name: /começar/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /já tenho conta/i })).toBeTruthy();
    expect(screen.queryByText('conteúdo protegido')).toBeNull();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('com perfil concluído, /welcome redireciona para / (o dashboard)', async () => {
    await renderShell('/welcome', { onboarded: true });
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/'));
  });

  it('sem perfil concluído, /onboarding mostra o onboarding (segundo passo do fluxo)', async () => {
    await renderShell('/onboarding', { onboarded: false });
    expect(await screen.findByText('conteúdo protegido')).toBeTruthy();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('sem perfil concluído, /onboarding continua acessível', async () => {
    await renderShell('/onboarding', { onboarded: false });
    expect(await screen.findByText('conteúdo protegido')).toBeTruthy();
    expect(replaceMock).not.toHaveBeenCalledWith('/onboarding');
  });

  it('sem perfil concluído, /entrar continua acessível (recuperar conta restaura o perfil)', async () => {
    await renderShell('/entrar', { onboarded: false });
    expect(await screen.findByText('conteúdo protegido')).toBeTruthy();
    expect(replaceMock).not.toHaveBeenCalledWith('/onboarding');
  });

  it('com perfil concluído, as páginas renderizam normalmente', async () => {
    await renderShell('/review', { onboarded: true });
    expect(await screen.findByText('conteúdo protegido')).toBeTruthy();
    expect(replaceMock).not.toHaveBeenCalledWith('/onboarding');
  });
});
