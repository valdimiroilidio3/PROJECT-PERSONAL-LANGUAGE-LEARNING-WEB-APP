'use client';

import { ArrowLeft } from 'lucide-react';

/** Indicador de progresso do onboarding: passo atual de N + botão Voltar. */
export function OnboardingProgress({
  step,
  total,
  onBack,
}: {
  /** 1-based index of the current step. */
  step: number;
  total: number;
  onBack?: () => void;
}) {
  const percent = Math.min(100, Math.max(0, (step / total) * 100));
  return (
    <div className="mb-5 flex items-center gap-3">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar ao passo anterior"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-muted transition hover:text-ink"
        >
          <ArrowLeft size={18} />
        </button>
      )}
      <div className="flex-1" role="progressbar" aria-label="Progresso do onboarding" aria-valuenow={step} aria-valuemin={1} aria-valuemax={total} aria-valuetext={`Passo ${step} de ${total}`}>
        <div className="h-2 w-full overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${percent}%` }} />
        </div>
      </div>
      <span className="shrink-0 text-xs font-extrabold text-muted" aria-hidden>
        {step}/{total}
      </span>
    </div>
  );
}
