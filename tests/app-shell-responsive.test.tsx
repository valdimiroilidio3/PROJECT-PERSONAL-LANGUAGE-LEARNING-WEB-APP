// @vitest-environment jsdom
/**
 * FASE 9 — contrato de "mobile chrome": a navegação fixa inferior não pode
 * tapar o conteúdo e as áreas seguras têm de ser respeitadas.
 *
 * Nota honesta: jsdom não calcula layout (não sabe medir 320px reais), por isso
 * estes testes verificam o contrato de classes/ARIA — não substituem o teste
 * manual em larguras reais (320/375/390/430/tablet/desktop), que fica
 * documentado em VALIDATION_REPORT.md como não executado nesta sandbox.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

describe('AppShell — contrato mobile (FASE 9)', () => {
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

  it('o conteúdo principal tem espaço por baixo da navegação fixa e o nav inferior respeita a área segura', async () => {
    render(
      <AppProvider>
        <Probe>
          <p>conteúdo</p>
        </Probe>
      </AppProvider>,
    );
    await waitFor(() => expect(screen.getByRole('navigation', { name: /navegação inferior/i })).toBeTruthy());

    const bottomNav = screen.getByRole('navigation', { name: /navegação inferior/i });
    expect(bottomNav.className).toContain('lg:hidden');
    expect(bottomNav.className).toContain('pb-[env(safe-area-inset-bottom)]');

    const main = screen.getByRole('main');
    // pb-28 (7rem) garante que o conteúdo não fica por baixo do nav fixo;
    // outline-none + tabIndex -1 são o alvo do skip-link.
    expect(main.className).toContain('pb-28');
    expect(main.id).toBe('conteudo-principal');

    // Sidebar só a partir de lg — no telemóvel o chrome é o header + nav inferior.
    const sidebar = screen.getByRole('complementary', { name: /barra lateral/i });
    expect(sidebar.className).toContain('hidden');
    expect(sidebar.className).toContain('lg:flex');
  });

  it('abre o perfil pelo avatar em mobile e desktop, sem atalho direto para definições', async () => {
    render(<AppProvider><Probe><p>conteúdo</p></Probe></AppProvider>);
    await waitFor(() => expect(screen.getAllByRole('link', { name: 'Abrir o teu perfil' })).toHaveLength(2));
    for (const link of screen.getAllByRole('link', { name: 'Abrir o teu perfil' })) expect(link.getAttribute('href')).toBe('/profile');
    expect(screen.queryAllByRole('link').filter((link) => link.getAttribute('href') === '/settings')).toHaveLength(0);
  });

  it('oferece acesso móvel ao tutor, prática e simulados sem substituir a barra inferior', async () => {
    render(<AppProvider><Probe><p>conteúdo</p></Probe></AppProvider>);
    const button = await screen.findByRole('button', { name: 'Mais opções' });
    fireEvent.click(button);
    const menu = screen.getByRole('navigation', { name: 'Mais opções de aprendizagem' });
    expect(within(menu).getByRole('link', { name: /tutor/i }).getAttribute('href')).toBe('/tutor');
    expect(within(menu).getByRole('link', { name: /^praticar/i }).getAttribute('href')).toBe('/practice');
    expect(within(menu).getByRole('link', { name: /simulados/i }).getAttribute('href')).toBe('/exames');
    expect(screen.getByRole('navigation', { name: /navegação inferior/i })).toBeTruthy();
  });

  it('a navegação inferior expõe exatamente os destinos válidos para mobile', async () => {
    render(
      <AppProvider>
        <Probe>
          <p>conteúdo</p>
        </Probe>
      </AppProvider>,
    );
    await waitFor(() => expect(screen.getByRole('navigation', { name: /navegação inferior/i })).toBeTruthy());

    const links = screen.getAllByRole('link').filter((link) => link.closest('[aria-label="Navegação inferior"]'));
    const hrefs = links.map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(['/', '/learn', '/review', '/vocabulary', '/progress']);
    // Sem destinos para fora da app nem âncoras vazias.
    for (const href of hrefs) expect(href).toMatch(/^\/[a-z]*$/);
  });
});
