'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { Mascot } from '@/components/Mascot';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

/**
 * Apresentação da Nori — passo "intro" do onboarding.
 *
 * Duas falas controladas pelo utilizador (nunca avança sozinha): a Nori
 * apresenta-se e explica que as perguntas servem para personalizar o percurso.
 * Sem número fixo de perguntas anunciado — a sequência real pode mudar.
 * A entrada é curta e respeita prefers-reduced-motion.
 */

const LINES = [
  'Olá! Eu sou a Nori, a tua companheira de aprendizagem. Vamos aprender juntas, um dia de cada vez.',
  'Vou fazer-te umas perguntas rápidas para adaptar o percurso a ti. Sem testes, sem julgamento — e podes voltar atrás quando quiseres.',
] as const;

export function NoriIntro({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  const [line, setLine] = useState(0);
  const isLast = line === LINES.length - 1;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-md flex-col sm:max-w-lg">
      <div className="pt-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar às boas-vindas"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-muted transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <ArrowLeft size={19} aria-hidden />
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6 text-center sm:gap-8">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.88 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 230, damping: 19 }}
        >
          <Mascot className="h-40 w-40 sm:h-48 sm:w-48" mood="happy" lively={!reduceMotion} />
        </motion.div>

        <motion.div
          key={line}
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.3, ease: 'easeOut' }}
          aria-live="polite"
          className="relative w-full rounded-3xl border border-line bg-surface p-5 text-left shadow-card sm:p-6"
        >
          <span
            aria-hidden
            className="absolute -top-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-l border-t border-line bg-surface"
          />
          <p className="relative text-balance text-base leading-relaxed text-ink sm:text-lg">{LINES[line]}</p>
        </motion.div>
      </div>

      <div className="sticky bottom-0 border-t border-line bg-cream/95 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <button
          type="button"
          onClick={() => (isLast ? onDone() : setLine((value) => value + 1))}
          className="btn-primary w-full !py-4 text-base"
        >
          {isLast ? 'Vamos às perguntas' : 'Continuar'} <ArrowRight size={17} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
    </div>
  );
}
