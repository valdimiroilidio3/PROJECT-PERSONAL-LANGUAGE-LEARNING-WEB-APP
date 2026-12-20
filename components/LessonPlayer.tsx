'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion, useAnimation } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, Flame, Heart, RotateCcw, Star, Trophy, VolumeX, X } from 'lucide-react';
import { useApp } from './AppContext';
import { Mascot } from './Mascot';
import { SpeakControl } from './Speech';
import { speechSynthesisSupported } from '@/lib/speech';
import { clearLessonSession, loadLessonSession, saveLessonSession, type LessonSessionSnapshot } from '@/lib/lesson-session';
import { ProgressBar, Tag } from './ui';
import { MultipleChoiceOptions } from './MultipleChoiceOptions';
import { Confetti, CountUp, popIn } from './effects';
import { levelLabel } from '@/lib/languages';
import { recommendLesson } from '@/lib/analytics';
import { useGoalStreak } from '@/components/useGoalStreak';
import { buildJourney, starsFor } from '@/lib/journey';
import { lessonsFor } from '@/lib/content';
import { correctAnswerOf, isExerciseCorrect, accuracyPercent, maxLessonXp, type SubmittedAnswer } from '@/lib/scoring';
import type { Exercise, Lesson, LessonMistake } from '@/lib/types';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

interface Feedback {
  correct: boolean;
  answer: string;
  explanation: string;
  correctAnswer: string;
  praise: string;
}

const PRAISE = ['Correto!', 'Excelente!', 'É isso mesmo!', 'Boa!', 'Resposta certa!', 'Muito bem!'];

interface SkillStat {
  label: string;
  correct: number;
  total: number;
}

interface Summary {
  xp: number;
  correct: number;
  total: number;
  durationMs: number;
  mistakes: LessonMistake[];
  skills: SkillStat[];
}

function answerLabel(answer: SubmittedAnswer): string {
  if (typeof answer === 'string') return answer;
  return answer.map(([term, translation]) => `${term} = ${translation}`).join('; ');
}

/** Uses the lesson's own vocabulary examples; never invents content. */
function additionalExample(lesson: Lesson, exercise: Exercise | undefined): string | null {
  if (!exercise) return null;
  const target = correctAnswerOf(exercise).toLowerCase();
  const seed = lesson.vocabulary.find((item) => {
    const word = item.term.toLowerCase();
    return target === word || target.includes(word) || item.example.toLowerCase().includes(target);
  });
  return seed?.example || null;
}

export function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const { language, recordAttempt, completeLesson, storageMode, completions, profile, attempts, allCompletions, allAttempts } = useApp();
  const streakDays = useGoalStreak(profile, allCompletions ?? completions, allAttempts ?? attempts).streak;
  const [phase, setPhase] = useState<'intro' | 'playing' | 'summary'>('intro');
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [text, setText] = useState('');
  const [order, setOrder] = useState<number[]>([]);
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [selectedEnglish, setSelectedEnglish] = useState<string | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [attemptWarning, setAttemptWarning] = useState<number | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);
  const [unitMilestone, setUnitMilestone] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const results = useRef<Record<string, boolean>>({});
  const wrongAnswers = useRef(new Map<string, { prompt: string; userAnswer: string; correctAnswer: string; explanation: string }>());
  // Attempts are recorded alongside the lesson; individual failures must never
  // abort the lesson completion itself, so each promise settles to a result object.
  const pendingAttempts = useRef<Array<Promise<{ ok: true } | { ok: false; error: unknown }>>>([]);
  const finishing = useRef(false);
  const answerLock = useRef(false);
  const startedAt = useRef(Date.now());
  const lessonStartedAt = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const cardControls = useAnimation();

  const exercisesForNext = useMemo(() => lessonsFor(profile.targetLanguage), [profile.targetLanguage]);
  const nextLesson = useMemo(() => {
    const candidate = recommendLesson(profile, exercisesForNext, completions, lesson.id);
    return candidate && candidate.id !== lesson.id ? candidate : null;
  }, [profile, exercisesForNext, completions, lesson.id]);
  const exercise = lesson.exercises[index];
  // Recuperação de sessão (24h max): candidata oferecida no intro, nunca aplicada sem o aluno escolher.
  const [resumeCandidate, setResumeCandidate] = useState<LessonSessionSnapshot | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mistakesMade = Object.values(results.current).filter((correct) => !correct).length;
  const hearts = Math.max(0, 3 - mistakesMade);

  useEffect(() => {
    let cancelled = false;
    setResumeCandidate(null);
    void loadLessonSession(lesson).then((snapshot) => {
      if (!cancelled) setResumeCandidate(snapshot);
    });
    return () => { cancelled = true; };
  }, [lesson]);

  // Foco na pergunta a cada exercício (leitores de ecrã acompanham a transição).
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [index]);

  const persistSession = (nextIndex: number) => {
    const snapshot: LessonSessionSnapshot = {
      version: 1,
      lessonId: lesson.id,
      index: nextIndex,
      results: { ...results.current },
      wrongAnswers: [...wrongAnswers.current.entries()].map(([exerciseId, value]) => ({ exerciseId, ...value })),
      savedAt: new Date().toISOString(),
    };
    // Best-effort: falha de escrita não bloqueia a lição (o XP/conclusão têm o seu próprio fluxo).
    void saveLessonSession(snapshot).catch(() => undefined);
  };

  const shuffledWords = useMemo(() => {
    if (!exercise || exercise.type !== 'word-order') return [];
    return exercise.words.map((word, i) => ({ word, i })).reverse();
  }, [exercise]);

  const shuffledTranslations = useMemo(() => {
    if (!exercise || exercise.type !== 'matching') return [];
    return [...exercise.pairs].reverse();
  }, [exercise]);

  const resetExerciseState = () => {
    setFeedback(null);
    setText('');
    setOrder([]);
    setMatches({});
    setSelectedEnglish(null);
    answerLock.current = false;
    startedAt.current = Date.now();
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  const promptOf = (item: Exercise) => (item.type === 'reading' || item.type === 'listening' ? item.question : item.prompt);

  const submit = (answer: SubmittedAnswer) => {
    if (!exercise || feedback || answerLock.current) return;
    answerLock.current = true;
    const correct = isExerciseCorrect(exercise, answer);
    results.current[exercise.id] = correct;
    // Numa repetição após erro: acertar apaga o erro registado desta questão.
    if (correct) wrongAnswers.current.delete(exercise.id);
    if (!correct) {
      // Abalo curto no cartão do exercício — feedback físico sem punir.
      if (!reduceMotion) void cardControls.start({ x: [0, -14, 12, -9, 6, 0], transition: { duration: 0.45 } });
      wrongAnswers.current.set(exercise.id, {
        prompt: promptOf(exercise),
        userAnswer: answerLabel(answer),
        correctAnswer: correctAnswerOf(exercise),
        explanation: exercise.explanation,
      });
    }
    setFeedback({
      correct,
      answer: answerLabel(answer),
      explanation: exercise.explanation,
      correctAnswer: correctAnswerOf(exercise),
      praise: PRAISE[Math.floor(Math.random() * PRAISE.length)],
    });
    persistSession(index + 1);
    pendingAttempts.current.push(recordAttempt({
      lessonId: lesson.id,
      exerciseId: exercise.id,
      exerciseType: exercise.type,
      category: exercise.category,
      correct,
      userAnswer: answerLabel(answer),
      correctAnswer: correctAnswerOf(exercise),
      durationMs: Math.min(120_000, Date.now() - startedAt.current),
      xpAwarded: 0,
      source: 'lesson',
    }).then(
      () => ({ ok: true as const }),
      (error: unknown) => ({ ok: false as const, error }),
    ));
  };

  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    setIsFinishing(true);
    setSaveError(null);
    try {
      // Attempt failures are reported, never used to fail the lesson.
      const attemptResults = await Promise.all(pendingAttempts.current);
      pendingAttempts.current = [];
      const failedAttempts = attemptResults.filter((result) => !result.ok);
      if (failedAttempts.length > 0) {
        setAttemptWarning(failedAttempts.length);
      }
      const correct = Object.values(results.current).filter(Boolean).length;
      const total = lesson.exercises.length;
      const mistakes: LessonMistake[] = lesson.exercises
        .filter((item) => results.current[item.id] === false)
        .map((item) => wrongAnswers.current.get(item.id)
          ? { exerciseId: item.id, ...wrongAnswers.current.get(item.id)! }
          : {
            exerciseId: item.id,
            prompt: promptOf(item),
            userAnswer: '',
            correctAnswer: correctAnswerOf(item),
            explanation: item.explanation,
          });
      const durationMs = Date.now() - lessonStartedAt.current;
      const xp = await completeLesson({ lesson, correctCount: correct, totalExercises: total, durationMs, mistakes });
      // Milestone da unidade — só depois de a lição ficar guardada. Dispara apenas
      // na conclusão que fecha a unidade (nem antes, nem numa repetição sem transição).
      const completedIds = new Set(completions.map((item) => item.lessonId));
      const closingUnit = buildJourney(lessonsFor(profile.targetLanguage))
        .find((unit) => unit.lessons.some((item) => item.id === lesson.id));
      let milestoneUnitId: string | null = null;
      if (closingUnit) {
        const wasComplete = closingUnit.lessons.every((item) => completedIds.has(item.id));
        const isComplete = closingUnit.lessons.every((item) => completedIds.has(item.id) || item.id === lesson.id);
        const justClosed = !wasComplete && isComplete;
        milestoneUnitId = justClosed ? closingUnit.id : null;
        setUnitMilestone(justClosed ? closingUnit.title : null);
      } else {
        setUnitMilestone(null);
      }
      // Celebração da vez no percurso: só quando esta conclusão foi mesmo
      // guardada (xp > 0, nunca em revisão/repetição nem em falha de escrita).
      try {
        if (xp > 0) {
          window.sessionStorage.setItem('lumio.justCompleted', lesson.id);
          if (milestoneUnitId) window.sessionStorage.setItem('lumio.justCompletedUnit', milestoneUnitId);
          else window.sessionStorage.removeItem('lumio.justCompletedUnit');
        }
      } catch {
        /* sem sessionStorage — o percurso funciona na mesma */
      }
      const labels: Record<Exercise['type'], string> = {
        'multiple-choice': 'Escolha',
        translation: 'Tradução',
        'word-order': 'Ordem das palavras',
        matching: 'Associação',
        'fill-blank': 'Preenchimento',
        listening: 'Escuta',
        dialogue: 'Diálogo',
        sentence: 'Escrita',
        reading: 'Leitura',
      };
      const skillMap = new Map<string, SkillStat>();
      for (const item of lesson.exercises) {
        const result = results.current[item.id];
        if (result === undefined) continue;
        const label = labels[item.type];
        const stat = skillMap.get(label) ?? { label, correct: 0, total: 0 };
        stat.total += 1;
        if (result) stat.correct += 1;
        skillMap.set(label, stat);
      }
      void clearLessonSession(lesson.id);
      setSummary({ xp, correct, total, durationMs, mistakes, skills: [...skillMap.values()] });
      setPhase('summary');
    } catch (error) {
      setSaveError(error instanceof Error
        ? `Não foi possível guardar a lição: ${error.message}`
        : 'Não foi possível guardar a lição neste dispositivo. Verifica o espaço disponível e tenta novamente.');
    } finally {
      finishing.current = false;
      setIsFinishing(false);
    }
  };

  const next = () => {
    if (index + 1 >= lesson.exercises.length) {
      void finish();
      return;
    }
    setIndex((value) => value + 1);
    resetExerciseState();
  };

  const retry = () => {
    if (!feedback || feedback.correct) return;
    setFeedback(null);
    setText('');
    setOrder([]);
    setMatches({});
    setSelectedEnglish(null);
    answerLock.current = false;
    startedAt.current = Date.now();
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  if (saveError) {
    return (
      <div className="mx-auto max-w-md py-14 text-center">
        <div className="card">
          <Mascot className="mx-auto h-28 w-28" mood="wink" />
          <p className="mt-2 text-xs font-extrabold uppercase tracking-[0.18em] text-muted">Falha ao guardar</p>
          <h1 className="mt-2 text-2xl font-black">Não conseguimos guardar a lição</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted" role="alert">{saveError}</p>
          <p className="mt-2 text-xs leading-relaxed text-muted">As tuas respostas desta sessão não se perderam — tenta guardar novamente. Se o problema continuar, o progresso fica apenas em memória até conseguires guardar.</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button type="button" className="btn-primary flex-1" onClick={() => void finish()}>Tentar novamente</button>
            <Link href="/learn" className="btn-ghost flex-1">Voltar ao percurso</Link>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'intro') {
    return (
      <div className="mx-auto max-w-3xl">
        <Link href="/learn" className="mb-5 inline-flex items-center gap-1 text-sm font-bold text-muted hover:text-ink"><ArrowLeft size={15} /> Percurso</Link>
        <div className="card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Tag tone="sun">{levelLabel(lesson.languageId, lesson.level)} · {lesson.category}</Tag>
              <h1 className="mt-3 text-3xl font-black tracking-tight">{lesson.title}</h1>
              <p className="mt-1 text-sm text-muted">{lesson.subtitle}</p>
            </div>
            <Mascot className="h-24 w-24" mood="wink" />
          </div>
          <div className="relative mt-6 overflow-hidden rounded-3xl border border-line">
            <Image
              src="/images/nori-lesson.jpg"
              alt="Nori junto a um quadro, a explicar a lição com formas e setas desenhadas a giz"
              width={1376}
              height={768}
              priority
              className="h-32 w-full object-cover object-[50%_28%] sm:h-44"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-panel/55 via-panel/10 to-transparent" aria-hidden />
          </div>
          <div className="mt-6 rounded-3xl bg-cream p-5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Objetivo da lição</p>
            <p className="mt-1 text-sm font-semibold leading-relaxed">{lesson.objective}</p>
          </div>
          <div className="mt-6 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-2xl border border-line p-3"><p className="font-black">{lesson.exercises.length}</p><p className="text-muted">exercícios</p></div>
            <div className="rounded-2xl border border-line p-3"><p className="font-black">{lesson.minutes} min</p><p className="text-muted">duração estimada</p></div>
            <div className="rounded-2xl border border-line p-3"><p className="font-black">{maxLessonXp()} XP</p><p className="text-muted">recompensa máxima</p></div>
          </div>
          <h2 className="mt-7 text-sm font-black">Vocabulário desta lição</h2>
          <div className="mt-3 divide-y divide-line rounded-3xl border border-line">
            {lesson.vocabulary.map((item) => (
              <div key={item.term} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-bold">{item.term} <span className="font-normal text-muted">— {item.translation}</span></p>
                  <p className="mt-0.5 truncate text-xs text-muted">{item.example || item.context}</p>
                </div>
                {language.speech && <SpeakControl text={item.term || item.example} compact />}
              </div>
            ))}
          </div>
          {resumeCandidate && (
            <div className="mt-6 rounded-3xl border border-sun-ink/25 bg-sun-soft p-4" role="status">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-sun-ink">Tens uma sessão por terminar</p>
              <p className="mt-1 text-sm leading-snug">
                {Object.keys(resumeCandidate.results).length} {Object.keys(resumeCandidate.results).length === 1 ? 'resposta confirmada' : 'respostas confirmadas'} — próxima é o exercício{' '}
                <strong>{Math.min(resumeCandidate.index + 1, lesson.exercises.length)} de {lesson.exercises.length}</strong>.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  className="btn-primary flex-1 !py-2.5 text-xs"
                  onClick={() => {
                    results.current = { ...resumeCandidate.results };
                    wrongAnswers.current = new Map(resumeCandidate.wrongAnswers.map((entry) => [entry.exerciseId, { prompt: entry.prompt, userAnswer: entry.userAnswer, correctAnswer: entry.correctAnswer, explanation: entry.explanation }]));
                    pendingAttempts.current = [];
                    setAttemptWarning(null);
                    startedAt.current = Date.now();
                    lessonStartedAt.current = Date.now();
                    const allAnswered = resumeCandidate.index >= lesson.exercises.length;
                    setIndex(resumeCandidate.index);
                    setResumeCandidate(null);
                    if (allAnswered) {
                      // A sessão fechou no "Ver resultado" — conclui o que faltava sem repetir respostas.
                      setPhase('playing');
                      void finish();
                      return;
                    }
                    setPhase('playing');
                    resetExerciseState();
                  }}
                >
                  <RotateCcw size={15} aria-hidden /> Continuar sessão
                </button>
                <button
                  type="button"
                  className="btn-ghost flex-1 !py-2.5 text-xs"
                  onClick={() => {
                    void clearLessonSession(lesson.id);
                    setResumeCandidate(null);
                    startedAt.current = Date.now();
                    lessonStartedAt.current = Date.now();
                    results.current = {};
                    wrongAnswers.current = new Map();
                    pendingAttempts.current = [];
                    setAttemptWarning(null);
                    setIndex(0);
                    setPhase('playing');
                    resetExerciseState();
                  }}
                >
                  Recomeçar do zero
                </button>
              </div>
            </div>
          )}
          {!resumeCandidate && (
            <button
              type="button"
              className="btn-primary mt-7 w-full"
              onClick={() => {
                startedAt.current = Date.now();
                lessonStartedAt.current = Date.now();
                results.current = {};
                pendingAttempts.current = [];
                setAttemptWarning(null);
                setIndex(0);
                setPhase('playing');
                resetExerciseState();
              }}
            >
              Começar lição <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (phase === 'summary' && summary) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card relative overflow-hidden text-center">
          {summary.xp > 0 && <Confetti mode="rain" />}
          {summary.xp > 0 && !reduceMotion && (
            <motion.div aria-hidden className="pointer-events-none absolute left-1/2 top-20 h-52 w-52 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgb(139_92_246/0.4),transparent_68%)] blur-2xl" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: [0, 1, 0.75], scale: [0.6, 1.15, 1] }} transition={{ duration: 1.1, ease: 'easeOut' }} />
          )}
          <motion.div animate={!reduceMotion && summary.xp > 0 ? { y: [0, -16, 0] } : { y: 0 }} transition={{ duration: 0.65, repeat: summary.xp > 0 ? 2 : 0, ease: 'easeOut' }}>
            <Mascot className="mx-auto h-32 w-32" mood={summary.xp > 0 ? 'celebrate' : 'happy'} />
          </motion.div>
          <p className="mt-2 text-xs font-extrabold uppercase tracking-[0.18em] text-muted">Lição concluída</p>
          <h1 className="mt-2 text-3xl font-black">Muito bem!</h1>
          <p className="mt-2 text-sm text-muted">{storageMode === 'indexeddb' ? 'Os teus resultados ficaram guardados neste browser.' : 'Os teus resultados ficam apenas em memória nesta sessão e perdem-se ao fechar.'}</p>
          {attemptWarning !== null && (
            <p className="mt-3 rounded-2xl bg-sun-soft px-4 py-2 text-xs leading-relaxed text-ink" role="status">
              {attemptWarning === 1
                ? 'A lição ficou guardada, mas 1 resposta não pôde ser registada neste dispositivo.'
                : `A lição ficou guardada, mas ${attemptWarning} respostas não puderam ser registadas neste dispositivo.`}
            </p>
          )}
          {(() => {
            const summaryStars = starsFor(summary.correct, summary.total);
            return (
              <div className="mt-5 flex items-center justify-center gap-2" role="img" aria-label={`${summaryStars} de 3 estrelas`}>
                {[0, 1, 2].map((index) => (
                  <motion.span key={index} {...(reduceMotion ? {} : popIn(0.2 + index * 0.18))}>
                    <Star size={42} aria-hidden strokeWidth={1.5} className={index < summaryStars ? 'fill-sun-ink text-sun-ink' : 'text-line'} />
                  </motion.span>
                ))}
              </div>
            );
          })()}
          {streakDays > 0 && (
            <p className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-4 py-1.5 text-xs font-extrabold text-danger" role="status">
              <Flame size={14} aria-hidden /> Sequência de {streakDays} {streakDays === 1 ? 'dia' : 'dias'} consecutivos
            </p>
          )}
          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-sun-soft p-4"><p className="text-2xl font-black"><CountUp value={summary.xp} /></p><p className="text-xs font-bold text-muted">XP recebido</p></div>
            <div className="rounded-2xl bg-success-soft p-4"><p className="text-2xl font-black"><CountUp value={accuracyPercent(summary.correct, summary.total)} />%</p><p className="text-xs font-bold text-muted">acerto</p></div>
            <div className="rounded-2xl bg-cream p-4"><p className="text-2xl font-black"><CountUp value={Math.max(1, Math.round(summary.durationMs / 60_000))} /></p><p className="text-xs font-bold text-muted">minutos</p></div>
          </div>
          {unitMilestone && (
            <div className="mt-4 flex flex-col items-center gap-1 rounded-3xl border border-success/40 bg-success-soft px-4 py-3" role="status">
              <p className="flex items-center gap-2 text-sm font-extrabold text-success"><Trophy size={16} aria-hidden /> Unidade concluída: {unitMilestone}</p>
              <p className="text-[11px] font-bold text-muted">A caixa da unidade abriu-se no percurso. Boa!</p>
            </div>
          )}
          {summary.xp === 0 && <p className="mt-4 rounded-2xl bg-cream p-3 text-xs text-muted">Esta lição já tinha sido concluída, por isso não atribui XP duplicado.</p>}
          <p className="mx-auto mt-5 max-w-xs text-[11px] leading-snug text-muted">
            O vocabulário desta lição foi guardado no teu caderno — volta na revisão no momento certo.
          </p>
          {nextLesson && (
            <Link href={`/lesson/${nextLesson.id}`} className="btn-primary mt-3 w-full">
              Continuar: {nextLesson.title} <ArrowRight size={16} />
            </Link>
          )}
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Link href="/learn" className="btn-ghost flex-1">Voltar ao percurso</Link>
            <Link href="/review" className="btn-ghost flex-1">Rever vocabulário</Link>
          </div>
          <Link href="/" className="mt-4 inline-flex min-h-[32px] items-center text-xs font-extrabold text-brand-ink hover:underline">
            Ver o progresso das missões de hoje
          </Link>
        </div>

        <section className="card mt-5 text-left">
          <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Revisão da sessão</p>
          <h2 className="mt-1 text-lg font-black">O que aconteceu aqui</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {summary.skills.map((skill, index) => {
              const percent = skill.total > 0 ? Math.round((skill.correct / skill.total) * 100) : 0;
              return (
                <div key={skill.label} className="rounded-2xl bg-cream p-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{skill.label}</span>
                    <span className="text-muted">{skill.correct}/{skill.total} · {percent}%</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={skill.correct} aria-valuemin={0} aria-valuemax={skill.total} aria-label={`Precisão em ${skill.label}`}>
                    <motion.div
                      className={`h-full rounded-full ${skill.correct === skill.total ? 'bg-success' : 'bg-brand'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${percent}%` }}
                      transition={reduceMotion ? { duration: 0 } : { duration: 0.7, delay: 0.3 + index * 0.09, ease: 'easeOut' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-xs text-muted">{summary.mistakes.length} {summary.mistakes.length === 1 ? 'ponto guardado' : 'pontos guardados'} para revisar mais tarde.</p>
            <span className="flex flex-wrap items-center gap-2">
              {summary.mistakes.length > 0 && (
                <Link href="/mistakes" className="btn-ghost !py-2 text-xs">Praticar os erros <ArrowRight size={14} /></Link>
              )}
              <Link href="/review" className="btn-ghost !py-2 text-xs">Ir para revisão <ArrowRight size={14} /></Link>
            </span>
          </div>
        </section>

        {summary.mistakes.length > 0 && (
          <section className="card mt-5">
            <h2 className="text-lg font-black">Revisão dos erros</h2>
            <p className="mt-1 text-xs text-muted">Guardámos as respostas corretas para as poderes rever com calma.</p>
            <div className="mt-4 space-y-3">
              {summary.mistakes.map((mistake) => (
                <div key={mistake.exerciseId} className="rounded-2xl bg-cream p-4">
                  <p className="text-xs text-muted">{mistake.prompt}</p>
                  {mistake.userAnswer && <p className="mt-1 text-xs text-danger">A tua resposta: {mistake.userAnswer}</p>}
                  <p className="mt-1 font-extrabold text-success">{mistake.correctAnswer}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{mistake.explanation}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  if (!exercise) return null;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex items-center gap-4">
        <Link href="/learn" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface hover:bg-cream" aria-label="Sair da lição"><X size={17} /></Link>
        <div className="flex-1"><ProgressBar value={index} max={lesson.exercises.length} label="Progresso da lição" /></div>
        <motion.div key={hearts} className="flex items-center gap-1 text-sm font-extrabold" aria-label={`${hearts} corações restantes`} initial={reduceMotion ? false : { scale: 1.45 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 15 }}>
          {[0, 1, 2].map((value) => <Heart key={value} size={18} className={value < hearts ? 'fill-danger text-danger' : 'text-line'} />)}
        </motion.div>
      </div>
      <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-muted" aria-live="polite">Exercício {index + 1} de {lesson.exercises.length}</p>

      <motion.div animate={cardControls}>
      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={exercise.id}
        initial={reduceMotion ? false : { opacity: 0, x: 28 }}
        animate={{ opacity: 1, x: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, x: -26, transition: { duration: 0.18 } }}
        transition={{ duration: 0.26, ease: 'easeOut' }}
        className="card relative"
      >
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-black leading-snug outline-none">{exercise.prompt}</h1>

        {exercise.type === 'listening' && (language.speech && speechSynthesisSupported() ? (
          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-cream p-4">
            <SpeakControl text={exercise.audioText} />
            <span className="text-xs text-muted">Ouve quantas vezes quiseres. A velocidade lenta está disponível.</span>
          </div>
        ) : (
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-sun bg-sun-soft p-4" role="status">
            <VolumeX size={17} className="mt-0.5 shrink-0 text-sun-ink" aria-hidden />
            <p className="text-xs leading-relaxed text-ink">Este browser não consegue reproduzir áudio. Responde pelo contexto — a transcrição aparece depois de responderes.</p>
          </div>
        ))}

        {exercise.type === 'reading' && (
          <p className="mt-5 whitespace-pre-line rounded-2xl bg-cream p-4 text-sm leading-relaxed">{exercise.passage}</p>
        )}

        {exercise.type === 'dialogue' && (
          <div className="mt-5 space-y-2 rounded-2xl bg-cream p-4">
            {exercise.lines.map((line, lineIndex) => (
              <p key={lineIndex} className={`text-sm ${lineIndex === exercise.blankIndex && !feedback ? 'font-black text-sun-ink' : ''}`}>
                {lineIndex === exercise.blankIndex ? (feedback ? feedback.answer : '____') : line}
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
                <button key={wordIndex} type="button" disabled={!!feedback} onClick={() => setOrder((previous) => previous.filter((value) => value !== wordIndex))} className="rounded-xl border border-line bg-surface px-3 py-3 text-sm font-bold">
                  {exercise.words[wordIndex]}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {shuffledWords.map(({ word, i }) => (
                <button key={i} type="button" disabled={!!feedback || order.includes(i)} onClick={() => setOrder((previous) => [...previous, i])} className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-bold transition hover:border-ink/40 disabled:opacity-40">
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
                  <button key={pair.term} type="button" disabled={!!feedback || !!matched} onClick={() => setSelectedEnglish(pair.term)} className={`mb-2 w-full rounded-2xl border px-4 py-3 text-left text-sm font-bold transition ${selectedEnglish === pair.term ? 'border-brand/50 bg-brand-soft' : matched ? 'border-success bg-success-soft' : 'border-line bg-surface hover:border-ink/30'}`}>
                    {pair.term}
                  </button>
                );
              })}
            </div>
            <div>
              <p className="label">{language.translationLabel}</p>
              {shuffledTranslations.map((pair) => (
                <button key={pair.term} type="button" disabled={!!feedback} onClick={() => {
                  if (!selectedEnglish) return;
                  setMatches((previous) => ({ ...previous, [selectedEnglish]: pair.translation }));
                  setSelectedEnglish(null);
                }} className="mb-2 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-left text-sm font-bold transition hover:border-ink/30">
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
          <MultipleChoiceOptions
            options={exercise.options}
            chosen={feedback?.answer ?? null}
            correctAnswer={feedback?.correctAnswer ?? ''}
            onSubmit={(option) => submit(option)}
          />
        )}

        {(exercise.type === 'translation' || exercise.type === 'sentence' || exercise.type === 'fill-blank') && (
          <form className="mt-5" onSubmit={(event) => { event.preventDefault(); if (text.trim()) submit(text.trim()); }}>
            <label className="label" htmlFor="answer">A tua resposta</label>
            <input id="answer" ref={inputRef} aria-label="Resposta" value={text} onChange={(event) => setText(event.target.value)} disabled={!!feedback} className="input" placeholder={language.kind === 'programming' ? 'Escreve o código…' : `Escreve em ${language.label.toLowerCase()}…`} autoComplete="off" />
            {!feedback && <button type="submit" className="btn-primary mt-4 w-full" disabled={!text.trim()}>Verificar resposta</button>}
          </form>
        )}

        {exercise.type === 'word-order' && !feedback && (
          <button type="button" className="btn-primary mt-5 w-full" disabled={order.length !== exercise.words.length} onClick={() => submit(order.map((wordIndex) => exercise.words[wordIndex]).join(' '))}>
            Verificar frase
          </button>
        )}

        {exercise.type === 'matching' && !feedback && (
          <button type="button" className="btn-primary mt-5 w-full" disabled={Object.keys(matches).length !== exercise.pairs.length} onClick={() => submit(Object.entries(matches) as Array<[string, string]>) }>
            Verificar associações
          </button>
        )}

        {feedback && (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 6, scale: feedback.correct ? 0.92 : 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            className={`relative mt-5 overflow-hidden rounded-2xl border p-4 ${feedback.correct ? 'border-success/30 bg-success-soft' : 'border-danger/30 bg-danger-soft'}`}
            role="status"
            aria-live="polite"
          >
            {feedback.correct && <Confetti mode="burst" />}
            <p className="flex items-center gap-2 font-black">{feedback.correct ? <><CheckCircle2 size={18} className="text-success" /> {feedback.praise}</> : <><X size={18} className="text-danger" /> Ainda não é desta</>}</p>
            {!feedback.correct && <p className="mt-2 text-sm">Resposta correta: <strong>{feedback.correctAnswer}</strong></p>}
            <p className="mt-2 text-sm leading-relaxed text-muted">{feedback.explanation}</p>
            {additionalExample(lesson, exercise) && (
              <p className="mt-2 text-sm">
                <span className="font-bold">Exemplo da lição:</span>{' '}
                <span className="text-muted">“{additionalExample(lesson, exercise)}”</span>
              </p>
            )}
            {exercise.type === 'listening' && (
              <p className="mt-2 text-xs text-muted"><span className="font-bold">Transcrição:</span> {exercise.audioText}</p>
            )}
            {!feedback.correct && (
              <p className="mt-2 text-xs">
                <Link href="/review" className="font-bold text-brand-ink hover:underline">
                  Reforçar esta estrutura no caderno de revisão →
                </Link>
              </p>
            )}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              {!feedback.correct && (
                <button type="button" className="btn-ghost flex-1" onClick={retry}>
                  <RotateCcw size={15} /> Tentar novamente
                </button>
              )}
              <button type="button" className="btn-primary flex-1" onClick={next} disabled={isFinishing} aria-busy={isFinishing}>
                {isFinishing ? 'A guardar…' : index + 1 === lesson.exercises.length ? 'Ver resultado' : 'Próximo exercício'} <ArrowRight size={16} />
              </button>
            </div>
          </motion.div>
        )}

        {hearts === 0 && !feedback && (
          <p className="mt-4 rounded-2xl bg-cream p-3 text-xs text-muted">
            Já usaste os três corações desta lição. Podes continuar à mesma — os erros só reduzem o bónus de precisão, não bloqueiam a lição.
          </p>
        )}
      </motion.div>
      </AnimatePresence>
      </motion.div>

      <div className="mt-4 flex items-center justify-between text-xs text-muted">
        <span>{lesson.title}</span>
        <span className="flex items-center gap-1"><Trophy size={13} /> {maxLessonXp()} XP possíveis</span>
      </div>
      {!feedback && <p className="mt-2 text-right"><button type="button" className="inline-flex items-center gap-1 text-xs font-bold text-muted hover:text-ink" onClick={resetExerciseState}><RotateCcw size={13} /> Limpar resposta</button></p>}
    </div>
  );
}
