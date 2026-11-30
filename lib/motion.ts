/**
 * Linguagem de movimento do Lumio — tokens centrais.
 * Microinterações: 120–220 ms · Componentes: 200–350 ms · Celebrações: 450–900 ms · Repouso: lento e opcional.
 * Toda a animação deve respeitar prefers-reduced-motion (consumidores usam useReducedMotion).
 */
import type { Variants } from 'framer-motion';

export const DURATION = {
  instant: 0.12,
  quick: 0.18,
  base: 0.28,
  slow: 0.5,
  celebration: 0.75,
} as const;

/** Cubic-beziers nomeadas — nunca valores mágicos espalhados pelos componentes. */
export const EASE = {
  out: [0.16, 1, 0.3, 1] as [number, number, number, number],
  outSoft: [0.25, 1, 0.5, 1] as [number, number, number, number],
  inOut: [0.45, 0, 0.55, 1] as [number, number, number, number],
  emphasized: [0.2, 0, 0, 1] as [number, number, number, number],
} as const;

export const SPRING = {
  /** Snappy mas controlado — confirmações e pops pequenos. */
  snappy: { type: 'spring', stiffness: 380, damping: 28 },
  soft: { type: 'spring', stiffness: 260, damping: 22 },
  /** "Estalo" com energia — recompensas e estrelas. */
  pop: { type: 'spring', stiffness: 320, damping: 16 },
} as const;

/** Entrada padrão: fade + deslize curto (transições de secção). */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE.out } },
};

/** Itens de listas em cascata (acompanhado de staggerChildren). */
export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE.out } },
};

/** Saída discreta — nunca um desaparecimento instantâneo feio. */
export const fadeOut: Variants = {
  show: { opacity: 1 },
  hidden: { opacity: 0, transition: { duration: DURATION.quick, ease: EASE.inOut } },
};

/** Feedback de resposta incorreta: deslize horizontal curto, não punitivo. */
export const shakeX: Variants = {
  idle: { x: 0 },
  shake: {
    x: [0, -9, 8, -6, 4, 0],
    transition: { duration: 0.36, ease: EASE.out },
  },
};

/** Confirmação de acerto: pop subtil no elemento marcado. */
export const popConfirm: Variants = {
  idle: { scale: 1 },
  confirmed: {
    scale: [1, 1.06, 1],
    transition: { duration: 0.32, ease: EASE.out },
  },
};

/** Microinteração de pressão para alvos táteis (whileTap). */
export const PRESS = { scale: 0.94 } as const;

/** Halo lento para o estado "lição atual" — decorativo, parado com reduced-motion. */
export const haloPulse = {
  animate: { scale: [1, 1.09, 1], opacity: [0.85, 0.25, 0.85] },
  transition: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' as const },
};

/* -------------------------------------------------------------------------- */
/* FASE 8 — Linguagem de movimento da introdução (cinematic intro)            */
/* Entrada: suave, deslocamento curto · Interação: rápida · Ambiente: lenta   */
/* -------------------------------------------------------------------------- */

/**
 * Ritmo da sequência de entrada. Delays curtos e intencionais — a aprendizagem
 * nunca fica à espera da animação (ordem: fundo → Nori → palavras → lede → CTAs).
 */
export const INTRO_DELAYS = {
  background: 0.02,
  nori: 0.14,
  wordStep: 0.055,
  wordsStart: 0.34,
  lede: 0.62,
  cta: 0.76,
} as const;

const WORD_COUNT_MAX = 8;

/** Fundo do palco: opacidade pura, ~900ms. */
export const introBackground: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.9, ease: EASE.outSoft } },
};

/** Nori entra com um spring suave (sem rotação exagerada). */
export const introNori: Variants = {
  hidden: { opacity: 0, scale: 0.62, y: 46 },
  show: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { ...SPRING.soft, delay: INTRO_DELAYS.nori },
  },
};

/** Palavras do título: deslocamento vertical curto + opacidade, em cascata. */
export const introWord: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATION.base + 0.12,
      ease: EASE.out,
      delay: INTRO_DELAYS.wordsStart + Math.min(index, WORD_COUNT_MAX) * INTRO_DELAYS.wordStep,
    },
  }),
};

/** Texto secundário — entra depois do título, mantendo o ritmo. */
export const introLede: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE.out, delay: INTRO_DELAYS.lede } },
};

/** CTAs em sequência, com intervalo curto entre eles. */
export const introCta: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.96 },
  show: (index: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { ...SPRING.snappy, delay: INTRO_DELAYS.cta + index * 0.09 },
  }),
};

/** Saída curta e coerente do palco — scale mínimo, sem flash. */
export const introStageExit = {
  opacity: 0,
  scale: 0.965,
  transition: { duration: DURATION.quick + 0.06, ease: EASE.inOut },
} as const;

/**
 * Chips decorativos: entrada em fade (sem transform — o movimento contínuo fica
 * a cargo da animação CSS `.intro-chip-float*`, para não haver conflito de
 * transform entre o framer-motion e a keyframe ambiente).
 */
export const introChip: Variants = {
  hidden: { opacity: 0 },
  show: (index: number) => ({
    opacity: 1,
    transition: { duration: DURATION.base + 0.1, ease: EASE.outSoft, delay: 0.32 + index * 0.11 },
  }),
};
