// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A splash lê apenas `ready` do AppContext — mock controlado por teste.
const appState = { ready: false };
vi.mock('../components/AppContext', () => ({
  useApp: () => appState,
}));

import { Splash } from '../components/Splash';

describe('splash do Lumio English', () => {
  beforeEach(() => {
    appState.ready = false;
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('mostra apenas o nome centrado sobre fundo violeta', () => {
    render(<Splash />);
    const splash = screen.getByRole('status', { name: 'Lumio English — a abrir' });
    expect(screen.getByText('Lumio')).toBeTruthy();
    expect(splash.className).toContain('fixed inset-0');
    expect(splash.className).toContain('bg-[#7C3AED]');
    expect(splash.querySelector('img')).toBeNull();
    expect(splash.querySelector('button')).toBeNull();
    expect(splash.querySelector('a')).toBeNull();
    expect(splash.querySelector('.splash-orbit')).toBeNull();
  });

  it('limpa os temporizadores ao desmontar', () => {
    const { unmount } = render(<Splash />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('fecha quando a aplicação está pronta (e o mínimo breve passou) — sem flash de conteúdo', () => {
    const { rerender } = render(<Splash />);
    act(() => {
      vi.advanceTimersByTime(700);
    });
    // Ainda visível: a app não está pronta — nunca fecha antes disso.
    expect(screen.getByRole('status', { name: 'Lumio English — a abrir' })).toBeTruthy();

    appState.ready = true;
    rerender(<Splash />);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(screen.queryByRole('status', { name: 'Lumio English — a abrir' })).toBeNull();
  });

  it('nunca fica presa: ao fim de 6s fecha mesmo sem a app ficar pronta', () => {
    render(<Splash />);
    act(() => {
      vi.advanceTimersByTime(6_001);
    });
    expect(screen.queryByRole('status', { name: 'Lumio English — a abrir' })).toBeNull();
  });

  it('com movimento reduzido, fecha assim que a app está pronta (sem espera de animação)', () => {
    window.localStorage.setItem('lumio.reduceMotion', 'true');
    appState.ready = true;
    render(<Splash />);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(screen.queryByRole('status', { name: 'Lumio English — a abrir' })).toBeNull();
    window.localStorage.removeItem('lumio.reduceMotion');
  });
});
