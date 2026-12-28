// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InstallProvider, isAppleMobile } from '../components/pwa/InstallProvider';
import { InstallCard } from '../components/pwa/InstallCard';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); Reflect.deleteProperty(navigator, 'serviceWorker'); });

function renderCard() { return render(<InstallProvider><InstallCard /></InstallProvider>); }
function makePrompt(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn().mockResolvedValue(undefined);
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome, platform: 'web' }) });
  return { event, prompt };
}

describe('instalação do Lumio', () => {
  it('guarda o pedido do browser e só mostra a instalação após um clique', async () => {
    renderCard();
    const { event, prompt } = makePrompt('accepted');
    act(() => { window.dispatchEvent(event); });
    expect(event.defaultPrevented).toBe(true);
    expect(prompt).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Instalar Lumio' }));
    await waitFor(() => expect(prompt).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Pedido de instalação aceite/)).toBeTruthy();
    expect(screen.queryByText(/O Lumio está instalado ou aberto como app/)).toBeNull();
    act(() => { window.dispatchEvent(new Event('appinstalled')); });
    expect(screen.getByText(/O Lumio está instalado ou aberto como app/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Instalar Lumio' })).toBeNull();
  });
  it('trata cancelamento sem alegar instalação e oferece instruções', async () => {
    renderCard();
    const { event } = makePrompt('dismissed');
    act(() => { window.dispatchEvent(event); });
    fireEvent.click(screen.getByRole('button', { name: 'Instalar Lumio' }));
    expect(await screen.findByText(/Instalação cancelada/)).toBeTruthy();
    expect(screen.getByText(/Abre o menu do browser/)).toBeTruthy();
  });
  it('oferece instruções para iPhone e iPad sem iniciar um pedido', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla iPhone');
    renderCard();
    expect(screen.getByText(/No Safari, toca em/)).toBeTruthy();
    expect(isAppleMobile('Safari', 'MacIntel', 5)).toBe(true);
    expect(isAppleMobile('Safari', 'MacIntel', 0)).toBe(false);
  });
  it('explica quando o service worker não controla a página', async () => {
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Verificar páginas guardadas' }));
    expect(await screen.findByText(/ainda não controla esta página offline/)).toBeTruthy();
  });
  it('verifica só caches do Lumio e não promete que todas as lições funcionam', async () => {
    const match = vi.fn(async (path: string) => path === '/review' ? undefined : new Response('ok'));
    const open = vi.fn().mockResolvedValue({ match });
    vi.stubGlobal('caches', { keys: vi.fn().mockResolvedValue(['lumio-precache-v3', 'outra-app']), open });
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { controller: {} } });
    renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'Verificar páginas guardadas' }));
    expect(await screen.findByText(/2 de 3 páginas principais/)).toBeTruthy();
    expect(open).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledWith('lumio-precache-v3');
    expect(screen.getByText(/não garante que todos os recursos/)).toBeTruthy();
  });
});
