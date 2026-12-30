// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { LottieGreeting } from '../components/LottieGreeting';

const player = vi.hoisted(() => ({
  load: vi.fn(), destroy: vi.fn(), listeners: {} as Record<string, () => void>,
}));
vi.mock('lottie-web', () => ({ default: { loadAnimation: player.load } }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); player.listeners = {}; });

describe('saudação Lottie', () => {
  it('carrega apenas quando ativa, mostra após inicializar e limpa ao parar', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ v: '5.9.0' }) });
    vi.stubGlobal('fetch', fetchMock);
    player.load.mockReturnValue({ addEventListener: (name: string, cb: () => void) => { player.listeners[name] = cb; }, destroy: player.destroy });
    const onReady = vi.fn();
    const view = render(<LottieGreeting active={false} onReady={onReady} />);
    expect(fetchMock).not.toHaveBeenCalled();
    view.rerender(<LottieGreeting active onReady={onReady} />);
    await waitFor(() => expect(player.load).toHaveBeenCalledOnce());
    expect(player.load.mock.calls[0][0]).toMatchObject({ renderer: 'svg', loop: false, autoplay: true, animationData: { v: '5.9.0' } });
    expect(screen.getByTestId('lottie-greeting').className).toContain('opacity-0');
    act(() => player.listeners.DOMLoaded());
    expect(onReady).toHaveBeenLastCalledWith(true);
    expect(screen.getByTestId('lottie-greeting').className).toContain('opacity-100');
    view.rerender(<LottieGreeting active={false} onReady={onReady} />);
    expect(player.destroy).toHaveBeenCalledOnce();
    expect(onReady).toHaveBeenLastCalledWith(false);
  });

  it('mantém fallback quando a animação não está disponível', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    const onReady = vi.fn();
    render(<LottieGreeting active onReady={onReady} />);
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    expect(player.load).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalledWith(true);
  });

  it('o recurso tem camadas animadas e imagens incorporadas', () => {
    const animation = JSON.parse(readFileSync('public/images/lottie/nori-boas-vindas.json', 'utf8'));
    expect(animation.layers).toHaveLength(5);
    expect(animation.assets.every((asset: { p: string }) => asset.p.startsWith('data:image/png;base64,'))).toBe(true);
    expect(animation.layers.map((layer: { nm: string }) => layer.nm)).toEqual(expect.arrayContaining(['Braço a acenar', 'Cauda', 'Piscar olho esquerdo', 'Piscar olho direito']));
  });
});
