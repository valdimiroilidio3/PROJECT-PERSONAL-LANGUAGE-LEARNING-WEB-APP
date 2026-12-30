'use client';
import { useEffect, useState } from 'react';
import type { MatchingExercise } from '@/lib/types';
import type { ExerciseProps } from './types';
import { SpeakControl } from '@/components/Speech';
export function Matching({ exercise, chosen, onSubmit }: ExerciseProps<MatchingExercise>) {
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [timed, setTimed] = useState(false);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => { if (chosen === null) { setMatches({}); setSelected(null); setSeconds(0); setTimed(false); } }, [exercise.id, chosen]);
  useEffect(() => { if (!timed || chosen !== null) return; const timer = window.setInterval(() => setSeconds((n) => n + 1), 1000); return () => window.clearInterval(timer); }, [timed, chosen]);
  return <div className="mt-5">
    <button type="button" className="text-xs font-bold text-muted underline" onClick={() => setTimed((v) => !v)} aria-pressed={timed} disabled={chosen !== null}>Cronómetro opcional: {timed ? 'ligado' : 'desligado'}</button>
    {timed && <p className="mt-1 text-xs text-muted">Tempo decorrido: {seconds} s · sem penalização</p>}
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <div role="group" aria-label="Termos"><p className="label">Termos</p>{exercise.pairs.map((pair) => <div key={pair.term} className="mb-2 flex items-center gap-1"><button type="button" disabled={chosen !== null || !!matches[pair.term]} aria-pressed={selected === pair.term} onClick={() => setSelected(pair.term)} className={`min-h-11 w-full rounded-2xl border-2 border-b-4 px-4 py-3 text-left text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${selected === pair.term ? 'border-brand/50 bg-brand-soft' : 'border-line bg-surface'}`}>{pair.term}</button><SpeakControl text={pair.term} label={`Ouvir palavra ${pair.term}`} compact /></div>)}</div>
      <div role="group" aria-label="Traduções"><p className="label">Traduções</p>{[...exercise.pairs].reverse().map((pair) => <button key={pair.term} type="button" disabled={chosen !== null || Object.values(matches).includes(pair.translation)} onClick={() => { if (selected) { setMatches((prev) => ({ ...prev, [selected]: pair.translation })); setSelected(null); } }} className="mb-2 min-h-11 w-full rounded-2xl border-2 border-b-4 border-line bg-surface px-4 py-3 text-left text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-40">{pair.translation}</button>)}</div>
    </div>
    {Object.keys(matches).length > 0 && <p className="text-xs text-muted" aria-live="polite">{Object.entries(matches).map(([a, b]) => `${a} — ${b}`).join('; ')}</p>}
    {Object.keys(matches).length > 0 && chosen === null && <button type="button" onClick={() => { setMatches({}); setSelected(null); }} className="mt-2 text-xs font-bold text-muted underline">Limpar associações</button>}
    {chosen === null && <button type="button" className="btn-primary mt-5 w-full" disabled={Object.keys(matches).length !== exercise.pairs.length} onClick={() => onSubmit(Object.entries(matches))}>Verificar associações</button>}
  </div>;
}
