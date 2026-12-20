'use client';
import { useEffect, useState } from 'react';
import type { WordOrderExercise } from '@/lib/types';
import type { ExerciseProps } from './types';
import { SpeakControl } from '@/components/Speech';
export function WordOrder({ exercise, chosen, onSubmit }: ExerciseProps<WordOrderExercise>) {
  const [order, setOrder] = useState<number[]>([]);
  useEffect(() => { if (chosen === null) setOrder([]); }, [exercise.id, chosen]);
  return <div className="mt-5">
    <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-2xl border border-dashed border-line bg-cream p-3" role="group" aria-label="Frase construída">
      {order.length === 0 && <span className="text-xs text-muted">Toca nas palavras para montar a frase…</span>}
      {order.map((i) => <button key={i} type="button" disabled={chosen !== null} onClick={() => setOrder((prev) => prev.filter((n) => n !== i))} className="rounded-xl border border-line bg-surface px-3 py-3 text-sm font-bold">{exercise.words[i]}</button>)}
    </div>
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Palavras disponíveis">
      {exercise.words.map((word, i) => ({ word, i })).reverse().map(({ word, i }) => <span key={i} className="inline-flex items-center gap-1"><button type="button" disabled={chosen !== null || order.includes(i)} onClick={() => setOrder((prev) => [...prev, i])} className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-bold disabled:opacity-40">{word}</button><SpeakControl text={word} label={`Ouvir palavra ${word}`} compact /></span>)}
    </div>
    {chosen === null && <button type="button" className="btn-primary mt-5 w-full" disabled={order.length !== exercise.words.length} onClick={() => onSubmit(order.map((i) => exercise.words[i]).join(' '))}>Verificar frase</button>}
  </div>;
}
