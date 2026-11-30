'use client';

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';
import { seededShuffle } from '@/lib/shuffle';

/**
 * Opções de escolha única partilhadas pela lição (LessonPlayer) e por /mistakes.
 *
 * Contrato (discriminado pelo estado da resposta, sem `any`):
 *   - Antes de responder: `chosen === null` → botões ativos; a resposta correta
 *     NÃO é exposta (o utilizador só a vê depois de responder).
 *   - Depois de responder: `chosen` = opção escolhida → todos desativados;
 *     a correta fica verde com check; a escolhida errada, vermelha com X.
 *
 * As letras A–D são decorativas (aria-hidden) — o nome acessível de cada
 * botão é exatamente o texto da opção.
 */
export interface MultipleChoiceOptionsProps {
  options: readonly string[];
  /** Opção escolhida pelo aluno, ou null enquanto não respondeu. */
  chosen: string | null;
  /** Resposta correta (revelação apenas pós-resposta; IGNORADA enquanto chosen === null). */
  correctAnswer: string;
  onSubmit: (option: string) => void;
}

export function MultipleChoiceOptions({ options, chosen, correctAnswer, onSubmit }: MultipleChoiceOptionsProps) {
  const answered = chosen !== null;
  // Ordem de exibição determinística por conjunto de opções — remove o enviesamento
  // de posição herdado do conteúdo (muitas questões autoradas tinham a correta em A/B).
  const displayOptions = useMemo(() => seededShuffle(options, options.join('|')), [options]);
  return (
    <div className="mt-5 space-y-2">
      {displayOptions.map((option, optionIndex) => {
        const right = answered && option === correctAnswer;
        const wrongChosen = answered && option === chosen && option !== correctAnswer;
        return (
          <motion.button
            key={option}
            type="button"
            disabled={answered}
            onClick={() => onSubmit(option)}
            whileTap={answered ? undefined : { scale: 0.97 }}
            animate={right ? { scale: [1, 1.04, 1] } : wrongChosen ? { x: [0, -7, 6, -4, 2, 0] } : undefined}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left text-sm font-bold transition-colors disabled:cursor-default ${
              right
                ? 'border-success bg-success-soft text-success shadow-[0_0_0_3px_rgb(var(--color-success)/0.18)]'
                : wrongChosen
                  ? 'border-danger bg-danger-soft text-danger'
                  : 'border-line bg-surface hover:border-brand/40 hover:bg-brand-soft/40'
            }`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-black opacity-70">{String.fromCharCode(65 + optionIndex)}</span>
              <span>{option}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {right && <CheckCircle2 size={17} />}
              {wrongChosen && <X size={17} />}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
