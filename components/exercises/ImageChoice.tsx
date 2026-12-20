'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import type { ImageChoiceExercise } from '@/lib/types';
import type { ExerciseProps } from './types';
export function ImageChoice({ exercise, chosen, onSubmit }: ExerciseProps<ImageChoiceExercise>) {
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => { if (chosen === null) setSelected(null); }, [exercise.id, chosen]);
  return <div className="mt-5">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="group" aria-label="Imagens de resposta">
      {exercise.choices.map((choice) => <button key={choice.id} type="button" disabled={chosen !== null} aria-pressed={selected === choice.id} onClick={() => setSelected(choice.id)} className={`rounded-2xl border p-3 text-sm font-bold ${selected === choice.id ? 'border-brand bg-brand-soft' : 'border-line bg-surface'}`}>
        <Image src={choice.src} alt={choice.alt} width={160} height={120} unoptimized className="mx-auto h-28 w-full object-contain" />
      </button>)}
    </div>
    {chosen === null && <button type="button" className="btn-primary mt-4 w-full" disabled={!selected} onClick={() => { if (selected) onSubmit(selected); }}>Verificar resposta</button>}
  </div>;
}
