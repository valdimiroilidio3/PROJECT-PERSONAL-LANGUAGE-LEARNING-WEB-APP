'use client';

import { useEffect, useState } from 'react';
import { useApp } from './AppContext';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

/**
 * Ecrã de abertura do Lumio English — 100% local, sem rede.
 *
 * - Fundo violeta liso com o nome Lumio centrado.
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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#7C3AED] px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center text-white"
    >
      <span aria-hidden="true" className="text-[clamp(3.25rem,12vw,5.5rem)] font-black leading-none tracking-[-0.055em]">Lumio</span>
      <span className="sr-only">A abrir o Lumio English…</span>
    </div>
  );
}
