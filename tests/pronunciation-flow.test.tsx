// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '../components/AppContext';
import { Pronunciation } from '../components/exercises/Pronunciation';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('exercício de fala', () => {
  it('só pede reconhecimento depois do clique e anuncia a correspondência textual', async () => {
    const instances: FakeRecognition[] = [];
    class FakeRecognition {
      static available = vi.fn().mockResolvedValue('available');
      lang = ''; continuous = false; interimResults = false; processLocally = false;
      onresult: ((event: { results: Array<Array<{ transcript: string }>> }) => void) | null = null;
      onerror = null; onend: (() => void) | null = null;
      constructor() { instances.push(this); }
      start = vi.fn(); stop = vi.fn();
    }
    Object.defineProperty(FakeRecognition.prototype, 'processLocally', { configurable: true, writable: true, value: false });
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    render(<AppProvider><Pronunciation text="Good morning Ana" /></AppProvider>);
    expect(FakeRecognition.available).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Praticar pronúncia/ }));
    expect(FakeRecognition.available).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Falar' }));
    await waitFor(() => expect(instances[0]?.start).toHaveBeenCalledOnce());
    expect(instances[0]?.processLocally).toBe(true); expect(instances[0]?.lang).toBe('en-GB');
    act(() => { instances[0]?.onresult?.({ results: [[{ transcript: 'good morning ana' }]] }); instances[0]?.onend?.(); });
    expect(screen.getByText('Correspondência do texto: 100/100')).toBeTruthy();
    expect(screen.getByText(/não mede sotaque/)).toBeTruthy();
  });
  it('oferece alternativa quando reconhecimento local não é suportado', () => {
    vi.stubGlobal('SpeechRecognition', undefined);
    render(<AppProvider><Pronunciation text="Hello" /></AppProvider>);
    fireEvent.click(screen.getByRole('button', { name: /Praticar pronúncia/ }));
    expect(screen.getByText(/O reconhecimento local não está disponível/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Falar' })).toBeNull();
  });
});
