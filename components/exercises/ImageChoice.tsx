'use client';
import Image from 'next/image';
import { useLayoutEffect, useState } from 'react';
import type { ImageChoiceExercise } from '@/lib/types';
import type { ExerciseProps } from './types';
export function ImageChoice({ exercise, chosen, onSubmit }: ExerciseProps<ImageChoiceExercise>) {
  const [selected, setSelected] = useState<string | null>(null);
  useLayoutEffect(() => { if (chosen === null) setSelected(null); }, [exercise.id, chosen]);
  return <div className="mt-5">
    <div className="grid grid-cols-2 gap-3" role="group" aria-label="Imagens de resposta">
      {exercise.choices.map((choice) => <button key={choice.id} type="button" disabled={chosen !== null} aria-label={choice.alt} aria-pressed={selected === choice.id} onClick={() => setSelected(choice.id)} className={`rounded-2xl border-2 border-b-4 flex min-h-40 flex-col items-center justify-between gap-3 p-3 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${selected === choice.id ? 'border-brand bg-brand-soft' : 'border-line bg-surface'}`}>
        <Image src={choice.src} alt="" width={160} height={120} unoptimized className="mx-auto h-28 w-full object-contain" />
        <span className="leading-snug">{choice.alt}</span>
      </button>)}
    </div>
    {chosen === null && <button type="button" className="btn-primary mt-4 w-full" disabled={!selected} onClick={() => { if (selected) onSubmit(selected); }}>Verificar resposta</button>}
  </div>;
}
