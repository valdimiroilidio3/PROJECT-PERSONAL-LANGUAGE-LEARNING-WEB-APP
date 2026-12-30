// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import classifier from '../public/sw-classifier.js';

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

  it('mostra a imagem escolhida com nome acessível e fundo violeta', () => {
    render(<Splash />);
    const splash = screen.getByRole('status', { name: 'Lumio English — a abrir' });
    expect(splash.className).toContain('fixed inset-0');
    expect(splash.className).toContain('bg-[#6831da]');
    const image = splash.querySelector('img');
    expect(image?.getAttribute('src')).toBe('/images/lumio-abertura.webp');
    expect(image?.closest('[aria-hidden="true"]')).toBeTruthy();
    expect(splash.querySelector('.splash-wink')?.getAttribute('src')).toBe('/images/lumio-abertura-piscar.webp');
    expect(image?.getAttribute('alt')).toBe('');
    expect(splash.querySelector('button')).toBeNull();
    expect(splash.querySelector('a')).toBeNull();
    expect(splash.querySelector('.splash-orbit')).toBeNull();
  });

  it('inclui a imagem local e permite guardá-la para utilização offline', () => {
    expect(existsSync('public/images/lumio-abertura.webp')).toBe(true);
    expect(classifier.OPTIONAL_PRECACHE_URLS).toContain('/images/lumio-abertura.webp');
    expect(existsSync('public/images/lumio-abertura-piscar.webp')).toBe(true);
    expect(classifier.OPTIONAL_PRECACHE_URLS).toContain('/images/lumio-abertura-piscar.webp');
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
    expect(document.querySelector('.splash-wink')).toBeNull();
    act(() => vi.advanceTimersByTime(3_499));
    expect(screen.getByRole('status', { name: 'Lumio English — a abrir' })).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByRole('status', { name: 'Lumio English — a abrir' })).toBeNull();
    window.localStorage.removeItem('lumio.reduceMotion');
  });
});
