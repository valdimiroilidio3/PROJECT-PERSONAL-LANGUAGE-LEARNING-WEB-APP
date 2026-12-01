'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { Mascot } from '@/components/Mascot';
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
import { OnboardingProgress } from '@/components/onboarding/OnboardingProgress';
import { NoriIntro } from '@/components/onboarding/NoriIntro';
import { PrepareStep } from '@/components/onboarding/PrepareStep';
import { SelectionCard, SelectionChip } from '@/components/onboarding/SelectionCard';
import { PlanSummary } from '@/components/onboarding/PlanSummary';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

// As etapas "intro" e "prepare" são cinematográficas/immersivas — sem contador.
// As 7 etapas intermédias mostram um progresso coerente ("Passo i de 7").
const QUESTION_STEPS = ONBOARDING_STEPS.filter((step) => step !== 'intro' && step !== 'prepare');
const TOTAL_QUESTION_STEPS = QUESTION_STEPS.length;
const STEP_INDEX: Record<OnboardingStepId, number> = Object.fromEntries(
  ONBOARDING_STEPS.map((id, index) => [id, index]),
) as Record<OnboardingStepId, number>;
const QUESTION_INDEX: Partial<Record<OnboardingStepId, number>> = Object.fromEntries(
  QUESTION_STEPS.map((id, index) => [id, index + 1]),
) as Partial<Record<OnboardingStepId, number>>;

export default function OnboardingPage() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [draft, setDraft] = useState<OnboardingDraft>(defaultDraft);
  const [hydrated, setHydrated] = useState(false);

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

  const questionStep = QUESTION_INDEX[draft.step];
  const canContinue = canAdvance(draft.step, draft);

  const goTo = (step: OnboardingStepId) => setDraft((previous) => ({ ...previous, step }));
  const back = () => {
    const index = STEP_INDEX[draft.step];
    if (index > 0) goTo(ONBOARDING_STEPS[index - 1]);
  };
  const next = () => {
    const index = STEP_INDEX[draft.step];
    if (index < ONBOARDING_STEPS.length - 1) goTo(ONBOARDING_STEPS[index + 1]);
  };
  const patch = (patchValue: Partial<OnboardingDraft>) => setDraft((previous) => ({ ...previous, ...patchValue }));

  const naturalPacks = useMemo(() => ONBOARDING_PACKS.filter((item) => item.group === 'natural'), []);
  const codePacks = useMemo(() => ONBOARDING_PACKS.filter((item) => item.group === 'code'), []);

  // Chamado pelo passo "prepare" depois de o perfil estar guardado: consome o
  // rascunho e entra na app. Nada mais acontece aqui — todo o trabalho real
  // (validar conteúdo, derivar o plano, guardar) acontece no PrepareStep.
  const finishOnboarding = async () => {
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

  /* ------------------------------ Apresentação da Nori (passo immersivo) ------------------------------ */
  if (draft.step === 'intro') {
    return (
      <NoriIntro
        onBack={() => router.push('/')}
        onDone={next}
      />
    );
  }

  /* ------------------------------ Preparação do curso (passo immersivo) ------------------------------ */
  if (draft.step === 'prepare') {
    return (
      <PrepareStep
        draft={draft}
        onBack={() => goTo('plan')}
        onFinish={finishOnboarding}
      />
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
            <div className="mt-5 max-h-[52vh] overflow-y-auto pr-1 pb-2" tabIndex={0} role="region" aria-label="Lista de idiomas">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">Línguas</p>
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

  /* ------------------------------ Shell comum (perguntas) ------------------------------ */
  return (
    <div className="mx-auto flex min-h-[calc(100vh-6rem)] max-w-md flex-col sm:max-w-2xl">
      <OnboardingProgress step={questionStep ?? 1} total={TOTAL_QUESTION_STEPS} onBack={back} />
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
