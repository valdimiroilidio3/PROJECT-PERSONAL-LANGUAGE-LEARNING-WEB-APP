'use client';

import type { ReactNode } from 'react';

/**
 * Cartão selecionável e acessível usado nos passos de escolha.
 * `aria-pressed` reflete o estado; o botão inteiro é o alvo tátil.
 */
export function SelectionCard({
  selected,
  onSelect,
  emblem,
  label,
  description,
}: {
  selected: boolean;
  onSelect: () => void;
  emblem?: string;
  label: string;
  description?: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
        selected ? 'border-brand/50 bg-brand-soft' : 'border-line bg-surface hover:border-ink/30'
      }`}
    >
      {emblem && (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cream text-xl" aria-hidden>
          {emblem}
        </span>
      )}
      <span className="min-w-0">
        <span className="block font-extrabold">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
      </span>
    </button>
  );
}

/** Chip para escolhas únicas compactas (usado na pergunta “Fonte”). */
export function SelectionChip({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`rounded-full px-4 py-2.5 text-xs font-extrabold transition ${
        selected ? 'bg-brand text-white' : 'border border-line bg-surface text-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}
