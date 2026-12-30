'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Loader2, RotateCcw } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '@/components/AppContext';
import { Mascot } from '@/components/Mascot';
import { Confetti } from '@/components/effects';
import { PACK_LABELS, type OnboardingDraft } from '@/lib/onboarding';
import { lessonsFor } from '@/lib/content';
import { getStorageMode } from '@/lib/db';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

/**
 * Preparação do curso — passo "prepare" do onboarding.
 *
 * Faz o trabalho de verdade, sem simulação: (1) carrega o currículo do pacote
 * escolhido e confirma que existe; (2) deriva a primeira lição real; (3) guarda
 * o perfil via `updateProfile`. A barra de progresso reflete as etapas
 * concluídas — nunca percentagens inventadas. Se a escrita falhar, o rascunho
 * fica guardado e há "Tentar novamente"; o passo nunca fica preso nem duplica
 * pedidos (submissão protegida contra duplo clique e duplo mount).
 */

const STAGES = ['A carregar os pacotes do teu curso', 'A desenhar o teu percurso', 'A guardar as tuas escolhas'] as const;

type Phase = 'running' | 'done' | 'error';

export function PrepareStep({
  draft,
  onBack,
  onFinish,
}: {
  draft: OnboardingDraft;
  /** Voltar à revisão das escolhas (disponível em caso de erro). */
  onBack: () => void;
  /** Chamado quando o utilizador confirma a entrada na app. */
  onFinish: () => void | Promise<void>;
}) {
  const reduceMotion = useReducedMotion();
  const { updateProfile } = useApp();
  const submittedRef = useRef(false);
  const [done, setDone] = useState(0);
  const [phase, setPhase] = useState<Phase>('running');
  const [mode, setMode] = useState<'indexeddb' | 'memory'>('indexeddb');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const finishingRef = useRef(false);
  const [finishing, setFinishing] = useState(false);

  const languageLabel = PACK_LABELS[draft.targetLanguage] ?? draft.targetLanguage;

  const run = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setPhase('running');
    setErrorMessage(null);
    setDone(0);

    if (!draft.goal || !draft.level) {
      submittedRef.current = false;
      setPhase('error');
      setErrorMessage('Faltam escolhas obrigatórias. Volta atrás e completa as perguntas em falta.');
      return;
    }

    try {
      // Etapa 1 — conteúdo real do pack escolhido.
      const lessons = lessonsFor(draft.targetLanguage);
      if (lessons.length === 0) {
        throw new Error('O pacote escolhido ainda não tem lições disponíveis.');
      }
      setDone(1);

      // Etapa 2 — plano derivado do currículo real (primeira lição existente).
      const firstLesson = lessons[0];
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, reduceMotion ? 0 : 220);
      });
      setDone(2);

      // Etapa 3 — persistir o perfil de verdade.
      await updateProfile({
        onboarded: true,
        targetLanguage: draft.targetLanguage,
        goal: draft.goal,
        level: draft.level,
        dailyGoalMinutes: draft.dailyGoalMinutes,
        recommendedLessonId: firstLesson.id,
        challenges: draft.challenges,
        acquisitionSource: draft.source ?? undefined,
      });

      const storageMode = await getStorageMode().catch(() => 'memory' as const);
      setMode(storageMode);
      setDone(3);
      setPhase('done');
    } catch (caught) {
      submittedRef.current = false; // permite tentar de novo — nada fica preso
      setPhase('error');
      setErrorMessage(
        caught instanceof Error
          ? `Não foi possível guardar o teu perfil: ${caught.message}`
          : 'Não foi possível guardar o teu perfil neste dispositivo. Tenta novamente.',
      );
    }
    // reduceMotion só entra na espera cosmética da etapa 2 — não altera o resultado.
  }, [draft, updateProfile, reduceMotion]);

  useEffect(() => {
    void run();
    // A submissão é única por mount: duplo mount (StrictMode) não duplica escritas.
  }, [run]);

  const progress = (done / STAGES.length) * 100;

  if (phase === 'done') {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-3rem)] max-w-md flex-col items-center justify-center gap-6 py-10 text-center">
        <Confetti mode="burst" count={30} />
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.6, rotate: -6 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 220, damping: 14 }}
        >
          <Mascot className="h-36 w-36 sm:h-44 sm:w-44" mood="celebrate" />
        </motion.div>
        <div>
          <h1 className="text-3xl font-black leading-tight sm:text-4xl">Estás pronto para começar!</h1>
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-muted">
            O teu percurso de {languageLabel} está preparado — lições curtas, do zero ao primeiro diálogo.
          </p>
        </div>

        {mode === 'memory' && (
          <div role="status" className="w-full rounded-2xl border border-sun-deep/40 bg-sun-soft p-4 text-left text-xs leading-relaxed text-ink">
            <p className="font-bold">O armazenamento deste browser não está disponível.</p>
            <p className="mt-1">O teu progresso fica só nesta sessão e perde-se ao fechar. Podes continuar mesmo assim.</p>
          </div>
        )}

        <button
          type="button"
          disabled={finishing}
          onClick={() => {
            if (finishingRef.current) return;
            finishingRef.current = true;
            setFinishing(true);
            void Promise.resolve(onFinish());
          }}
          className="btn-primary w-full disabled:opacity-60 sm:w-auto"
        >
          {finishing ? 'A entrar…' : 'Começar a aprender'} {!finishing && <ArrowRight size={16} aria-hidden />}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3rem)] max-w-md flex-col items-center justify-center gap-6 py-10 text-center">
      <Mascot className="h-32 w-32 sm:h-40 sm:w-40" mood="wink" scenario="39-carregamento" lively />
      <div>
        <h1 className="text-2xl font-black leading-tight sm:text-3xl">A preparar o teu curso…</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-muted">
          {languageLabel} — a organizar as tuas lições. Nada de inventado: isto é o teu currículo real.
        </p>
      </div>

      <ol className="w-full space-y-2 text-left" aria-label="Progresso da preparação">
        {STAGES.map((label, index) => {
          const stage = index + 1;
          const complete = done >= stage;
          const current = phase === 'running' && done === index;
          return (
            <li
              key={label}
              className={`flex items-center gap-3 rounded-2xl border p-3 transition ${
                complete ? 'border-success/40 bg-success-soft/60' : current ? 'border-brand/40 bg-brand-soft/50' : 'border-line bg-surface'
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                  complete ? 'bg-success text-white' : 'bg-cream text-muted'
                }`}
                aria-hidden
              >
                {complete ? (
                  <Check size={16} strokeWidth={3} />
                ) : current ? (
                  <Loader2 size={16} className={reduceMotion ? '' : 'animate-spin'} />
                ) : (
                  <span className="text-xs font-black">{stage}</span>
                )}
              </span>
              <span className={`text-sm font-bold ${complete || current ? 'text-ink' : 'text-muted'}`}>{label}</span>
              {complete && <span className="sr-only"> — concluído</span>}
            </li>
          );
        })}
      </ol>

      <div
        className="h-2 w-full overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-label="Progresso da preparação"
        aria-valuemin={0}
        aria-valuemax={STAGES.length}
        aria-valuenow={done}
        aria-valuetext={`${done} de ${STAGES.length} etapas concluídas`}
      >
        <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>

      {phase === 'error' && (
        <div role="alert" className="w-full rounded-2xl border border-danger/30 bg-danger-soft p-4 text-left text-xs leading-relaxed text-ink">
          <p className="font-bold text-danger">Não foi possível concluir a preparação</p>
          <p className="mt-1">{errorMessage}</p>
          <p className="mt-1">As tuas escolhas ficam guardadas neste dispositivo — tenta novamente.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void run()} className="btn-primary !px-4 !py-2 text-xs">
              <RotateCcw size={14} aria-hidden /> Tentar novamente
            </button>
            <button type="button" onClick={onBack} className="btn-ghost !px-4 !py-2 text-xs">
              Voltar às minhas escolhas
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
