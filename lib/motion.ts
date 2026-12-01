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
