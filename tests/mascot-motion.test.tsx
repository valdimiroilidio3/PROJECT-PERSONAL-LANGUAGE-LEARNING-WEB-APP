// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MASCOT_SCENARIOS } from '../lib/mascot-scenarios';

const motionPreference = vi.hoisted(() => ({ reduced: false }));
vi.mock('@/lib/theme', () => ({ useResolvedReduceMotion: () => motionPreference.reduced }));
import { Mascot } from '../components/Mascot';

afterEach(() => { cleanup(); motionPreference.reduced = false; });
describe('loba mascote', () => {
  it('é estática por defeito, incluindo avatares e navegação', () => {
    render(<Mascot />);
    expect(screen.getByRole('img', { name: /Nori/ }).getAttribute('src')).toContain('/images/lottie/nori-boas-vindas.webp');
  });
  it.each(['greet', 'celebrate', 'encourage'] as const)('reproduz a reação %s uma vez', (motion) => {
    render(<Mascot motion={motion} />);
    const image = screen.getByRole('img', { name: /Nori/ });
    expect(image.classList.contains(`nori-reaction-${motion}`)).toBe(true);
    if (motion === 'greet') {
      expect(image.getAttribute('src')).toContain('/images/lottie/nori-boas-vindas.webp');
      expect(screen.getByTestId('lottie-greeting')).toBeTruthy();
    } else {
      expect(image.getAttribute('src')).not.toContain('-static.webp');
    }
  });
  it('seleciona a animação contextual e respeita movimento reduzido', () => {
    const view = render(<Mascot motion="celebrate" scenario="23-resposta-correta" />);
    const image = screen.getByRole('img', { name: /Nori/ });
    expect(image.getAttribute('src')).toContain('23-resposta-correta.webp');
    motionPreference.reduced = true;
    view.rerender(<Mascot motion="celebrate" scenario="23-resposta-correta" />);
    expect(image.getAttribute('src')).toContain('23-resposta-correta-static.webp');
  });
  it('aguarda a saída da splash antes de iniciar a animação', async () => {
    const splash = document.createElement('div');
    splash.setAttribute('aria-label', 'Lumio English — a abrir');
    document.body.appendChild(splash);
    render(<Mascot lively />);
    const image = screen.getByRole('img', { name: /Nori/ });
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    expect(image.getAttribute('src')).toContain('/images/lottie/nori-boas-vindas.webp');
    expect(fetchSpy).not.toHaveBeenCalled();
    splash.remove();
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledWith('/images/lottie/nori-boas-vindas.json', expect.anything()));
    fetchSpy.mockRestore();
  });
  it('interrompe o movimento com o separador oculto sem repetir a reação ao regressar', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    visibility.mockReturnValue('visible');
    const view = render(<Mascot motion="greet" scenario="02-inicio-aula" />);
    const image = screen.getByRole('img', { name: /Nori/ });
    expect(image.getAttribute('src')).toContain('02-inicio-aula.webp');
    visibility.mockReturnValue('hidden');
    fireEvent(document, new Event('visibilitychange'));
    expect(image.getAttribute('src')).toContain('02-inicio-aula-static.webp');
    visibility.mockReturnValue('visible');
    fireEvent(document, new Event('visibilitychange'));
    expect(image.getAttribute('src')).toContain('02-inicio-aula-static.webp');
    view.rerender(<Mascot motion="celebrate" scenario="23-resposta-correta" />);
    expect(image.getAttribute('src')).toContain('23-resposta-correta.webp');
    visibility.mockRestore();
  });
  it('recorre a uma imagem local estática quando a animação falha', () => {
    render(<Mascot motion="greet" scenario="02-inicio-aula" />);
    const image = screen.getByRole('img', { name: /Nori/ });
    fireEvent.error(image);
    expect(image.getAttribute('src')).toContain('02-inicio-aula-static.webp');
    fireEvent.error(image);
    expect(image.getAttribute('src')).toContain('01-boas-vindas-fallback.png');
  });
  it('recorre ao PNG quando um WebP estático falha', () => {
    render(<Mascot scenario="42-erro-sistema" />);
    const image = screen.getByRole('img', { name: /Nori/ });
    fireEvent.error(image);
    expect(image.getAttribute('src')).toContain('01-boas-vindas-fallback.png');
  });
  it('inclui os 55 ficheiros animados e os respetivos estáticos', () => {
    expect(MASCOT_SCENARIOS).toHaveLength(55);
    for (const scenario of MASCOT_SCENARIOS) {
      const base = join(process.cwd(), 'public/images/mascote', scenario);
      expect(existsSync(`${base}.webp`)).toBe(true);
      expect(existsSync(`${base}-static.webp`)).toBe(true);
      expect(readFileSync(`${base}.webp`).includes(Buffer.from('ANIM'))).toBe(true);
      expect(readFileSync(`${base}-static.webp`).includes(Buffer.from('ANIM'))).toBe(false);
    }
  });
});
