'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { useApp } from '@/components/AppContext';
import { Mascot } from '@/components/Mascot';
import { Confetti } from '@/components/effects';
import {
  CHALLENGE_OPTIONS,
  DAILY_OPTIONS,
  GOAL_OPTIONS,
  LEVEL_OPTIONS,
  ONBOARDING_PACKS,
  ONBOARDING_SOURCES,
  ONBOARDING_STEPS,
  canAdvance,
  clearOnboardingDraft,
  defaultDraft,
  loadOnboardingDraft,
  saveOnboardingDraft,
  toggleChallenge,
  type OnboardingDraft,
  type OnboardingStepId,
} from '@/lib/onboarding';
import { getStorageMode } from '@/lib/db';
import { lessonsFor } from '@/lib/content';
import { OnboardingProgress } from '@/components/onboarding/OnboardingProgress';
import { SelectionCard, SelectionChip } from '@/components/onboarding/SelectionCard';
import { PlanSummary } from '@/components/onboarding/PlanSummary';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

const TOTAL_STEPS = ONBOARDING_STEPS.length;
const STEP_INDEX: Record<OnboardingStepId, number> = Object.fromEntries(
  ONBOARDING_STEPS.map((id, index) => [id, index]),
) as Record<OnboardingStepId, number>;

export default function OnboardingPage() {
  const app = useApp();
  const { updateProfile } = app;
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [draft, setDraft] = useState<OnboardingDraft>(defaultDraft);
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const submittedRef = useRef(false);

  // Retoma um onboarding incompleto ao recarregar a página.
  useEffect(() => {
    let cancelled = false;
    void loadOnboardingDraft().then((stored) => {
      if (cancelled) return;
      if (stored) setDraft(stored);
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persiste o rascunho a cada alteração (sem bloquear a UI).
  useEffect(() => {
    if (!hydrated) return;
    void saveOnboardingDraft(draft).catch(() => {
      /* armazenamento indisponível — o fluxo continua em memória */
    });
  }, [draft, hydrated]);

  const stepIndex = STEP_INDEX[draft.step];
  const stepNumber = stepIndex + 1;
  const canContinue = canAdvance(draft.step, draft);

  const goTo = (step: OnboardingStepId) => setDraft((previous) => ({ ...previous, step }));
  const back = () => {
    const index = STEP_INDEX[draft.step];
    if (index > 0) goTo(ONBOARDING_STEPS[index - 1]);
  };
  const next = () => {
    const index = STEP_INDEX[draft.step];
    if (index < TOTAL_STEPS - 1) goTo(ONBOARDING_STEPS[index + 1]);
  };
  const patch = (patchValue: Partial<OnboardingDraft>) => setDraft((previous) => ({ ...previous, ...patchValue }));

  const naturalPacks = useMemo(() => ONBOARDING_PACKS.filter((item) => item.group === 'natural'), []);
  const codePacks = useMemo(() => ONBOARDING_PACKS.filter((item) => item.group === 'code'), []);

  const completeOnboarding = async (navigateAnyway = false) => {
    if (submittedRef.current) return;
    if (!draft.goal || !draft.level) {
      setSaveError('Faltam escolhas obrigatórias antes de concluir.');
      return;
    }
    submittedRef.current = true;
    setSaving(true);
    setSaveError(null);

    const firstLessonId = lessonsFor(draft.targetLanguage)[0].id;
    try {
      await updateProfile({
        onboarded: true,
        targetLanguage: draft.targetLanguage,
        goal: draft.goal,
        level: draft.level,
        dailyGoalMinutes: draft.dailyGoalMinutes,
        recommendedLessonId: firstLessonId,
        challenges: draft.challenges,
        acquisitionSource: draft.source ?? undefined,
      });
    } catch (caught) {
      setSaving(false);
      submittedRef.current = false;
      setSaveError(caught instanceof Error
        ? `Não foi possível guardar o teu perfil: ${caught.message}`
        : 'Não foi possível guardar o teu perfil neste dispositivo. Tenta novamente.');
      return;
    }

    const mode = await getStorageMode().catch(() => 'memory' as const);
    if (mode !== 'indexeddb') {
      // Não limpar o rascunho: o utilizador pode tentar de novo sem perder o que escolheu.
      setSaving(false);
      submittedRef.current = false;
      if (navigateAnyway) {
        router.push('/');
        return;
      }
      setSaveError('Não foi possível guardar no dispositivo. O progresso desta sessão fica só em memória. Tenta novamente ou continua mesmo assim.');
      return;
    }
    await clearOnboardingDraft().catch(() => undefined);
    router.push('/');
  };

  if (!hydrated) {
    return (
      <div className="py-20 text-center text-sm font-bold text-muted" role="status" aria-live="polite">
        A preparar o teu onboarding…
      </div>
    );
  }

  /* ------------------------------ Passo 1 — Boas-vindas ------------------------------ */
  if (draft.step === 'welcome') {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-6 py-10 text-center">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.7, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 200, damping: 16 }}
        >
          <Mascot className="h-36 w-36 sm:h-44 sm:w-44" mood="happy" />
        </motion.div>
        <div>
          <h1 className="text-3xl font-black leading-tight sm:text-4xl">Vamos aprender uma nova língua?</h1>
          <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-muted">Um pouco de prática todos os dias pode transformar a forma como comunicas.</p>
        </div>
        <button type="button" onClick={next} className="btn-primary w-full sm:w-auto">
          Vamos começar <ArrowRight size={16} />
        </button>
      </div>
    );
  }

  /* ------------------------------ Passos 2–8 — Fluxo immersivo ------------------------------ */
  const renderStep = () => {
    switch (draft.step) {
      case 'language':
        return (
          <>
            <StepHeading
              title="Que língua queres aprender?"
              subtitle="Só mostramos os pacotes com lições prontas neste browser."
            />
            <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">Línguas</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {naturalPacks.map((item) => (
                <SelectionCard
                  key={item.id}
                  selected={draft.targetLanguage === item.id}
                  onSelect={() => patch({ targetLanguage: item.id })}
                  emblem={item.emblem}
                  label={item.label}
                />
              ))}
            </div>
            <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">Programação</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {codePacks.map((item) => (
                <SelectionCard
                  key={item.id}
                  selected={draft.targetLanguage === item.id}
                  onSelect={() => patch({ targetLanguage: item.id })}
                  emblem={item.emblem}
                  label={item.label}
                />
              ))}
            </div>
          </>
        );

      case 'goal':
        return (
          <>
            <StepHeading title="Para que queres aprender?" subtitle="Escolhe o objetivo principal — podes mudar nas definições." />
            <div className="mt-5 grid gap-2">
              {GOAL_OPTIONS.map((item) => (
                <SelectionCard
                  key={item.id}
                  selected={draft.goal === item.id}
                  onSelect={() => patch({ goal: item.id })}
                  emblem={item.emblem}
                  label={item.label}
                />
              ))}
            </div>
          </>
        );

      case 'level':
        return (
          <>
            <StepHeading title="Como está a tua língua neste momento?" subtitle="É só um ponto de partida — sem teste, sem julgamento." />
            <div className="mt-5 grid gap-2">
              {LEVEL_OPTIONS.map((item) => (
                <SelectionCard
                  key={item.id}
                  selected={draft.level === item.id}
                  onSelect={() => patch({ level: item.id })}
                  emblem={item.emblem}
                  label={item.label}
                />
              ))}
            </div>
          </>
        );

      case 'source':
        return (
          <>
            <StepHeading title="Onde descobriste o Nori?" subtitle="Opcional — fica só neste browser, nunca é enviado." />
            <div className="mt-5 flex flex-wrap gap-2">
              {ONBOARDING_SOURCES.map((source) => (
                <SelectionChip key={source} selected={draft.source === source} onSelect={() => patch({ source: draft.source === source ? null : source })}>
                  {source}
                </SelectionChip>
              ))}
            </div>
            <button type="button" onClick={next} className="mt-6 text-xs font-extrabold text-muted underline hover:text-ink">
              Saltar esta pergunta
            </button>
          </>
        );

      case 'challenges':
        return (
          <>
            <StepHeading title="O que mais te dificulta aprender uma língua?" subtitle="Podes escolher várias — ou nenhuma." />
            <div className="mt-5 grid gap-2">
              {CHALLENGE_OPTIONS.map((item) => (
                <SelectionCard
                  key={item.id}
                  selected={draft.challenges.includes(item.id)}
                  onSelect={() => patch({ challenges: toggleChallenge(draft.challenges, item.id) })}
                  label={item.label}
                />
              ))}
            </div>
            <button type="button" onClick={next} className="mt-6 text-xs font-extrabold text-muted underline hover:text-ink">
              Continuar sem escolher
            </button>
          </>
        );

      case 'daily':
        return (
          <>
            <StepHeading title="Quanto tempo podes dedicar por dia?" subtitle="Não prometemos fluência por magia — a consistência faz o trabalho." />
            <div className="mt-5 grid grid-cols-2 gap-2">
              {DAILY_OPTIONS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => patch({ dailyGoalMinutes: item.value })}
                  aria-pressed={draft.dailyGoalMinutes === item.value}
                  className={`rounded-2xl border py-6 text-center transition ${draft.dailyGoalMinutes === item.value ? 'border-ink bg-sun' : 'border-line bg-surface hover:border-ink/30'}`}
                >
                  <span className="block text-2xl font-black">{item.value}</span>
                  <span className="block text-xs font-bold text-muted">minutos — {item.hint}</span>
                </button>
              ))}
            </div>
          </>
        );

      case 'plan':
        if (!draft.goal || !draft.level) return null;
        return (
          <>
            <StepHeading title="O teu caminho começa aqui." subtitle="Um plano com base nas tuas escolhas — sem promessas inventadas." />
            <div className="mt-5">
              <PlanSummary
                targetLanguage={draft.targetLanguage}
                goal={draft.goal}
                level={draft.level}
                dailyGoalMinutes={draft.dailyGoalMinutes}
                challenges={draft.challenges}
              />
            </div>
          </>
        );

      default:
        return null;
    }
  };

  /* ------------------------------ Passo 9 — Pronto ------------------------------ */
  if (draft.step === 'ready') {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-6 py-10 text-center">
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
          <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-muted">Vamos aprender passo a passo, com lições curtas e prática real.</p>
        </div>

        {saveError && (
          <div role="alert" className="w-full rounded-2xl border border-danger/30 bg-danger-soft p-4 text-left text-xs leading-relaxed text-ink">
            <p className="font-bold text-danger">Não foi possível guardar agora</p>
            <p className="mt-1">{saveError}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void completeOnboarding()} className="btn-primary !px-4 !py-2 text-xs">Tentar novamente</button>
              <button type="button" onClick={() => void completeOnboarding(true)} className="btn-ghost !px-4 !py-2 text-xs">Continuar mesmo assim</button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => void completeOnboarding()}
          disabled={saving || submittedRef.current}
          className="btn-primary w-full disabled:opacity-60 sm:w-auto"
        >
          {saving ? 'A guardar o teu plano…' : 'Começar a aprender'} {!saving && <ArrowRight size={16} />}
        </button>
      </div>
    );
  }

  /* ------------------------------ Shell comum (passos 2–8) ------------------------------ */
  return (
    <div className="mx-auto flex min-h-[calc(100vh-6rem)] max-w-md flex-col sm:max-w-2xl">
      <OnboardingProgress step={stepNumber} total={TOTAL_STEPS} onBack={stepIndex > 0 ? back : undefined} />
      <motion.div
        key={draft.step}
        initial={reduceMotion ? false : { opacity: 0, x: 32 }}
        animate={{ opacity: 1, x: 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: 'easeOut' }}
        className="flex-1"
      >
        {renderStep()}
      </motion.div>

      <div className="sticky bottom-0 -mx-4 mt-6 border-t border-line bg-cream/95 px-4 pb-[env(safe-area-inset-bottom)] pt-3 backdrop-blur sm:-mx-6 sm:px-6">
        <button type="button" onClick={next} disabled={!canContinue} className="btn-primary w-full disabled:cursor-not-allowed disabled:opacity-40">
          {draft.step === 'plan' ? (
            <>Estou pronto <Sparkles size={16} /></>
          ) : (
            <>Continuar <ArrowRight size={16} /></>
          )}
        </button>
      </div>
    </div>
  );
}

function StepHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex items-start gap-3">
      <Mascot className="h-16 w-16 shrink-0 sm:h-20 sm:w-20" mood="wink" />
      <div className="min-w-0 pt-1">
        <h1 className="text-2xl font-black leading-tight">{title}</h1>
        <p className="mt-1 text-xs leading-relaxed text-muted">{subtitle}</p>
      </div>
    </div>
  );
}
