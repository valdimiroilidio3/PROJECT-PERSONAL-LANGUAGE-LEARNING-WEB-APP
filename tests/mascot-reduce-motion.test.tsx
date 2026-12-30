// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Mascot } from '../components/Mascot';
import { setReduceMotion } from '../lib/theme';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

describe('preferência de movimento da mascote', () => {
  it('responde à mudança na app mesmo quando o browser não tem matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    render(<Mascot motion="celebrate" scenario="23-resposta-correta" />);
    const image = screen.getByRole('img', { name: /Nori/ });
    expect(image.getAttribute('src')).toContain('23-resposta-correta.webp');
    act(() => setReduceMotion(true));
    expect(image.getAttribute('src')).toContain('23-resposta-correta-static.webp');
    act(() => setReduceMotion(false));
    expect(image.getAttribute('src')).toContain('23-resposta-correta.webp');
  });
});
