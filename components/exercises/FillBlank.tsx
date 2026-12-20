'use client';
import { useEffect, useState } from 'react';
import type { FillBlankExercise } from '@/lib/types';
import type { ExerciseProps } from './types';
export function FillBlank({ exercise, chosen, onSubmit }: ExerciseProps<FillBlankExercise>) {
  const [text, setText] = useState('');
  useEffect(() => { if (chosen === null) setText(''); }, [exercise.id, chosen]);
  return <div><p className="mt-5 text-lg font-bold">{exercise.sentence}</p><form className="mt-5" onSubmit={(event) => { event.preventDefault(); if (text.trim()) onSubmit(text.trim()); }}>
    <label className="label" htmlFor="blank-answer">A tua resposta</label>
    <input id="blank-answer" aria-label="Resposta" value={text} onChange={(event) => setText(event.target.value)} disabled={chosen !== null} className="input" autoComplete="off" />
    {chosen === null && <button type="submit" className="btn-primary mt-4 w-full" disabled={!text.trim()}>Verificar resposta</button>}
  </form></div>;
}
