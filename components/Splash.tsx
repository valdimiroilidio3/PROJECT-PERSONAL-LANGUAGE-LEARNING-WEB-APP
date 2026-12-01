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
 * - Sem menus, botões ou texto promocional. Usada apenas à partida da app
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
    <motion.div
          role="status"
          aria-label="Lumio English — a abrir"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden"
          style={{
            background:
              'radial-gradient(120% 85% at 50% -12%, rgba(139,92,246,0.30) 0%, rgba(139,92,246,0) 55%), linear-gradient(168deg, #241F2E 0%, #1E1B23 58%, #18161E 100%)',
          }}
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.78, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 210, damping: 17 }}
            className="flex flex-col items-center"
          >
            {/* Ícone oficial do Lumio — o mesmo de /icon.svg, dos PWA e do favicon. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- ícone estático local pré-cache, sem optimizer de imagem */}
            <img
              src="/icon.svg"
              alt=""
              aria-hidden
              width={168}
              height={168}
              className="h-[clamp(120px,32vmin,184px)] w-auto drop-shadow-[0_18px_44px_rgba(0,0,0,0.45)]"
            />
          </motion.div>
          <span className="sr-only">A abrir o Lumio English…</span>
    </motion.div>
  );
}
