// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasLocalVoice, speak, speechRecognitionSupported, startRecognition } from '../lib/speech';

afterEach(() => vi.unstubAllGlobals());

describe('privacidade da voz', () => {
  it('não usa reconhecimento sem suporte local verificável', async () => {
    const start = vi.fn();
    class RemoteRecognition { start = start; }
    vi.stubGlobal('SpeechRecognition', RemoteRecognition);
    const onError = vi.fn();
    expect(speechRecognitionSupported()).toBe(false);
    expect(await startRecognition({ onText: vi.fn(), onError }, 'en-GB')).toBeNull();
    expect(start).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledOnce();
  });
  it('só inicia quando o browser confirma recurso instalado, com processamento local', async () => {
    const start = vi.fn(); const stop = vi.fn();
    class LocalRecognition {
      static available = vi.fn().mockResolvedValue('available');
      lang = ''; continuous = false; interimResults = false;
      onresult = null; onerror = null; onend = null;
      start = start; stop = stop;
    }
    Object.defineProperty(LocalRecognition.prototype, 'processLocally', { configurable: true, writable: true, value: false });
    vi.stubGlobal('SpeechRecognition', LocalRecognition);
    expect(speechRecognitionSupported()).toBe(true);
    const cancel = await startRecognition({ onText: vi.fn() }, 'fr-FR');
    expect(LocalRecognition.available).toHaveBeenCalledWith({ langs: ['fr-FR'], processLocally: true });
    expect(start).toHaveBeenCalledOnce();
    cancel?.(); expect(stop).toHaveBeenCalledOnce();
  });
  it('não inicia se o pacote local não estiver disponível ou o pedido for cancelado', async () => {
    const start = vi.fn();
    class LocalRecognition {
      static available = vi.fn().mockResolvedValue('downloadable');
      start = start; stop = vi.fn();
    }
    Object.defineProperty(LocalRecognition.prototype, 'processLocally', { writable: true, value: false });
    vi.stubGlobal('SpeechRecognition', LocalRecognition);
    expect(await startRecognition({ onText: vi.fn() }, 'nl-NL')).toBeNull();
    LocalRecognition.available.mockResolvedValue('available');
    const abort = new AbortController(); abort.abort();
    expect(await startRecognition({ onText: vi.fn() }, 'nl-NL', abort.signal)).toBeNull();
    expect(start).not.toHaveBeenCalled();
  });
  it('recusa vozes remotas e não recorre à voz predefinida desconhecida', async () => {
    const synth = { getVoices: () => [{ name: 'Cloud', lang: 'en-GB', voiceURI: 'cloud', localService: false, default: true }], speak: vi.fn(), cancel: vi.fn() };
    vi.stubGlobal('speechSynthesis', synth);
    expect(await hasLocalVoice('en-GB')).toBe(false);
    expect(await speak('hello', { lang: 'en-GB' })).toBe('no-voice');
    expect(synth.speak).not.toHaveBeenCalled();
  });
  it('seleciona voz local da língua certa e respeita a velocidade', async () => {
    const voice = { name: 'Local', lang: 'en-GB', voiceURI: 'local', localService: true, default: false };
    class Utterance { lang = ''; rate = 1; pitch = 1; voice: unknown; onend: (() => void) | null = null; onerror = null; constructor(public text: string) {} }
    const synth = { getVoices: () => [voice], cancel: vi.fn(), speak: vi.fn((utterance: Utterance) => utterance.onend?.()) };
    vi.stubGlobal('speechSynthesis', synth); vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
    expect(await speak('hello', { lang: 'en-GB', rate: 0.75 })).toBe('ok');
    const utterance = synth.speak.mock.calls[0][0];
    expect(utterance.voice).toBe(voice); expect(utterance.lang).toBe('en-GB'); expect(utterance.rate).toBe(0.75);
  });
});
