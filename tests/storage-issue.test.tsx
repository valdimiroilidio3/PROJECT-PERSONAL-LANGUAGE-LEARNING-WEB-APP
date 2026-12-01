// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// IndexedDB indisponível neste browser: getStorageMode cai para 'memory' e
// as leituras vêm de um mapa vazio desta sessão — escola clássica de "dados
// ilegíveis ≠ onboarding incompleto".
vi.mock('../lib/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/db')>();
  return {
    ...actual,
    getStorageMode: vi.fn(() => Promise.resolve('memory' as const)),
  };
});

const replaceMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: replaceMock, refresh: vi.fn() }),
  usePathname: () => '/learn',
}));

import { AppProvider, useApp } from '../components/AppContext';
import { AppShell } from '../components/AppShell';

function Probe({ children }: { children: ReactNode }) {
  const app = useApp();
  useEffect(() => { /* re-render */ }, [app]);
  if (!app.ready) return null;
  return <AppShell>{children}</AppShell>;
}

describe('falha de leitura do armazenamento — nunca prova que o setup falta', () => {
  afterEach(() => {
    cleanup();
    replaceMock.mockClear();
  });

  it('mostra o ecrã de recuperação em vez de redirecionar para /onboarding', async () => {
    render(
      <AppProvider>
        <Probe>
          <p>conteúdo protegido</p>
        </Probe>
      </AppProvider>,
    );
    expect(await screen.findByText('Não conseguimos abrir o armazenamento local')).toBeTruthy();
    expect(screen.queryByText('conteúdo protegido')).toBeNull();
    // NÃO encaminha para /welcome — a falha não é prova de onboarding em falta.
    expect(replaceMock).not.toHaveBeenCalledWith('/welcome');
    expect(replaceMock).not.toHaveBeenCalledWith('/');
    expect(screen.getByRole('button', { name: /Tentar novamente/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Continuar mesmo assim/ })).toBeTruthy();
  }, 20_000);

  it('"Continuar mesmo assim" abre a app e encaminha para /welcome (perfil por concluir é real)', async () => {
    render(
      <AppProvider>
        <Probe>
          <p>conteúdo protegido</p>
        </Probe>
      </AppProvider>,
    );
    await screen.findByText('Não conseguimos abrir o armazenamento local');
    fireEvent.click(screen.getByRole('button', { name: /Continuar mesmo assim/ }));
    // Nesta sessão, sem armazenamento, o perfil é desconhecido → entrada para o setup.
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/welcome'));
    expect(screen.getByRole('link', { name: /Configurar agora/ }).getAttribute('href')).toBe('/welcome');
  }, 20_000);
});
