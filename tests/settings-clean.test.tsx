// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider, useApp } from '../components/AppContext';
import SettingsPage from '../app/settings/page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/settings',
}));

function Probe({ children }: { children: ReactNode }) {
  const app = useApp();
  useEffect(() => {
    // Mantém o probe simples: AppProvider decide quando a app está pronta.
    void app;
  }, [app]);
  if (!app.ready) return null;
  return <>{children}</>;
}

afterEach(() => cleanup());

describe('Definições sem secções técnicas (remoção obrigatória)', () => {
  it('não apresenta backup/restauro, repor progresso nem vozes; mantém as definições essenciais', async () => {
    render(
      <AppProvider>
        <Probe>
          <SettingsPage />
        </Probe>
      </AppProvider>,
    );
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Definições' })).toBeTruthy());

    // Removidas
    expect(screen.queryByText('Backup e restauro')).toBeNull();
    expect(screen.queryByRole('button', { name: /Exportar dados/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Importar backup/ })).toBeNull();
    expect(screen.queryByText('Repor progresso')).toBeNull();
    expect(screen.queryByRole('button', { name: /Apagar todos os dados/ })).toBeNull();
    expect(screen.queryByPlaceholderText('Escreve REDEFINIR')).toBeNull();
    expect(screen.queryByText('Vozes de leitura')).toBeNull();
    expect(screen.queryByLabelText(/Voz para/)).toBeNull();

    // Mantidas
    expect(screen.getByText('Plano de aprendizagem')).toBeTruthy();
    expect(screen.getByText('Privacidade')).toBeTruthy();
    expect(screen.getByText('Conta e sincronização')).toBeTruthy();
    expect(screen.getByLabelText('Meta diária')).toBeTruthy();
  });
});
