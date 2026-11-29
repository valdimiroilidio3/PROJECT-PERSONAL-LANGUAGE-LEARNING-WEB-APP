'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Lightbulb, RotateCcw, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useApp } from '@/components/AppContext';
import { SpeakControl } from '@/components/Speech';
import { Confetti } from '@/components/effects';
import { EmptyState, PageHeader, ProgressBar, Tag } from '@/components/ui';
import { allPendingMistakes, MAX_SESSION, practiceSession, type PendingMistake } from '@/lib/mistakes';
import { correctAnswerOf, isExerciseCorrect, accuracyPercent, type SubmittedAnswer } from '@/lib/scoring';
import type { Exercise } from '@/lib/types';

type Phase = 'setup' | 'session' | 'summary';

interface SessionResult {
  exerciseId: string;
  correct: boolean;
}

const typeLabels: Record<Exercise['type'], string> = {
  'multiple-choice': 'Escolha',
  listening: 'Audição',
  dialogue: 'Diálogo',
  reading: 'Leitura',
  translation: 'Tradução',
  sentence: 'Escrita',
  'fill-blank': 'Completar',
  'word-order': 'Ordem das palavras',
  matching: 'Associação',
};

export default function MistakesPage() {
  const { attempts, profile, language, recordAttempt } = useApp();
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('setup');
  const [queue, setQueue] = useState<PendingMistake[]>([]);
  const [index, setIndex] = useState(0);
  const [text, setText] = useState('');
  const [order, setOrder] = useState<number[]>([]);
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ correct: boolean; correctAnswer: string; explanation: string } | null>(null);
  const [results, setResults] = useState<SessionResult[]>([]);
  const [persistFailures, setPersistFailures] = useState(0);
  const startedAt = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  const pending = useMemo(() => allPendingMistakes(attempts, profile.targetLanguage), [attempts, profile.targetLanguage]);
  const pendingCount = pending.length;

  const current = queue[index];
  const exercise = current?.exercise;

  const shuffledWords = useMemo(() => {
    if (!exercise || exercise.type !== 'word-order') return [];
    return exercise.words.map((word, wordIndex) => ({ word, wordIndex })).reverse();
  }, [exercise]);

  const shuffledTranslations = useMemo(() => {
    if (!exercise || exercise.type !== 'matching') return [];
    return [...exercise.pairs].reverse();
  }, [exercise]);

  useEffect(() => {
    if (phase === 'session') {
      setText('');
      setOrder([]);
      setMatches({});
      setSelectedTerm(null);
      setFeedback(null);
      startedAt.current = Date.now();
      window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 40);
    }
  }, [index, phase]);

  const startSession = () => {
    const items = practiceSession(attempts, profile.targetLanguage);
    if (items.length === 0) return;
    setQueue(items);
    setIndex(0);
    setResults([]);
    setPersistFailures(0);
    setPhase('session');
    setText('');
    setOrder([]);
    setMatches({});
    setSelectedTerm(null);
    setFeedback(null);
    startedAt.current = Date.now();
  };

  const submit = (answer: SubmittedAnswer) => {
    if (!exercise || feedback) return;
    const correct = isExerciseCorrect(exercise, answer);
    setFeedback({ correct, correctAnswer: correctAnswerOf(exercise), explanation: exercise.explanation });
    setResults((previous) => [...previous, { exerciseId: exercise.id, correct }]);
    void recordAttempt({
      lessonId: current!.lessonId,
      exerciseId: exercise.id,
      exerciseType: exercise.type,
      category: exercise.category,
      correct,
      userAnswer: typeof answer === 'string' ? answer : answer.map(([term, translation]) => `${term} = ${translation}`).join('; '),
      correctAnswer: correctAnswerOf(exercise),
      durationMs: Math.min(120_000, Date.now() - startedAt.current),
      xpAwarded: 0,
      source: 'practice',
    }).catch(() => setPersistFailures((value) => value + 1));
  };

  const next = () => {
    if (index + 1 < queue.length) {
      setIndex((value) => value + 1);
      return;
    }
    setPhase('summary');
  };

  // ---------------------------------------------------------------- setup
  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader
          eyebrow="Revisão de erros"
          title="Praticar os meus erros"
          description="Cada exercício que erraste nas lições volta aqui até o acertares. Acertar tira-o da lista na próxima sessão — sem XP extra, isto é revisão."
          action={<Link href="/review" className="btn-ghost">Rever vocabulário</Link>}
        />
        {pendingCount === 0 ? (
          <EmptyState
            title="Sem erros por praticar"
            description="As tuas respostas mais recentes estão corretas — nada pendente. Continua pelas lições e a revisão acompanha."
            href="/learn"
            linkLabel="Voltar ao percurso"
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="card flex flex-col justify-between gap-6" aria-labelledby="mistakes-hero-title">
              <div>
                <p className="eyebrow">Fila de revisão</p>
                <p className="mt-2 text-6xl font-black tracking-tight text-ink sm:text-7xl">{pendingCount}</p>
                <h1 id="mistakes-hero-title" className="mt-2 text-xl font-black">
                  {pendingCount === 1 ? 'exercício pendente' : 'exercícios pendentes'}
                </h1>
                <p className="mt-2 max-w-md text-sm text-muted">
                  A sessão mostra até {MAX_SESSION} de cada vez, sempre os erros mais recentes primeiro. Cada resposta certa sai da fila — sem XP, sem dramaturgia, só prática.
                </p>
              </div>
              <button type="button" className="btn-primary w-full" onClick={startSession}>
                Começar sessão <ArrowRight size={16} />
              </button>
            </section>
            <aside className="card" aria-label="O que está na fila">
              <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Em fila</p>
              <ul className="mt-3 divide-y divide-line">
                {pending.slice(0, MAX_SESSION).map((item) => (
                  <li key={`${item.lessonId}-${item.exercise.id}`} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                    <span className="min-w-0">
                      <span className="block font-bold">{item.exercise.prompt}</span>
                      <span className="mt-0.5 block text-muted">{item.lessonTitle}</span>
                    </span>
                    <Tag tone="neutral">{typeLabels[item.exercise.type]}</Tag>
                  </li>
                ))}
              </ul>
              {pending.length > MAX_SESSION && (
                <p className="mt-2 text-[11px] text-muted">+ {pending.length - MAX_SESSION} mais depois de terminares estes.</p>
              )}
            </aside>
          </div>
        )}
      </div>
    );
  }

  // --------------------------------------------------------------- summary
  if (phase === 'summary') {
    const fixed = results.filter((item) => item.correct).length;
    const total = results.length;
    const stillWrong = queue.filter((item) => results.find((result) => result.exerciseId === item.exercise.id)?.correct === false);
    const allFixed = total > 0 && fixed === total;
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card text-center">
          {allFixed && !reduceMotion && <Confetti mode="burst" />}
          <p className="eyebrow">Prática concluída</p>
          <h1 className="mt-2 text-3xl font-black">{allFixed ? 'Erros resolvidos!' : 'Boa sessão'}</h1>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-success-soft p-4"><p className="text-3xl font-black">{fixed}/{total}</p><p className="text-xs font-bold text-muted">resolvidos</p></div>
            <div className="rounded-2xl bg-cream p-4"><p className="text-3xl font-black">{accuracyPercent(fixed, total)}%</p><p className="text-xs font-bold text-muted">acerto</p></div>
          </div>
          {persistFailures > 0 && (
            <p className="mt-4 rounded-2xl bg-sun-soft px-4 py-2 text-xs text-ink" role="status">
              {persistFailures === 1
                ? '1 resposta não pôde ser registada neste dispositivo — pode reaparecer na próxima sessão.'
                : `${persistFailures} respostas não puderam ser registadas neste dispositivo — podem reaparecer na próxima sessão.`}
            </p>
          )}
          {stillWrong.length > 0 && (
            <p className="mt-4 text-xs text-muted">
              {stillWrong.length === 1 ? '1 exercício continua pendente' : `${stillWrong.length} exercícios continuam pendentes`} — voltam na próxima sessão.
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button type="button" className="btn-ghost flex-1" onClick={() => setPhase('setup')}><RotateCcw size={15} aria-hidden /> Praticar novamente</button>
            <Link href="/review" className="btn-primary flex-1">Voltar à revisão <ArrowRight size={16} /></Link>
          </div>
        </div>

        {stillWrong.length > 0 && (
          <section className="card mt-5 text-left" aria-labelledby="still-wrong-title">
            <h2 id="still-wrong-title" className="text-lg font-black">O que continua difícil</h2>
            <div className="mt-4 space-y-3">
              {stillWrong.map((item) => (
                <div key={`${item.lessonId}-${item.exercise.id}`} className="rounded-2xl bg-cream p-4">
                  <p className="text-xs text-muted">{item.lessonTitle} · {item.exercise.prompt}</p>
                  <p className="mt-1 font-extrabold text-success">{correctAnswerOf(item.exercise)}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{item.exercise.explanation}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // --------------------------------------------------------------- session
  if (!exercise || !current) return null;
  const progressLabel = `Exercício ${index + 1} de ${queue.length}`;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center gap-4">
        <button type="button" onClick={() => setPhase('setup')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-white hover:bg-cream" aria-label="Sair da prática"><X size={17} /></button>
        <div className="flex-1"><ProgressBar value={index} max={queue.length} label="Progresso da prática" /></div>
      </div>
      <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-muted" aria-live="polite">{progressLabel}</p>
      <p className="mb-2"><Tag tone="sun">{current.lessonTitle}</Tag></p>

      <motion.div
        key={exercise.id}
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="card relative"
      >
        <h1 className="text-xl font-black leading-snug">{exercise.prompt}</h1>

        {exercise.type === 'listening' && language.speech && (
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-cream p-4">
            <SpeakControl text={exercise.audioText} />
            <span className="text-xs text-muted">Ouve quantas vezes quiseres.</span>
          </div>
        )}
        {exercise.type === 'reading' && (
          <p className="mt-5 whitespace-pre-line rounded-2xl bg-cream p-4 text-sm leading-relaxed">{exercise.passage}</p>
        )}
        {exercise.type === 'dialogue' && (
          <div className="mt-5 space-y-2 rounded-2xl bg-cream p-4">
            {exercise.lines.map((line, lineIndex) => (
              <p key={lineIndex} className={`text-sm ${lineIndex === exercise.blankIndex && !feedback ? 'font-black text-sun-ink' : ''}`}>
                {lineIndex === exercise.blankIndex ? (feedback ? feedback.correctAnswer : '____') : line}
              </p>
            ))}
          </div>
        )}
        {'question' in exercise && <p className="mt-5 text-lg font-bold">{exercise.question}</p>}
        {exercise.type === 'fill-blank' && <p className="mt-5 text-lg font-bold">{exercise.sentence}</p>}
        {exercise.type === 'sentence' && <p className="mt-5 text-sm leading-relaxed">{exercise.hint}</p>}
        {exercise.translation && <p className="mt-2 text-xs text-muted">Dica: {exercise.translation}</p>}

        {exercise.type === 'word-order' && (
          <div className="mt-5">
            <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-2xl border border-dashed border-line bg-cream p-3">
              {order.length === 0 && <span className="text-xs text-muted">Toca nas palavras para montar a frase…</span>}
              {order.map((wordIndex) => (
                <button key={wordIndex} type="button" disabled={!!feedback} onClick={() => setOrder((previous) => previous.filter((value) => value !== wordIndex))} className="rounded-xl border border-line bg-white px-3 py-3 text-sm font-bold">
                  {exercise.words[wordIndex]}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {shuffledWords.map(({ word, wordIndex }) => (
                <button key={wordIndex} type="button" disabled={!!feedback || order.includes(wordIndex)} onClick={() => setOrder((previous) => [...previous, wordIndex])} className="rounded-2xl border border-line bg-white px-4 py-3 text-sm font-bold transition hover:border-ink/40 disabled:opacity-40">
                  {word}
                </button>
              ))}
            </div>
          </div>
        )}

        {exercise.type === 'matching' && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="label">{language.termLabel}</p>
              {exercise.pairs.map((pair) => {
                const matched = matches[pair.term];
                return (
                  <button key={pair.term} type="button" disabled={!!feedback || !!matched} onClick={() => setSelectedTerm(pair.term)} className={`mb-2 w-full rounded-2xl border px-4 py-3 text-left text-sm font-bold transition ${selectedTerm === pair.term ? 'border-ink bg-sun-soft' : matched ? 'border-success bg-success-soft' : 'border-line bg-white hover:border-ink/30'}`}>
                    {pair.term}
                  </button>
                );
              })}
            </div>
            <div>
              <p className="label">{language.translationLabel}</p>
              {shuffledTranslations.map((pair) => (
                <button key={pair.term} type="button" disabled={!!feedback} onClick={() => {
                  if (!selectedTerm) return;
                  setMatches((previous) => ({ ...previous, [selectedTerm]: pair.translation }));
                  setSelectedTerm(null);
                }} className="mb-2 w-full rounded-2xl border border-line bg-white px-4 py-3 text-left text-sm font-bold transition hover:border-ink/30">
                  {pair.translation}
                </button>
              ))}
            </div>
            {Object.keys(matches).length > 0 && !feedback && (
              <button type="button" onClick={() => setMatches({})} className="text-xs font-bold text-muted underline">Limpar associações</button>
            )}
          </div>
        )}

        {'options' in exercise && (
          <div className="mt-5 space-y-2">
            {exercise.options.map((option, optionIndex) => {
              const chosenRight = feedback && option === feedback.correctAnswer;
              return (
                <button
                  key={option}
                  type="button"
                  disabled={!!feedback}
                  onClick={() => submit(option)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left text-sm font-bold transition disabled:cursor-default ${
                    feedback && chosenRight ? 'border-success bg-success-soft text-success' : 'border-line bg-white hover:border-ink/40'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-black opacity-70">{String.fromCharCode(65 + optionIndex)}</span>
                    <span>{option}</span>
                  </span>
                  {feedback && chosenRight && <CheckCircle2 size={17} className="shrink-0" />}
                </button>
              );
            })}
          </div>
        )}

        {(exercise.type === 'translation' || exercise.type === 'sentence' || exercise.type === 'fill-blank') && (
          <form className="mt-5" onSubmit={(event) => { event.preventDefault(); if (text.trim()) submit(text.trim()); }}>
            <label className="label" htmlFor="mistake-answer">A tua resposta</label>
            <input id="mistake-answer" ref={inputRef} aria-label="Resposta" value={text} onChange={(event) => setText(event.target.value)} disabled={!!feedback} className="input" placeholder={`Escreve em ${language.label.toLowerCase()}…`} autoComplete="off" />
            {!feedback && <button type="submit" className="btn-primary mt-4 w-full" disabled={!text.trim()}>Verificar resposta</button>}
          </form>
        )}

        {exercise.type === 'word-order' && !feedback && (
          <button type="button" className="btn-primary mt-5 w-full" disabled={order.length !== exercise.words.length} onClick={() => submit(order.map((wordIndex) => exercise.words[wordIndex]).join(' '))}>
            Verificar frase
          </button>
        )}

        {exercise.type === 'matching' && !feedback && (
          <button type="button" className="btn-primary mt-5 w-full" disabled={Object.keys(matches).length !== exercise.pairs.length} onClick={() => submit(Object.entries(matches) as Array<[string, string]>)}>
            Verificar associações
          </button>
        )}

        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-5 rounded-2xl border p-4 ${feedback.correct ? 'border-success/30 bg-success-soft' : 'border-danger/30 bg-danger-soft'}`}
          >
            <p className="flex items-center gap-2 font-black">{feedback.correct ? <><CheckCircle2 size={18} className="text-success" /> Boa!</> : <><X size={18} className="text-danger" /> Ainda não é desta</>}</p>
            {!feedback.correct && <p className="mt-2 text-sm">Resposta correta: <strong>{feedback.correctAnswer}</strong></p>}
            <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-muted"><Lightbulb size={15} className="mt-0.5 shrink-0 text-sun-ink" aria-hidden /> {feedback.explanation}</p>
            <button type="button" className="btn-primary mt-4 w-full" onClick={next}>
              {index + 1 === queue.length ? 'Ver resultado' : 'Próximo exercício'} <ArrowRight size={16} />
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
