// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Splash } from '../components/Splash';

describe('splash de introdução', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('primeira visita: fica ~5s e regista lumio.introSeen no fim', () => {
    vi.useFakeTimers();
    render(<Splash />);
    expect(screen.getByRole('status', { name: 'Lumio — a abrir' })).toBeTruthy();
    expect(window.localStorage.getItem('lumio.introSeen')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(4_999);
    });
    expect(screen.getByRole('status', { name: 'Lumio — a abrir' })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2);
    });
    expect(screen.queryByRole('status', { name: 'Lumio — a abrir' })).toBeNull();
    expect(window.localStorage.getItem('lumio.introSeen')).toBe('1');
  });

  it('visitas seguintes: fecha após ~1.5s', () => {
    vi.useFakeTimers();
    window.localStorage.setItem('lumio.introSeen', '1');
    render(<Splash />);
    expect(screen.getByRole('status', { name: 'Lumio — a abrir' })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(1_499);
    });
    expect(screen.getByRole('status', { name: 'Lumio — a abrir' })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2);
    });
    expect(screen.queryByRole('status', { name: 'Lumio — a abrir' })).toBeNull();
  });

  it('sem localStorage disponível: comporta-se como primeira visita e não rebenta', () => {
    vi.useFakeTimers();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    render(<Splash />);
    expect(screen.getByRole('status', { name: 'Lumio — a abrir' })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(5_001);
    });
    expect(screen.queryByRole('status', { name: 'Lumio — a abrir' })).toBeNull();
  });
});
