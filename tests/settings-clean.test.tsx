// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
    fireEvent.click(screen.getByText('Plano de aprendizagem'));
    expect(screen.getByLabelText('Meta diária')).toBeTruthy();
  });

  it('organiza opções reais em grupos e mantém o rascunho ao fechar e reabrir o perfil', async () => {
    render(<AppProvider><Probe><SettingsPage /></Probe></AppProvider>);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Definições' })).toBeTruthy());
    expect(screen.getByRole('link', { name: 'Fechar definições e voltar ao perfil' }).getAttribute('href')).toBe('/profile');
    for (const label of ['Perfil', 'Plano de aprendizagem', 'Conta e sincronização', 'Privacidade', 'Aparência e acessibilidade', 'Notificações', 'Instalação e acesso offline']) {
      const summary = screen.getByText(label).closest('summary');
      expect(summary).toBeTruthy();
      expect(summary?.parentElement?.hasAttribute('open')).toBe(false);
    }
    const profile = screen.getByText('Perfil').closest('summary')!;
    fireEvent.click(profile);
    const input = screen.getByLabelText('Nome de apresentação') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Ana' } });
    fireEvent.click(profile);
    fireEvent.click(profile);
    expect(input.value).toBe('Ana');
    expect((screen.getByRole('button', { name: 'Guardar nome' }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nome' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Nome guardado'));

    fireEvent.click(screen.getByText('Notificações'));
    expect(screen.getByText(/Funciona apenas enquanto a app está aberta/)).toBeTruthy();
    fireEvent.click(screen.getByText('Aparência e acessibilidade'));
    expect(screen.getByRole('radiogroup', { name: 'Tema da aplicação' })).toBeTruthy();
    fireEvent.click(screen.getByText('Instalação e acesso offline'));
    expect(screen.getByRole('heading', { name: 'Lumio no teu dispositivo' })).toBeTruthy();
  });
});
