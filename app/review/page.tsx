'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, GraduationCap, ListRestart, Play, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '@/components/AppContext';
import { PracticeNavigation } from '@/components/PracticeNavigation';
import { Mascot } from '@/components/Mascot';
import { SpeakControl } from '@/components/Speech';
import { Confetti, popIn } from '@/components/effects';
import { EmptyState, PageHeader, ProgressBar, Tag } from '@/components/ui';
import {
  buildReviewSession,
  eligibleReviewCount,
  isOverdue,
  reviewPriority,
  reviewVocabulary,
  wordStatus,
  wordStatusLabels,
  wordStatusTones,
} from '@/lib/srs';
import { pendingMistakeCount } from '@/lib/mistakes';
import {
  answersMatch,
  buildReviewCards,
  exerciseTypeFor,
  explanationFor,
  primaryTranslation,
  qualityForFirstTry,
  type ReviewCard,
} from '@/lib/review-game';
import { cancelSpeech } from '@/lib/speech';
import { useLocalVoice } from '@/components/useLocalVoice';
import { examsFor, examAttemptStats } from '@/lib/exams';
import type { VocabularyItem } from '@/lib/types';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

type Phase = 'setup' | 'session' | 'summary';
type Focus = 'priority' | 'due' | 'new';

const SESSION_SIZES = [5, 10, 15] as const;
const focusLabels: Record<Focus, string> = { priority: 'Prioritárias', due: 'Atrasadas', new: 'Novas' };
const gameTypeLabels: Record<ReviewCard['type'], string> = {
  recognition: 'Reconhecimento',
  recall: 'Escrita',
  translation: 'Tradução',
  listening: 'Audição',
};

interface ResultEntry {
  item: VocabularyItem;
  correct: boolean;
}

export default function ReviewPage() {
  // Ao sair: pára qualquer fala em curso.
  useEffect(() => () => cancelSpeech(), []);
  const { language, vocabulary, attempts, updateVocabulary, recordAttempt } = useApp();
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('setup');
  const [focus, setFocus] = useState<Focus>('priority');
  const [sessionSize, setSessionSize] = useState<number>(10);
  const [queue, setQueue] = useState<ReviewCard[]>([]);
  const [index, setIndex] = useState(0);
  const [retryRound, setRetryRound] = useState(false);
  const [pendingRetry, setPendingRetry] = useState<ReviewCard[]>([]);
  const [retryTotal, setRetryTotal] = useState(0);
  const [itemsById, setItemsById] = useState<Record<string, VocabularyItem>>({});
  const [answered, setAnswered] = useState<null | { correct: boolean; userAnswer: string }>(null);
  // Seleção de opção alterável até à confirmação (nunca submete ao tocar).
  const [selected, setSelected] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [results, setResults] = useState<ResultEntry[]>([]);
  const [xpEarned, setXpEarned] = useState(0);
  const [done, setDone] = useState(0);
  const [mainCount, setMainCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [attemptWarning, setAttemptWarning] = useState<string | null>(null);
  const shownAt = useRef(Date.now());

  const now = new Date();
  const counts = useMemo(() => ({
    eligible: eligibleReviewCount(vocabulary, now),
    due: vocabulary.filter((item) => isOverdue(item, now)).length,
    fresh: vocabulary.filter((item) => item.correctCount === 0 && item.incorrectCount === 0).length,
    consolidating: vocabulary.filter((item) => wordStatus(item, now) === 'consolidating' || wordStatus(item, now) === 'review').length,
    mastered: vocabulary.filter((item) => wordStatus(item, now) === 'mastered').length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [vocabulary]);

  // Pré-visualização da fila real da próxima sessão — a mesma ordenação
  // determinística de buildReviewSession, nunca uma lista paralela.
  const pendingPreview = useMemo(
    () => buildReviewSession(vocabulary, { limit: 6, now }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vocabulary],
  );

  const examStats = useMemo(
    () => examsFor(language.id).map((exam) => examAttemptStats(exam, attempts)),
    [language.id, attempts],
  );
  const bestExam = useMemo(
    () => examStats.filter((stats) => stats.attempts > 0).sort((a, b) => b.bestPercent - a.bestPercent)[0],
    [examStats],
  );

  const mistakesPending = useMemo(() => pendingMistakeCount(attempts, language.id), [attempts, language.id]);

  const current = queue[index];
  const currentItem = current ? itemsById[current.itemId] : undefined;
  const totalInRound = queue.length;
  const totalSession = mainCount + retryTotal;
  // Sem síntese de fala no browser, a audição não é possível: a carta cai para
  // leitura (com aviso honesto) em vez de um botão que não faz nada.
  const speechOk = useLocalVoice(language.locale, language.speech);
  const listeningUnavailable = current?.type === 'listening' && speechOk === false;

  const start = (selectedFocus: Focus = focus) => {
    const reference = new Date();
    let source = vocabulary;
    if (selectedFocus === 'due') source = vocabulary.filter((item) => isOverdue(item, reference));
    else if (selectedFocus === 'new') source = vocabulary.filter((item) => item.correctCount === 0 && item.incorrectCount === 0);
    const session = buildReviewSession(source, { limit: sessionSize, now: reference });
    if (session.length === 0) return;
    const cards = buildReviewCards(session, vocabulary, { speech: Boolean(language.speech) });
    setItemsById(Object.fromEntries(session.map((item) => [item.id, item])));
    setMainCount(cards.length);
    setRetryTotal(0);
    setQueue(cards);
    setIndex(0);
    setRetryRound(false);
    setPendingRetry([]);
    setResults([]);
    setXpEarned(0);
    setDone(0);
    setAnswered(null);
    setSelected(null);
    setTyped('');
    setSaveError(null);
    setAttemptWarning(null);
    shownAt.current = Date.now();
    setPhase('session');
  };

  const persistAnswer = async (correct: boolean, userAnswer: string): Promise<boolean> => {
    if (!current || !currentItem) return false;
    const firstContact = !retryRound;
    const quality = qualityForFirstTry(correct);
    const durationMs = Math.min(300_000, Date.now() - shownAt.current);
    const xp = correct && firstContact ? 1 : 0;

    if (firstContact) {
      const updated = reviewVocabulary(currentItem, quality);
      // Repagar primeiro o estado pedagógico da palavra: se falhar, nada é
      // registado e a carta fica por responder — nunca fica a meio caminho.
      try {
        await updateVocabulary(updated);
        setItemsById((previous) => ({ ...previous, [updated.id]: updated }));
      } catch (error) {
        setSaveError(error instanceof Error
          ? `Não foi possível guardar a revisão: ${error.message}`
          : 'Não foi possível guardar a revisão. Nada foi perdido — tenta novamente.');
        return false;
      }
      setResults((previous) => [...previous, { item: updated, correct }]);
      if (correct) setXpEarned((value) => value + 1);
    }
    // Na ronda de erros não se chama reviewVocabulary — o estado pedagógico
    // da palavra só muda no primeiro contacto da sessão.
    try {
      await recordAttempt({
        lessonId: currentItem.lessonId ?? 'manual',
        exerciseId: `review-${currentItem.id}`,
        exerciseType: exerciseTypeFor(current.type),
        category: currentItem.context || 'Vocabulário',
        correct,
        userAnswer,
        correctAnswer: current.type === 'translation' ? currentItem.term : primaryTranslation(currentItem.translation),
        durationMs,
        xpAwarded: xp,
        source: 'review',
      });
      setAttemptWarning(null);
    } catch {
      setAttemptWarning('A revisão ficou guardada, mas o registo da tentativa falhou neste dispositivo.');
    }
    return true;
  };

  const confirmChoice = () => {
    if (!current || answered || busy || !selected) return;
    const correct = current.correctOption !== null && selected === current.correctOption;
    void submitAnswer(correct, selected);
  };

  const submitTyped = () => {
    if (!current || answered || busy) return;
    const value = typed.trim();
    if (!value) return;
    const target = current.type === 'translation' ? currentItem?.term ?? '' : currentItem?.translation ?? '';
    void submitAnswer(answersMatch(value, target), value);
  };

  const submitAnswer = async (correct: boolean, userAnswer: string) => {
    if (!current || !currentItem) return;
    setBusy(true);
    setSaveError(null);
    const ok = await persistAnswer(correct, userAnswer);
    if (!ok) {
      setBusy(false);
      return;
    }
    if (!correct && !retryRound) {
      // Ronda de consolidação no fim da sessão — sem nova classificação SRS.
      setPendingRetry((previous) => [
        ...previous,
        { key: `${current.key}-retry`, itemId: current.itemId, type: 'recognition', options: [], correctOption: null },
      ]);
      setRetryTotal((value) => value + 1);
    }
    setAnswered({ correct, userAnswer });
    setDone((value) => value + 1);
    setBusy(false);
  };

  const continueSession = () => {
    setAnswered(null);
    setSelected(null);
    setTyped('');
    setSaveError(null);
    setAttemptWarning(null);
    if (index + 1 < totalInRound) {
      setIndex(index + 1);
      shownAt.current = Date.now();
      return;
    }
    if (!retryRound && pendingRetry.length > 0) {
      const itemLookup = itemsById;
      const retryCards = buildReviewCards(
        pendingRetry.map((card) => itemLookup[card.itemId]).filter(Boolean),
        vocabulary,
        { speech: Boolean(language.speech), rng: () => 0.42 }, // ordem estável dentro da ronda
      ).map((card, position) => ({ ...card, key: `${card.key}-retry-${position}` }));
      setQueue(retryCards);
      setRetryRound(true);
      setPendingRetry([]);
      setIndex(0);
      shownAt.current = Date.now();
      return;
    }
    setPhase('summary');
  };

  const endSessionEarly = () => {
    setPhase('summary');
  };

  const accuracy = results.length > 0 ? Math.round((results.filter((entry) => entry.correct).length / results.length) * 100) : 0;
  const consolidated = results.filter((entry) => !entry.correct);

  return (
    <div>
      {phase === 'setup' && (
        <PageHeader
          eyebrow="Smart Learning"
          title="Revisão inteligente"
          description="Um algoritmo local decide — a partir do teu histórico real — que palavras precisam de ti hoje. Sem conteúdo inventado, sem truques."
          action={<Link href="/vocabulary" className="btn-ghost">Ver caderno</Link>}
        />
      )}

      {phase === 'setup' && <PracticeNavigation current="/review" />}

      {vocabulary.length === 0 ? (
        <EmptyState
          title="Ainda não há palavras para rever"
          description="Conclui a primeira lição ou adiciona palavras manualmente. Elas entram na revisão no próprio dia."
          href="/learn"
          linkLabel="Ir para as lições"
          illustration={{ src: '/images/nori-review.jpg', alt: 'Nori num canto de leitura, a segurar cartões de vocabulário no ar' }}
        />
      ) : phase === 'setup' ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section className="card flex flex-col justify-between gap-6 overflow-hidden" aria-labelledby="review-hero-title">
            <div>
              <p className="eyebrow">Hoje no teu caderno</p>
              <p className="mt-2 text-6xl font-black tracking-tight text-ink sm:text-7xl">{counts.eligible}</p>
              <h1 id="review-hero-title" className="mt-2 text-xl font-black">
                {counts.eligible === 1 ? 'palavra pede a tua atenção' : 'palavras pedem a tua atenção'}
              </h1>
              <p className="mt-2 max-w-md text-sm text-muted">
                Novas, atrasadas ou com erros recentes entram primeiro. Dominadas há tempo ficam de fora enquanto houver elegíveis.
              </p>
              <dl className="mt-5 flex flex-wrap gap-3 text-xs">
                <div className="rounded-2xl border border-line bg-cream px-4 py-2"><dt className="font-bold text-muted">Atrasadas</dt><dd className="text-lg font-black">{counts.due}</dd></div>
                <div className="rounded-2xl border border-line bg-cream px-4 py-2"><dt className="font-bold text-muted">A consolidar</dt><dd className="text-lg font-black">{counts.consolidating}</dd></div>
                <div className="rounded-2xl border border-line bg-cream px-4 py-2"><dt className="font-bold text-muted">Dominadas</dt><dd className="text-lg font-black">{counts.mastered}</dd></div>
              </dl>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Foco da sessão">
                {(Object.keys(focusLabels) as Focus[]).map((id) => {
                  const disabled = id === 'due' ? counts.due === 0 : id === 'new' ? counts.fresh === 0 : counts.eligible === 0;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setFocus(id)}
                      aria-pressed={focus === id}
                      className={`rounded-full px-4 py-2 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-40 ${focus === id ? 'bg-brand text-white' : 'border border-line bg-surface text-muted hover:text-ink'}`}
                    >
                      {focusLabels[id]}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Tamanho da sessão">
                <span className="text-xs font-bold text-muted">Duração:</span>
                {SESSION_SIZES.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSessionSize(size)}
                    aria-pressed={sessionSize === size}
                    className={`h-10 w-12 rounded-2xl text-sm font-black transition ${sessionSize === size ? 'bg-sun text-onsun shadow-sm' : 'border border-line bg-surface text-muted hover:text-ink'}`}
                  >
                    {size}
                  </button>
                ))}
                <span className="text-xs text-muted">palavras</span>
              </div>
              <button type="button" onClick={() => start(focus)} disabled={counts.eligible === 0} className="btn-primary mt-4 w-full sm:w-auto">
                Começar sessão <ArrowRight size={16} />
              </button>
            </div>
          </section>
          <aside className="card flex flex-col items-center justify-center gap-3 text-center">
            <Mascot className="h-36 w-36" mood="wink" />
            <p className="text-sm font-extrabold">Sessões curtas, várias vezes por semana</p>
            <p className="max-w-[36ch] text-xs text-muted">
              Acertos em diferentes dias consolidam a memória; um erro aumenta a prioridade da palavra; uma resposta sozinha nunca basta para a dar por dominada.
            </p>
          </aside>
        </div>
      ) : null}

      {phase === 'setup' && examStats.length > 0 && (
        <aside className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-4 shadow-card" aria-label="Resultados dos simulados">
          <div className="flex min-w-[240px] items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sun-soft text-sun-ink"><GraduationCap size={20} /></span>
            <div>
              <p className="text-sm font-extrabold">Simulados no formato de exame</p>
              <p className="text-xs text-muted">
                {bestExam
                  ? `Melhor resultado: Simulado ${bestExam.level} · ${bestExam.bestCorrect}/${bestExam.total} (${bestExam.bestPercent}%)`
                  : 'Ainda sem tentativas — leitura, audição e vocabulário com tempo.'}
              </p>
            </div>
          </div>
          <Link href="/exames" className="btn-ghost !px-4 !py-2 text-xs">Ir para os simulados <ArrowRight size={13} /></Link>
        </aside>
      )}

      {phase === 'setup' && mistakesPending > 0 && (
        <aside className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-danger/20 bg-danger-soft/40 p-4 shadow-card" aria-label="Exercícios com erros por rever">
          <div className="flex min-w-[240px] items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-danger-soft text-danger"><ListRestart size={20} /></span>
            <div>
              <p className="text-sm font-extrabold">{mistakesPending} {mistakesPending === 1 ? 'exercício espera' : 'exercícios esperam'} por uma segunda tentativa</p>
              <p className="text-xs text-muted">Os que acertares saem da fila. Sem XP — isto é revisão.</p>
            </div>
          </div>
          <Link href="/mistakes" className="btn-ghost !px-4 !py-2 text-xs">Praticar erros <ArrowRight size={13} /></Link>
        </aside>
      )}

      {phase === 'setup' && vocabulary.length > 0 && pendingPreview.length > 0 && (
        <section className="mt-6" aria-labelledby="review-pending-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="review-pending-title" className="text-sm font-extrabold uppercase tracking-wide text-muted">Palavras que pedem atenção</h2>
            <Link href="/vocabulary" className="text-xs font-bold text-brand hover:underline">Ver caderno completo</Link>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {pendingPreview.map((item) => {
              const overdue = isOverdue(item, now);
              const priority = reviewPriority(item, now);
              return (
                <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">{item.term}</p>
                    <p className="truncate text-xs text-muted">{primaryTranslation(item.translation)}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Tag tone={wordStatusTones[wordStatus(item, now)]}>{wordStatusLabels[wordStatus(item, now)]}</Tag>
                    {overdue && <span className="text-[10px] font-bold text-danger">Atrasada</span>}
                    {!overdue && priority > 0 && <span className="text-[10px] font-bold text-muted">Prioridade alta</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {phase === 'session' && current && currentItem ? (
        <div className="mx-auto max-w-2xl">
          <div className="mb-3 flex items-center justify-between gap-3">
            <button type="button" onClick={endSessionEarly} className="inline-flex items-center gap-1 text-xs font-bold text-muted hover:text-ink">
              <X size={14} /> Terminar e ver resumo
            </button>
            <span className="rounded-full bg-cream px-3 py-1 text-[11px] font-extrabold text-muted">{retryRound ? 'Ronda de consolidação · sem XP' : `${gameTypeLabels[current.type]} · ${index + 1}/${totalInRound}`}</span>
          </div>
          <ProgressBar value={done} max={Math.max(totalSession, 1)} label="Progresso da sessão de revisão" />
          {retryRound && (
            <p className="mt-3 rounded-2xl border border-sun bg-sun-soft px-4 py-2 text-xs font-bold text-ink">Estas palavras saíram erradas. Mais uma oportunidade — sem XP, só para consolidar.</p>
          )}
          <motion.div key={current.key} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }} className="mt-4 min-h-[380px] rounded-3xl border border-line bg-surface px-5 py-6 sm:px-8 sm:py-8">
            <div className="flex items-center justify-between gap-2">
              <Tag tone={wordStatusTones[wordStatus(currentItem)]}>{wordStatusLabels[wordStatus(currentItem)]}</Tag>
              {current.type !== 'listening' && <SpeakControl text={currentItem.term} compact />}
            </div>

            {!answered ? (
              <div className="mt-6 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                  {current.type === 'recognition' && 'Qual é a tradução de'}
                  {current.type === 'recall' && 'Escreve a tradução de'}
                  {current.type === 'translation' && 'Como se diz em inglês'}
                  {current.type === 'listening' && (listeningUnavailable ? 'Audição indisponível neste browser — a palavra é mostrada em texto' : 'Ouve e escolhe a tradução')}
                </p>
                {current.type === 'listening' && speechOk === null ? <p role="status" className="mt-5 text-sm text-muted">A verificar as vozes locais…</p> : current.type === 'listening' && speechOk ? (
                  <div className="mt-5"><SpeakControl text={currentItem.term} label="Ouvir a palavra" /></div>
                ) : (
                  <h2 className="mt-3 text-3xl font-black sm:text-4xl">{current.type === 'translation' ? primaryTranslation(currentItem.translation) : currentItem.term}</h2>
                )}

                {saveError && <p className="mt-4 rounded-2xl border border-danger/30 bg-danger-soft p-3 text-xs font-bold text-danger" role="alert">{saveError}</p>}
                {(current.type === 'recognition' || current.type === 'listening') && (
                  <div className="mt-6">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="group" aria-label="Opções de resposta">
                      {current.options.map((option) => {
                        const isSelected = selected === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={busy}
                            onClick={() => setSelected(option)}
                            aria-pressed={isSelected}
                            className={`min-h-14 rounded-2xl border-2 border-b-4 px-4 py-3 text-base font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 ${
                              isSelected
                                ? 'border-brand/60 bg-brand-soft text-brand-ink shadow-[0_0_0_3px_rgb(var(--color-brand)/0.18)]'
                                : 'border-line bg-surface hover:border-sun hover:shadow'
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                    <button type="button" onClick={confirmChoice} disabled={busy || !selected} className="btn-primary mt-3 w-full disabled:opacity-50">
                      Verificar
                    </button>
                  </div>
                )}

                {(current.type === 'recall' || current.type === 'translation') && (
                  <form className="mt-6" onSubmit={(event) => { event.preventDefault(); submitTyped(); }}>
                    <label htmlFor="review-typed" className="sr-only">{current.type === 'translation' ? 'Escreve a palavra em inglês' : 'Escreve a tradução'}</label>
                    <input
                      id="review-typed"
                      ref={(node) => node?.focus()}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      value={typed}
                      onChange={(event) => setTyped(event.target.value)}
                      placeholder={current.type === 'translation' ? 'Palavra em inglês…' : 'Tradução…'}
                      className="w-full rounded-2xl border border-line bg-cream px-4 py-3 text-center text-lg font-bold outline-none focus:border-sun"
                    />
                    <button type="submit" disabled={busy || !typed.trim()} className="btn-primary mt-3 w-full disabled:opacity-50">Verificar</button>
                  </form>
                )}
              </div>
            ) : (
              <div className="mt-6" role="status">
                <div className={`flex items-start gap-3 rounded-2xl border p-4 ${answered.correct ? 'border-success/30 bg-success-soft' : 'border-danger/30 bg-danger-soft'}`}>
                  <CheckCircle2 size={22} className={`mt-0.5 shrink-0 ${answered.correct ? 'text-success' : 'text-danger'}`} aria-hidden="true" />
                  <div>
                    <p className={`text-sm font-black ${answered.correct ? 'text-success' : 'text-danger'}`}>
                      {answered.correct ? (retryRound ? 'Certo! A palavra está a assentar.' : 'Boa! +1 XP') : 'Ainda não.'}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ink">
                      Resposta certa: «{current.type === 'translation' ? currentItem.term : primaryTranslation(currentItem.translation)}»
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{explanationFor(currentItem)}</p>
                  </div>
                </div>
                {saveError && <p className="mt-3 rounded-2xl border border-danger/30 bg-danger-soft p-3 text-xs font-bold text-danger" role="alert">{saveError}</p>}
                {attemptWarning && <p className="mt-3 rounded-2xl bg-sun-soft p-3 text-xs font-bold text-ink" role="status">{attemptWarning}</p>}
                <button type="button" autoFocus onClick={continueSession} className="btn-primary mt-4 w-full">
                  {index + 1 < totalInRound || (!retryRound && pendingRetry.length > 0) ? 'Continuar' : 'Ver resumo'} <ArrowRight size={16} />
                </button>
              </div>
            )}
          </motion.div>
        </div>
      ) : phase === 'summary' ? (
        <div className="mx-auto max-w-2xl">
          <div className="card relative overflow-hidden text-center">
            {results.length > 0 && accuracy >= 80 && <Confetti mode="rain" count={36} />}
            <motion.div {...(reduceMotion ? {} : popIn(0.05))}><Mascot className="mx-auto h-28 w-28" mood={accuracy >= 60 ? 'celebrate' : 'wink'} scenario={accuracy >= 60 ? '51-missao-concluida' : '15-tentar-outra-vez'} motion={accuracy >= 60 ? 'celebrate' : 'encourage'} /></motion.div>
            <h2 className="mt-3 text-2xl font-black">{results.length > 0 ? 'Sessão concluída' : 'Sessão terminada'}</h2>
            <p className="mt-1 text-sm text-muted">{results.length} {results.length === 1 ? 'palavra respondida' : 'palavras respondidas'} nesta sessão{retryRound || retryTotal > 0 ? ' (inclui ronda de consolidação)' : ''}.</p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-line bg-cream p-3"><p className="text-2xl font-black text-success">{results.filter((entry) => entry.correct).length}</p><p className="text-[11px] font-bold text-muted">acertos</p></div>
              <div className="rounded-2xl border border-line bg-cream p-3"><p className="text-2xl font-black text-danger">{consolidated.length}</p><p className="text-[11px] font-bold text-muted">erros</p></div>
              <div className="rounded-2xl border border-line bg-cream p-3"><p className="text-2xl font-black text-ink">+{xpEarned}</p><p className="text-[11px] font-bold text-muted">XP</p></div>
            </div>
            <p className="mt-3 text-xs font-bold text-muted">Precisão: {accuracy}%</p>
            {consolidated.length > 0 && (
              <div className="mt-5 rounded-2xl border border-line bg-surface p-4 text-left">
                <p className="text-xs font-extrabold uppercase tracking-wide text-muted">Palavras para consolidar</p>
                <ul className="mt-2 divide-y divide-line">
                  {consolidated.map((entry) => (
                    <li key={entry.item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span><span className="font-bold">{entry.item.term}</span> <span className="text-muted">— {primaryTranslation(entry.item.translation)}</span></span>
                      <Tag tone={wordStatusTones[wordStatus(entry.item)]}>{wordStatusLabels[wordStatus(entry.item)]}</Tag>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
              <Link href="/learn" className="btn-primary"><Play size={15} /> Voltar às lições</Link>
              <button type="button" onClick={() => setPhase('setup')} className="btn-ghost"><ListRestart size={15} /> Rever outra ronda</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
