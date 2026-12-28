'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from './AppContext';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

/**
 * Ecrã de abertura do Lumio English — 100% local, sem rede.
 *
 * - Fundo escuro da identidade Lumio (violeta ambiente subtil) com o ícone
 *   oficial (/icon.svg) — nunca um desenho aproximado.
 * - Fecha quando a aplicação está pronta (IndexedDB lido e UI preparada) e
 *   passou um mínimo breve de apresentação — nunca por temporizador fixo que
 *   atrase a app. Teto de segurança de 6s: se a leitura local falhar ou
 *   bloquear, a splash não fica presa — a app mostra o ecrã de recuperação.
 * - Respeita prefers-reduced-motion (entradas simples/instantâneas).
 * - Sem menus ou botões. Usada apenas à partida da app
 *   (montada uma vez no AppShell; as navegações internas nunca a re-mostram).
 */

const MIN_VISIBLE_MS = 650;
const MAX_VISIBLE_MS = 6_000;

export function Splash() {
  const reduceMotion = useReducedMotion();
  const { ready } = useApp();
  const [minElapsed, setMinElapsed] = useState(reduceMotion);
  const [maxReached, setMaxReached] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinElapsed(true), reduceMotion ? 0 : MIN_VISIBLE_MS);
    const maxTimer = window.setTimeout(() => setMaxReached(true), MAX_VISIBLE_MS);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [reduceMotion]);

  // Fecha quando a app está pronta (e o mínimo passou) — ou ao atingir o teto.
  useEffect(() => {
    if ((ready && minElapsed) || maxReached) setLeaving(true);
  }, [ready, minElapsed, maxReached]);

  if (leaving) return null;

  return (
    <div
      role="status"
      aria-label="Lumio English — a abrir"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] text-white"
      style={{
        background: 'radial-gradient(ellipse at 50% 40%, #39275b 0%, #211b2c 44%, #16141d 100%)',
      }}
    >
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[min(78vw,420px)] w-[min(78vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-full border border-violet-200/10" />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[min(64vw,340px)] w-[min(64vw,340px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500/10 blur-3xl" />
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 0.9, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.4, ease: 'easeOut' }}
        className="relative flex flex-col items-center text-center"
      >
        <div className="rounded-[2rem] border border-white/15 bg-white/5 p-2 shadow-[0_20px_70px_rgba(0,0,0,0.35)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- ícone local pré-cache, sem optimizer */}
          <img
            src="/icon.svg"
            alt=""
            aria-hidden
            width={168}
            height={168}
            className="h-[clamp(112px,29vmin,168px)] w-auto rounded-[1.5rem]"
          />
        </div>
        <p aria-hidden className="mt-7 text-3xl font-black tracking-tight sm:text-4xl">Lumio<span className="text-violet-300">.</span></p>
        <p aria-hidden className="mt-2 text-[11px] font-bold uppercase tracking-[0.22em] text-violet-100/70">Um passo de cada vez</p>
      </motion.div>
      <div aria-hidden className="absolute bottom-[max(2rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-3 text-violet-100/70 [@media(max-height:360px)]:hidden">
        <div className="h-1 w-16 overflow-hidden rounded-full bg-white/15">
          <motion.div
            className="h-full w-1/3 rounded-full bg-violet-300"
            animate={reduceMotion ? undefined : { x: [0, 43, 0] }}
            transition={reduceMotion ? undefined : { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
        <span className="text-[11px] font-semibold tracking-wide">A preparar o teu espaço</span>
      </div>
      <span className="sr-only">A abrir o Lumio English…</span>
    </div>
  );
}
