// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Splash } from '../components/Splash';

describe('splash do Lumio English', () => {
  beforeEach(() => {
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

  it('inicia a onda após três segundos e meio, sem mostrar contagem', () => {
    render(<Splash />);
    act(() => vi.advanceTimersByTime(3_499));
    const splash = screen.getByRole('status', { name: 'Lumio English — a abrir' });
    expect(splash.textContent).not.toMatch(/\d/);
    expect(splash.className).not.toContain('splash-wave-exit');
    act(() => vi.advanceTimersByTime(1));
    expect(splash.className).toContain('splash-wave-exit');
    expect(splash.querySelectorAll('.splash-wave-shape path')).toHaveLength(3);
    act(() => vi.advanceTimersByTime(1_400));
    expect(screen.queryByRole('status', { name: 'Lumio English — a abrir' })).toBeNull();
  });

  it('mantém os três segundos e meio mas dispensa a onda com movimento reduzido', () => {
    window.localStorage.setItem('lumio.reduceMotion', 'true');
    render(<Splash />);
    act(() => vi.advanceTimersByTime(3_499));
    expect(screen.getByRole('status', { name: 'Lumio English — a abrir' })).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole('status', { name: 'Lumio English — a abrir' })).toBeNull();
    window.localStorage.removeItem('lumio.reduceMotion');
  });
});
