'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  GraduationCap,
  RotateCcw,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { Confetti, CountUp } from '@/components/effects';
import { EmptyState, PageHeader, ProgressBar, Tag } from '@/components/ui';
import { buildExamAttempts, examsFor, parseExamScore, scoreExam, type ExamScore, type ExamSection, type SampleExam } from '@/lib/exams';
import { cancelSpeech } from '@/lib/speech';
import { SpeakControl } from '@/components/Speech';
import { useLocalVoice } from '@/components/useLocalVoice';
import { seededShuffle } from '@/lib/shuffle';
import { getLanguage } from '@/lib/languages';

const SECTION_LABELS: Record<ExamSection, string> = {
  reading: 'A · Leitura',
  listening: 'B · Audição',
  vocabulary: 'C · Vocabulário',
};

const SECTION_ORDER: ExamSection[] = ['reading', 'listening', 'vocabulary'];

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function ExamesPage() {
  // Ao sair: pára qualquer fala em curso.
  useEffect(() => () => cancelSpeech(), []);
  const { profile, language, attempts, recordAttempt } = useApp();
  const exams = useMemo(() => examsFor(profile.targetLanguage), [profile.targetLanguage]);
  const [selectedLevel, setSelectedLevel] = useState<'A1' | 'A2'>('A1');
  const [phase, setPhase] = useState<'intro' | 'running' | 'done'>('intro');
  const [activeExam, setActiveExam] = useState<SampleExam | null>(null);
  const exam = phase === 'intro' ? (exams.find((item) => item.level === selectedLevel) ?? exams[0]) : activeExam;
  const examLanguage = getLanguage(exam?.languageId ?? profile.targetLanguage);
  const localVoice = useLocalVoice(examLanguage.locale, examLanguage.speech);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [confirmation, setConfirmation] = useState<'submit' | 'abandon' | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [remaining, setRemaining] = useState(0);
  const [score, setScore] = useState<ExamScore | null>(null);
  const startedAt = useRef(Date.now());
  const submittedRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const confirmationRef = useRef<HTMLDivElement>(null);


  const best = useMemo(() => {
    if (!exam) return null;
    let bestScore: { correct: number; total: number } | null = null;
    for (const attempt of attempts) {
      if (attempt.exerciseId !== `${exam.id}-complete`) continue;
      const parsed = parseExamScore(attempt.userAnswer);
      if (parsed && (!bestScore || parsed.correct > bestScore.correct)) bestScore = parsed;
    }
    return bestScore;
  }, [attempts, exam]);

  const submit = useCallback(async () => {
    if (!exam || submittedRef.current) return;
    submittedRef.current = true;
    cancelSpeech();
    const result = scoreExam(exam, answers);
    setScore(result);
    setPhase('done');
    const durationMs = Date.now() - startedAt.current;
    try {
      // Minutos contam UMA vez (tentativa -complete) e o XP vive apenas nela.
      await Promise.all(buildExamAttempts(exam, answers, result, durationMs).map((attempt) => recordAttempt({ ...attempt, languageId: exam.languageId })));
    } catch {
      // O aviso global de persistência já informa o utilizador; os resultados ficam apenas em memória.
    }
  }, [answers, exam, recordAttempt]);

  useEffect(() => {
    if (phase !== 'running') return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === 'running' && remaining === 0) void submit();
  }, [phase, remaining, submit]);

  useEffect(() => {
    if (phase === 'running') headingRef.current?.focus();
  }, [phase, questionIndex]);

  useEffect(() => {
    if (confirmation) confirmationRef.current?.focus();
  }, [confirmation]);

  const start = () => {
    if (!exam) return;
    setActiveExam(exam);
    setQuestionIndex(0);
    setConfirmation(null);
    setAnswers({});
    setScore(null);
    submittedRef.current = false;
    setRemaining(exam.durationMinutes * 60);
    startedAt.current = Date.now();
    setPhase('running');
  };

  /* --------------------- Pacotes sem simulado (código) -------------------- */
  if (!exam) {
    return (
      <div>
        <PageHeader
          eyebrow="Avaliação"
          title="Simulados"
          description="Simulados de proficiência com o formato de leitura, audição e vocabulário — apenas para línguas naturais."
        />
        <EmptyState
          title="Ainda sem simulado para programação"
          description="Os pacotes de JavaScript e Python praticam com exercícios e projetos guiados — não com exame de proficiência. Os simulados existem para inglês, espanhol (A1 e A2) e para neerlandês, francês, alemão e italiano (A1)."
          href="/learn"
          linkLabel="Ir para as lições"
        />
      </div>
    );
  }

  const answeredCount = exam.questions.filter((question) => answers[question.id] !== undefined).length;

  /* ------------------------------ Intro ------------------------------ */
  if (phase === 'intro') {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader
          eyebrow="Avaliação"
          title="Simulados"
          description="Um simulado completo no formato dos exames de proficiência — com tempo, nota por secção e resultado imediato."
        />
        {exams.length > 1 && (
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Nível do simulado">
            {exams.map((item) => {
              const active = exam?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedLevel(item.level)}
                  className={`rounded-2xl border px-4 py-2 text-xs font-extrabold transition ${active ? 'border-brand/50 bg-brand-soft text-brand-ink' : 'border-line bg-surface text-muted hover:text-ink'}`}
                >
                  {language.levels[item.level] ?? item.level}
                </button>
              );
            })}
          </div>
        )}
        <div className="card">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Tag tone="sun"><GraduationCap size={12} /> {exam.level}</Tag>
              <h1 className="mt-2 text-2xl font-black">{exam.title}</h1>
              <p className="mt-1 text-sm text-muted">{exam.description}</p>
            </div>
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-sun-soft text-sun-ink"><GraduationCap size={30} /></span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 text-center text-xs sm:grid-cols-4">
            <div className="rounded-2xl border border-line p-3"><p className="text-base font-black">{exam.questions.length}</p><p className="text-muted">questões</p></div>
            <div className="rounded-2xl border border-line p-3"><p className="text-base font-black">3</p><p className="text-muted">secções</p></div>
            <div className="rounded-2xl border border-line p-3"><p className="text-base font-black">{exam.durationMinutes} min</p><p className="text-muted">tempo limite</p></div>
            <div className="rounded-2xl border border-line p-3"><p className="text-base font-black">≥ {exam.passPercent}%</p><p className="text-muted">para aprovação</p></div>
          </div>

          <ul className="mt-6 space-y-2 rounded-2xl bg-cream p-4 text-xs leading-relaxed text-muted">
            <li className="flex gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-success" /> Perguntas originais, retiradas do conteúdo do teu percurso — não são perguntas de exames reais.</li>
            <li className="flex gap-2"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-success" /> Resultado indicativo: não é um exame oficial, não emite certificado e não substitui uma avaliação certificada.</li>
            <li className="flex gap-2"><Volume2 size={15} className="mt-0.5 shrink-0 text-success" /> A secção de audição usa a voz do sistema — podes repetir o áudio as vezes que quiseres.</li>
          </ul>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-xs text-muted">
              {best ? <>Melhor resultado neste browser: <strong className="text-ink">{best.correct}/{best.total}</strong></> : 'Ainda sem tentativas registadas.'}
            </p>
            <button type="button" onClick={start} className="btn-primary">Começar simulado <ArrowRight size={16} /></button>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------ Resultado ------------------------------ */
  if (phase === 'done' && score) {
    const weakest = SECTION_ORDER.reduce((min, key) => (score.perSection[key].percent < score.perSection[min].percent ? key : min), 'reading' as ExamSection);
    return (
      <div className="mx-auto max-w-2xl">
        <div className="card relative overflow-hidden text-center">
          {score.passed && <Confetti mode="rain" count={44} />}
          <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${score.passed ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'}`} aria-hidden>
            <GraduationCap size={30} />
          </span>
          <h1 className="mt-4 text-2xl font-black">{score.passed ? 'Aprovado — bom trabalho!' : 'Ainda não desta vez'}</h1>
          <p className="mt-1 text-sm text-muted">Resultado indicativo do simulado {exam.level}. Não é um certificado nem substitui um exame oficial.</p>
          <p className="mt-6 text-6xl font-black"><CountUp value={score.percent} /><span className="text-2xl text-muted">%</span></p>
          <p className="mt-1 text-sm font-bold text-muted">{score.correct} de {score.total} corretas · {score.xp} XP ganhos ({score.correct} acertos{score.passed ? ' + 10 bónus de aprovação' : ''})</p>

          <div className="mt-6 grid gap-3 text-left">
            {SECTION_ORDER.map((key) => (
              <div key={key}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-bold">{SECTION_LABELS[key]}</span>
                  <span className="text-xs text-muted">{score.perSection[key].correct}/{score.perSection[key].total} · {score.perSection[key].percent}%</span>
                </div>
                <ProgressBar value={score.perSection[key].correct} max={score.perSection[key].total} color={score.perSection[key].percent >= 80 ? 'bg-success' : score.perSection[key].percent >= 50 ? 'bg-sun' : 'bg-danger'} label={`Secção ${SECTION_LABELS[key]}`} />
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl bg-cream p-4 text-left text-xs leading-relaxed text-muted">
            <p className="flex items-center gap-2 font-extrabold text-ink"><AlertCircle size={14} /> Onde focar</p>
            <p className="mt-1">A secção mais fraca foi <strong>{SECTION_LABELS[weakest]}</strong>. Revê o percurso e repete o simulado — as respostas e explicações de cada tentativa ficam guardadas no teu progresso.</p>
          </div>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <button type="button" onClick={start} className="btn-primary flex-1"><RotateCcw size={15} /> Tentar novamente</button>
            <Link href="/learn" className="btn-ghost flex-1">Revê as lições <ArrowRight size={15} /></Link>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------ Em curso ------------------------------ */
  // Mantém a ordem por secção do simulado original. A passagem é repetida em
  // cada pergunta que a usa, para continuar disponível ao navegar para trás.
  const orderedQuestions = SECTION_ORDER.flatMap((section) => exam.questions.filter((item) => item.section === section));
  const question = orderedQuestions[questionIndex];
  if (!question) return null;
  const unanswered = exam.questions.length - answeredCount;
  const move = (next: number) => {
    cancelSpeech();
    setConfirmation(null);
    setQuestionIndex(Math.max(0, Math.min(orderedQuestions.length - 1, next)));
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-7 rounded-3xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setConfirmation('abandon')} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-bold text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"><ArrowLeft size={16} /> Abandonar</button>
          <p className="flex items-center gap-2 text-sm font-extrabold text-muted"><Clock3 size={16} aria-hidden /> <span role="timer" aria-label="Tempo restante" className={remaining <= 60 ? 'text-danger' : 'text-ink'}>{formatClock(remaining)}</span></p>
          <button type="button" onClick={() => setConfirmation('submit')} className="btn-ghost !px-4 !py-2 text-xs">Entregar</button>
        </div>
        <div className="mt-3"><ProgressBar value={answeredCount} max={exam.questions.length} label="Questões respondidas" /></div>
        <p className="mt-2 text-xs font-bold text-muted" aria-live="polite">{answeredCount} de {exam.questions.length} respondidas</p>
      </div>

      {confirmation && (
        <div ref={confirmationRef} tabIndex={-1} className="mb-5 rounded-2xl border border-sun bg-sun-soft p-4 text-sm outline-none" role="alert">
          <p className="font-black">{confirmation === 'abandon' ? 'Abandonar o simulado?' : 'Entregar o simulado?'}</p>
          <p className="mt-1 leading-relaxed">{confirmation === 'abandon' ? 'As respostas desta tentativa serão perdidas. O tempo continua a contar enquanto decides.' : unanswered > 0 ? `Ainda tens ${unanswered} ${unanswered === 1 ? 'questão sem resposta' : 'questões sem resposta'}. Podes voltar atrás ou entregar assim.` : 'Respondeste a todas as questões. Confirma para ver o resultado.'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost !py-2" onClick={() => setConfirmation(null)}>Continuar simulado</button>
            {confirmation === 'abandon' ? <button type="button" className="btn-primary !py-2" onClick={() => { cancelSpeech(); setConfirmation(null); setPhase('intro'); }}>Confirmar abandono</button> : <button type="button" className="btn-primary !py-2" onClick={() => void submit()}>Confirmar entrega</button>}
          </div>
        </div>
      )}

      <div className="rounded-3xl border border-line bg-surface px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-brand-ink">{SECTION_LABELS[question.section]} · Questão {questionIndex + 1} de {orderedQuestions.length}</p>
        <h1 ref={headingRef} tabIndex={-1} className="mt-4 text-2xl font-black leading-tight tracking-tight outline-none sm:text-3xl">{question.question}</h1>
        {question.passage && <blockquote className="mt-5 whitespace-pre-line rounded-2xl bg-cream p-4 text-sm leading-relaxed text-ink">{question.passage}</blockquote>}
        {question.audioText && (
          <div className="mt-5">
            {localVoice === null ? <p role="status" className="text-xs text-muted">A verificar as vozes locais…</p> : localVoice ? <SpeakControl text={question.audioText} label="Ouvir o áudio da questão" /> : <p className="text-xs leading-relaxed text-muted">Não há voz local disponível para esta língua — esta questão só pode ser adivinhada ou deixada em branco.</p>}
          </div>
        )}
        <fieldset className="mt-6">
          <legend className="mb-3 text-xs font-extrabold uppercase tracking-wide text-muted">Escolhe uma resposta</legend>
          <div className="space-y-3">
            {seededShuffle(question.options.map((_, index) => index), question.id).map((originalIndex) => (
              <label key={originalIndex} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-b-4 px-4 py-3 text-base font-bold transition focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${answers[question.id] === originalIndex ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line bg-surface hover:border-brand/40'}`}>
                <input type="radio" name={question.id} value={originalIndex} checked={answers[question.id] === originalIndex} onChange={() => setAnswers((previous) => ({ ...previous, [question.id]: originalIndex }))} className="h-5 w-5 shrink-0 accent-brand" />
                {question.options[originalIndex]}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="mt-5 flex gap-3">
        <button type="button" onClick={() => move(questionIndex - 1)} disabled={questionIndex === 0} className="btn-ghost min-h-12 flex-1">Anterior</button>
        {questionIndex < orderedQuestions.length - 1 ? <button type="button" onClick={() => move(questionIndex + 1)} className="btn-primary min-h-12 flex-1">Seguinte <ArrowRight size={16} aria-hidden /></button> : <button type="button" onClick={() => setConfirmation('submit')} className="btn-primary min-h-12 flex-1">Entregar <CheckCircle2 size={16} aria-hidden /></button>}
      </div>
      <p className="mt-3 text-center text-xs leading-relaxed text-muted">Podes deixar questões em branco e voltar atrás antes de entregar. O tempo continua a contar.</p>
    </div>
  );
}
