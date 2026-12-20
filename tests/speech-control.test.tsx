// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../components/AppContext';
import { SpeakControl } from '../components/Speech';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('controlos de áudio', () => {
  it('avisa quando não há voz local e não usa uma voz remota', async () => {
    const synth = { getVoices: () => [{ name: 'Remota', lang: 'en-GB', voiceURI: 'remote', localService: false, default: true }], speak: vi.fn(), cancel: vi.fn() };
    vi.stubGlobal('speechSynthesis', synth);
    render(<AppProvider><SpeakControl text="hello" label="Ouvir palavra hello" compact /></AppProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir palavra hello' }));
    expect(await screen.findByText('Não há voz local instalada para inglês.')).toBeTruthy();
    expect(synth.speak).not.toHaveBeenCalled();
    const speed = screen.getByRole('button', { name: /Velocidade normal/ });
    fireEvent.click(speed);
    expect(screen.getByRole('button', { name: /Velocidade lenta/ }).getAttribute('aria-pressed')).toBe('true');
  });
});
