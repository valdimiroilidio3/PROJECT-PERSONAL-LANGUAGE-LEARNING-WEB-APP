'use client';
import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { speechMatchScore } from '@/lib/pronunciation';
import { speechRecognitionSupported, startRecognition } from '@/lib/speech';
import { useApp } from '@/components/AppContext';
import { SpeakControl } from '@/components/Speech';

/** A pontuação compara apenas o texto transcrito, não avalia fonética. */
export function Pronunciation({ text }: { text: string }) {
  const { language } = useApp();
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const [heard, setHeard] = useState('');
  const [score, setScore] = useState<number | null>(null);
  const [error, setError] = useState('');
  const lastText = useRef('');
  const failedRef = useRef(false);
  const stopRef = useRef<(() => void) | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const supported = speechRecognitionSupported();
  useEffect(() => () => { requestRef.current?.abort(); stopRef.current?.(); }, []);

  const start = async () => {
    setStarting(true); setError(''); setScore(null); setHeard(''); lastText.current = ''; failedRef.current = false;
    const request = new AbortController(); requestRef.current = request;
    const stop = await startRecognition({
      onText: (value) => { if (!request.signal.aborted) { lastText.current = value; setHeard(value); } },
      onError: (message) => { if (!request.signal.aborted) { failedRef.current = true; setError(message); setListening(false); } },
      onEnd: () => {
        if (request.signal.aborted) return;
        setListening(false); stopRef.current = null;
        if (!failedRef.current && lastText.current.trim()) setScore(speechMatchScore(text, lastText.current));
      },
    }, language.locale, request.signal);
    if (request.signal.aborted) { stop?.(); return; }
    setStarting(false);
    if (stop) { stopRef.current = stop; setListening(true); }
  };
  const close = () => { requestRef.current?.abort(); stopRef.current?.(); stopRef.current = null; setListening(false); setStarting(false); setOpen(false); };
  return <div className="mt-2">
    {!open ? <button type="button" className="text-xs font-bold text-brand-ink underline" onClick={() => setOpen(true)}>Praticar pronúncia: {text}</button> : <div className="rounded-2xl border border-line bg-cream p-3">
      <p className="text-sm font-bold">Diz: “{text}”</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <SpeakControl text={text} label="Ouvir a frase para praticar" compact />
        {supported && <button type="button" className="btn-ghost" disabled={starting} onClick={() => { if (listening) stopRef.current?.(); else void start(); }}>{listening ? <><Square size={15} /> Parar</> : <><Mic size={15} /> Falar</>}</button>}
        <button type="button" className="text-xs font-bold underline" onClick={close}>Fechar</button>
      </div>
      {!supported && <p className="mt-2 text-xs text-muted">O reconhecimento local não está disponível neste browser. Podes ouvir a frase.</p>}
      <div role="status" aria-live="polite" className="mt-2 text-sm">
        {error && <p>{error}</p>}
        {heard && <p>Texto reconhecido: “{heard}”</p>}
        {score !== null && <p className="font-bold">Correspondência do texto: {score}/100</p>}
      </div>
      <p className="mt-2 text-xs text-muted">A pontuação compara palavras reconhecidas; não mede sotaque nem pronúncia fonética. O microfone só é ativado ao tocares em Falar.</p>
    </div>}
  </div>;
}
