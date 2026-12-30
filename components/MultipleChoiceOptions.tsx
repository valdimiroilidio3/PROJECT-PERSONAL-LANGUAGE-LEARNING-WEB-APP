'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, X } from 'lucide-react';
import { seededShuffle } from '@/lib/shuffle';
import { useResolvedReduceMotion } from '@/lib/theme';

/**
 * Opções de escolha única partilhadas pela lição (LessonPlayer) e por /mistakes.
 *
 * Contrato (discriminado pelo estado da resposta, sem `any`):
 *   - Antes de responder: `chosen === null`. A seleção é visível e ALTERÁVEL —
 *     tocar numa opção apenas a seleciona; o botão "Verificar resposta"
 *     confirma e só aí `onSubmit` é chamado (nunca por seleção automática).
 *   - Depois de responder: `chosen` = opção confirmada → todos desativados;
 *     a correta fica verde com check; a escolhida errada, vermelha com X.
 *     A resposta correta NÃO é exposta enquanto chosen === null.
 *
 * As letras A–D são decorativas (aria-hidden) — o nome acessível de cada
 * botão é exatamente o texto da opção.
 */
export interface MultipleChoiceOptionsProps {
  options: readonly string[];
  /** Opção confirmada pelo aluno, ou null antes da confirmação. */
  chosen: string | null;
  /** Resposta correta (revelação apenas pós-resposta; IGNORADA enquanto chosen === null). */
  correctAnswer: string;
  /** Chamado apenas com a opção confirmada no botão "Verificar resposta". */
  onSubmit: (option: string) => void;
}

export function MultipleChoiceOptions({ options, chosen, correctAnswer, onSubmit }: MultipleChoiceOptionsProps) {
  const answered = chosen !== null;
  const reduceMotion = useResolvedReduceMotion();
  // Ordem de exibição determinística por conjunto de opções — remove o enviesamento
  // de posição herdado do conteúdo (muitas questões autoradas tinham a correta em A/B).
  const displayOptions = useMemo(() => seededShuffle(options, options.join('|')), [options]);
  // Seleção local alterável até ao momento da confirmação; reposta quando a
  // pergunta muda (assinatura pelo conteúdo, nunca pela identidade do array).
  const signature = JSON.stringify(options);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => {
    setSelected(null);
  }, [signature]);

  return (
    <div className="mt-7 space-y-3">
      <div className="space-y-3" role="group" aria-label="Opções de resposta">
        {displayOptions.map((option, optionIndex) => {
          const right = answered && option === correctAnswer;
          const wrongChosen = answered && option === chosen && option !== correctAnswer;
          const isSelected = !answered && selected === option;
          return (
            <motion.button
              key={option}
              type="button"
              disabled={answered}
              onClick={() => { if (!answered) setSelected(option); }}
              aria-pressed={answered ? undefined : isSelected}
              whileTap={answered || reduceMotion ? undefined : { scale: 0.97 }}
              animate={reduceMotion ? undefined : right ? { scale: [1, 1.04, 1] } : wrongChosen ? { x: [0, -7, 6, -4, 2, 0] } : undefined}
              transition={{ duration: 0.32, ease: 'easeOut' }}
              className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border-2 border-b-4 px-4 py-3.5 text-left text-base font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-default ${
                right
                  ? 'border-success bg-success-soft text-success shadow-[0_0_0_3px_rgb(var(--color-success)/0.18)]'
                  : wrongChosen
                    ? 'border-danger bg-danger-soft text-danger'
                    : isSelected
                      ? 'border-brand/60 bg-brand-soft text-brand-ink shadow-[0_0_0_3px_rgb(var(--color-brand)/0.18)]'
                      : 'border-line bg-surface hover:border-brand/40 hover:bg-brand-soft/40'
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 border-current text-[11px] font-black opacity-70">{String.fromCharCode(65 + optionIndex)}</span>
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
      {!answered && (
        <button
          type="button"
          className="btn-primary mt-2 min-h-12 w-full"
          disabled={!selected}
          onClick={() => { if (selected) onSubmit(selected); }}
        >
          Verificar resposta
        </button>
      )}
    </div>
  );
}
