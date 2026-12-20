'use client';
import { useEffect, useState } from 'react';
import type { FillBlankExercise } from '@/lib/types';
import type { ExerciseProps } from './types';
import { SpeakControl } from '@/components/Speech';
export function FillBlank({ exercise, chosen, onSubmit }: ExerciseProps<FillBlankExercise>) {
  const [text, setText] = useState('');
  useEffect(() => { if (chosen === null) setText(''); }, [exercise.id, chosen]);
  return <div><p className="mt-5 text-lg font-bold">{exercise.sentence}</p><SpeakControl text={exercise.sentence.replace(/_{2,}/g, '')} label="Ouvir frase incompleta" compact /><form className="mt-5" onSubmit={(event) => { event.preventDefault(); if (text.trim()) onSubmit(text.trim()); }}>
    <label className="label" htmlFor="blank-answer">A tua resposta</label>
    <input id="blank-answer" aria-label="Resposta" value={text} onChange={(event) => setText(event.target.value)} disabled={chosen !== null} className="input" autoComplete="off" />
    {chosen === null && <button type="submit" className="btn-primary mt-4 w-full" disabled={!text.trim()}>Verificar resposta</button>}
  </form></div>;
}
