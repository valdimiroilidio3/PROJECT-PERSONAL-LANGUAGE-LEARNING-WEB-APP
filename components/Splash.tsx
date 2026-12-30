'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from './AppContext';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

/**
 * Ecrã de abertura do Lumio English — 100% local, sem rede.
 *
 * - Fundo local com alternativa em gradiente e Nori oficial em fundo transparente.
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
        backgroundColor: '#16141d',
        backgroundImage: 'linear-gradient(180deg, rgba(22,20,29,0.25), rgba(22,20,29,0.55)), url(/images/splash-atmosphere.jpg), radial-gradient(ellipse at 50% 40%, #39275b 0%, #211b2c 44%, #16141d 100%)',
        backgroundPosition: 'center',
        backgroundSize: 'cover',
      }}
    >
      {/* Cenário local e decorativo: a animação termina mesmo que o carregamento demore. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="splash-orbit splash-orbit-outer" />
        <div className="splash-orbit splash-orbit-inner" />
        <div className="splash-ray splash-ray-one" />
        <div className="splash-ray splash-ray-two" />
        <span className="splash-spark splash-spark-one">✦</span>
        <span className="splash-spark splash-spark-two">✧</span>
        <span className="splash-spark splash-spark-three">✦</span>
        <span className="splash-spark splash-spark-four">✧</span>
      </div>
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 0.84, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 210, damping: 21 }}
        className="relative flex flex-col items-center text-center"
      >
        <div className="splash-icon-wrap relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- ícone local pré-cache, sem optimizer */}
          <img
            src="/images/nori-transparent.svg"
            alt=""
            aria-hidden
            width={168}
            height={168}
            className="h-[clamp(130px,35vmin,210px)] w-auto drop-shadow-[0_18px_25px_rgba(0,0,0,0.3)]"
          />
          <span aria-hidden="true" className="splash-icon-spark absolute -right-3 -top-4 text-3xl text-[#ffe76b]">✦</span>
        </div>
        <div className="splash-wordmark mt-6 sm:mt-8" aria-hidden="true">
          <p className="text-[clamp(2.5rem,8vw,4rem)] font-black leading-none tracking-[-0.055em] text-white">Lumio<span className="text-[#f6df67]">.</span></p>
          <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.24em] text-violet-100/75 sm:text-xs">Um passo de cada vez</p>
        </div>
      </motion.div>
      <div aria-hidden="true" className="absolute bottom-[max(2rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-3 text-violet-100/75 [@media(max-height:360px)]:hidden">
        <div className="h-1 w-16 overflow-hidden rounded-full bg-white/15">
          <motion.div
            className="h-full w-1/3 rounded-full bg-violet-200"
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
