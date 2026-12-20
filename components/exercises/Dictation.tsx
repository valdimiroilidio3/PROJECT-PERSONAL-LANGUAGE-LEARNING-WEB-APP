'use client';
import { useEffect, useState } from 'react';
import { SpeakControl } from '@/components/Speech';
import { useLocalVoice } from '@/components/useLocalVoice';
import { useApp } from '@/components/AppContext';
import type { ListeningExercise } from '@/lib/types';
import type { ExerciseProps } from './types';
export function Dictation({ exercise, chosen, onSubmit }: ExerciseProps<ListeningExercise>) {
  const { language } = useApp();
  const [text, setText] = useState('');
  const supported = useLocalVoice(language.locale, language.speech);
  useEffect(() => { if (chosen === null) setText(''); }, [exercise.id, chosen]);
  return <div className="mt-5">
    {supported === null ? <p role="status" className="text-sm text-muted">A verificar as vozes locais…</p> : supported ? <div className="flex items-center gap-3"><SpeakControl text={exercise.audioText} /><span className="text-xs text-muted">Ouve as vezes que precisares.</span></div> : <p role="status" className="rounded-2xl bg-sun-soft p-4 text-sm">Áudio indisponível neste browser. Usa a transcrição como alternativa: <strong>{exercise.audioText}</strong></p>}
    <form className="mt-5" onSubmit={(event) => { event.preventDefault(); if (text.trim()) onSubmit(text.trim()); }}>
      <label htmlFor="dictation-answer" className="label">Escreve o que ouviste</label>
      <input id="dictation-answer" value={text} onChange={(event) => setText(event.target.value)} disabled={chosen !== null} className="input" autoComplete="off" />
      {chosen === null && <button type="submit" className="btn-primary mt-4 w-full" disabled={!text.trim()}>Verificar resposta</button>}
    </form>
  </div>;
}
