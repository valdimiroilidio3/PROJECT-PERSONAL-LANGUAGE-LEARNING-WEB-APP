'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, Square, Volume2 } from 'lucide-react';
import { speak, speechRecognitionSupported, speechSynthesisSupported, startRecognition } from '@/lib/speech';
import { useApp } from './AppContext';

export function SpeakControl({ text, compact = false }: { text: string; compact?: boolean }) {
  const { language } = useApp();
  const [slow, setSlow] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    setSupported(speechSynthesisSupported());
    setSpeaking(false);
  }, [text]);

  // Ao desmontar: para qualquer síntese pendente e evita setState tardio.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!supported || !language.speech) return null;

  const play = async () => {
    setSpeaking(true);
    await speak(text, { rate: slow ? 0.75 : 1, lang: language.locale });
    if (mountedRef.current) setSpeaking(false);
  };

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => void play()}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink transition hover:border-ink/30 hover:bg-sun-soft"
        aria-label={speaking ? 'A reproduzir áudio' : 'Ouvir a frase'}
        title="Ouvir a frase"
      >
        <Volume2 size={16} className={speaking ? 'animate-pulse' : ''} />
      </button>
      {!compact && (
        <button
          type="button"
          onClick={() => setSlow((value) => !value)}
          className={`rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition ${slow ? 'bg-brand text-white' : 'bg-cream text-muted hover:text-ink'}`}
          aria-pressed={slow}
          title="Reprodução mais lenta"
        >
          0.75×
        </button>
      )}
    </div>
  );
}

export function SpeechInput({
  value,
  onChange,
  placeholder = 'Escreva a sua resposta…',
  minRows = 2,
  autoSendOnFinal = false,
  onSend,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minRows?: number;
  /** Envia automaticamente a mensagem quando a fala terminar (modo conversa por voz). */
  autoSendOnFinal?: boolean;
  onSend?: (text: string) => void;
}) {
  const { language } = useApp();
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [stopRecognition, setStopRecognition] = useState<(() => void) | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const latestValue = useRef(value);
  const failedRef = useRef(false);

  useEffect(() => {
    latestValue.current = value;
  }, [value]);

  // Ao desmontar durante uma escuta: para o reconhecimento e liberta o microfone.
  useEffect(() => () => stopRef.current?.(), []);

  useEffect(() => setSupported(speechRecognitionSupported() && language.speech), [language.speech]);

  const toggle = () => {
    if (listening) {
      stopRecognition?.();
      return;
    }
    setMessage(null);
    failedRef.current = false;
    const stop = startRecognition({
      onText: (text) => onChange(text),
      onError: (error) => {
        failedRef.current = true;
        setMessage(error);
      },
      onEnd: () => {
        stopRef.current = null;
        setListening(false);
        setStopRecognition(null);
        const finalText = latestValue.current.trim();
        if (autoSendOnFinal && !failedRef.current && onSend && finalText) {
          onSend(finalText);
        }
      },
    }, language.locale);
    if (!stop) {
      setMessage('Este browser não suporta reconhecimento de voz. Use o campo de texto.');
      return;
    }
    stopRef.current = stop;
    setStopRecognition(() => () => {
      stopRef.current = null;
      stop();
    });
    setListening(true);
  };

  return (
    <div>
      <div className="flex items-start gap-2">
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={minRows}
          className="input resize-y"
          aria-label="Resposta na língua alvo"
        />
        {supported && (
          <button
            type="button"
            onClick={toggle}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${listening ? 'bg-danger text-white' : 'border border-line bg-surface text-ink hover:bg-sun-soft'}`}
            aria-label={listening ? 'Parar gravação' : 'Falar a resposta'}
            title={listening ? 'Parar gravação' : 'Falar a resposta'}
          >
            {listening ? <Square size={17} /> : <Mic size={18} />}
          </button>
        )}
      </div>
      {value && supported && (
        <p className="mt-2 text-xs text-muted">
          Texto reconhecido para confirmação: <span className="font-semibold text-ink">{value}</span>
        </p>
      )}
      {autoSendOnFinal && supported && !message && (
        <p className="mt-2 text-xs text-muted">Modo conversa: a mensagem é enviada quando parares de falar. Toca no microfone para começar/parar.</p>
      )}
      {message && <p className="mt-2 text-xs text-danger">{message}</p>}
      {!supported && (
        <p className="mt-2 text-xs text-muted">
          O reconhecimento de voz não está disponível neste browser. Pode sempre escrever; a pronúncia não é avaliada automaticamente.
        </p>
      )}
    </div>
  );
}
