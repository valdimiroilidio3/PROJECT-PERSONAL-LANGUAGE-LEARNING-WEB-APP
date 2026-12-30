'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Lightbulb, RotateCcw, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '@/components/AppContext';
import { PracticeNavigation } from '@/components/PracticeNavigation';
import { SpeakControl } from '@/components/Speech';
import { Confetti } from '@/components/effects';
import { EmptyState, PageHeader, ProgressBar, Tag } from '@/components/ui';
import { MultipleChoiceOptions } from '@/components/MultipleChoiceOptions';
import { Matching } from '@/components/exercises/Matching';
import { WordOrder } from '@/components/exercises/WordOrder';
import { FillBlank } from '@/components/exercises/FillBlank';
import { Dictation } from '@/components/exercises/Dictation';
import { ImageChoice } from '@/components/exercises/ImageChoice';
import { allPendingMistakes, MAX_SESSION, practiceSession, type PendingMistake } from '@/lib/mistakes';
import { correctAnswerOf, gradeExercise, gradeText, accuracyPercent, type SubmittedAnswer } from '@/lib/scoring';
import type { Exercise } from '@/lib/types';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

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
  'image-choice': 'Imagens',
};

export default function MistakesPage() {
  const { attempts, profile, language, recordAttempt } = useApp();
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('setup');
  const [queue, setQueue] = useState<PendingMistake[]>([]);
  const [index, setIndex] = useState(0);
  const [text, setText] = useState('');
  const [dictationMode, setDictationMode] = useState(false);
  const [feedback, setFeedback] = useState<{ correct: boolean; almost: boolean; correctAnswer: string; explanation: string; chosen: string | null } | null>(null);
  const [results, setResults] = useState<SessionResult[]>([]);
  const [persistFailures, setPersistFailures] = useState(0);
  const startedAt = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  const pending = useMemo(() => allPendingMistakes(attempts, profile.targetLanguage), [attempts, profile.targetLanguage]);
  const pendingCount = pending.length;

  const current = queue[index];
  const exercise = current?.exercise;

  useEffect(() => {
    if (phase === 'session') {
      setText('');
      setDictationMode(false);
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
    setFeedback(null);
    startedAt.current = Date.now();
  };

  const submit = (answer: SubmittedAnswer) => {
    if (!exercise || feedback) return;
    const isDictation = exercise.type === 'listening' && dictationMode && typeof answer === 'string';
    const grade = isDictation ? gradeText(answer as string, [exercise.audioText]) : gradeExercise(exercise, answer);
    const rightAnswer = isDictation ? exercise.audioText : correctAnswerOf(exercise);
    const correct = grade !== 'incorrect';
    setFeedback({ correct, almost: grade === 'almost', correctAnswer: rightAnswer, explanation: exercise.explanation, chosen: typeof answer === 'string' ? answer : null });
    setResults((previous) => [...previous, { exerciseId: exercise.id, correct }]);
    void recordAttempt({
      lessonId: current!.lessonId,
      exerciseId: exercise.id,
      exerciseType: exercise.type,
      category: exercise.category,
      correct,
      userAnswer: typeof answer === 'string' ? answer : answer.map(([term, translation]) => `${term} = ${translation}`).join('; '),
      correctAnswer: rightAnswer,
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
        <PracticeNavigation current="/mistakes" />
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
        <button type="button" onClick={() => setPhase('setup')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface hover:bg-cream" aria-label="Sair da prática"><X size={17} /></button>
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
        <h1 className="text-xl font-black leading-snug">{exercise.type === 'listening' && dictationMode ? 'Ouve e escreve o que ouves.' : exercise.prompt}</h1>

        {exercise.type === 'listening' && !dictationMode && language.speech && (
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
        {exercise.type === 'listening' && !feedback && <button type="button" className="btn-ghost mt-3" aria-pressed={dictationMode} onClick={() => setDictationMode((value) => !value)}>{dictationMode ? 'Voltar à escolha múltipla' : 'Praticar como ditado'}</button>}
        {'question' in exercise && !(exercise.type === 'listening' && dictationMode) && <p className="mt-5 text-lg font-bold">{exercise.question}</p>}
        {exercise.type === 'sentence' && <p className="mt-5 text-sm leading-relaxed">{exercise.hint}</p>}
        {exercise.translation && <p className="mt-2 text-xs text-muted">Dica: {exercise.translation}</p>}

        {exercise.type === 'word-order' && <WordOrder exercise={exercise} chosen={feedback ? 'respondido' : null} correctAnswer={feedback?.correctAnswer ?? ''} onSubmit={submit} />}
        {exercise.type === 'matching' && <Matching exercise={exercise} chosen={feedback ? 'respondido' : null} correctAnswer={feedback?.correctAnswer ?? ''} onSubmit={submit} />}
        {exercise.type === 'fill-blank' && <FillBlank exercise={exercise} chosen={feedback ? 'respondido' : null} correctAnswer={feedback?.correctAnswer ?? ''} onSubmit={submit} />}
        {exercise.type === 'listening' && dictationMode && <Dictation exercise={exercise} chosen={feedback ? 'respondido' : null} correctAnswer={feedback?.correctAnswer ?? ''} onSubmit={submit} />}
        {exercise.type === 'image-choice' && <ImageChoice exercise={exercise} chosen={feedback ? 'respondido' : null} correctAnswer={feedback?.correctAnswer ?? ''} onSubmit={submit} />}

        {'options' in exercise && !(exercise.type === 'listening' && dictationMode) && (
          <MultipleChoiceOptions
            options={exercise.options}
            chosen={feedback?.chosen ?? null}
            correctAnswer={feedback?.correctAnswer ?? ''}
            onSubmit={(option) => submit(option)}
          />
        )}

        {(exercise.type === 'translation' || exercise.type === 'sentence') && (
          <form className="mt-5" onSubmit={(event) => { event.preventDefault(); if (text.trim()) submit(text.trim()); }}>
            <label className="label" htmlFor="mistake-answer">A tua resposta</label>
            <input id="mistake-answer" ref={inputRef} aria-label="Resposta" value={text} onChange={(event) => setText(event.target.value)} disabled={!!feedback} className="input" placeholder={`Escreve em ${language.label.toLowerCase()}…`} autoComplete="off" />
            {!feedback && <button type="submit" className="btn-primary mt-4 w-full" disabled={!text.trim()}>Verificar resposta</button>}
          </form>
        )}

        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-5 rounded-2xl border p-4 ${feedback.correct ? 'border-success/30 bg-success-soft' : 'border-danger/30 bg-danger-soft'}`}
          >
            <p className="flex items-center gap-2 font-black">{feedback.correct ? <><CheckCircle2 size={18} className="text-success" /> {feedback.almost ? 'Quase certo — resposta aceite!' : 'Boa!'}</> : <><X size={18} className="text-danger" /> Ainda não é desta</>}</p>
            {(!feedback.correct || feedback.almost) && <p className="mt-2 text-sm">Resposta correta: <strong>{feedback.correctAnswer}</strong></p>}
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
