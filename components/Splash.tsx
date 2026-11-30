'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Mascot } from './Mascot';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

const STORAGE_KEY = 'lumio.introSeen';
const FIRST_VISIT_MS = 5000;
const REPEAT_VISIT_MS = 1500;

/**
 * Tela de entrada (splash) 100% local.
 *
 * - Primeira visita: 5 segundos; visitas seguintes: ~1.5 segundos.
 * - Sem skip, conforme pedido: fecha sozinha ao fim do tempo.
 * - `role="status"` + texto para leitores de ecrã; sem animação se o utilizador
 *   preferir movimento reduzido.
 */
export function Splash() {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const [duration, setDuration] = useState(FIRST_VISIT_MS);

  useEffect(() => {
    let seen = false;
    try {
      seen = window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      seen = false;
    }
    const total = seen ? REPEAT_VISIT_MS : FIRST_VISIT_MS;
    setDuration(total);
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, '1');
      } catch {
        /* armazenamento indisponível — ignora */
      }
      setVisible(false);
    }, total);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Lumio — a abrir"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 overflow-hidden bg-cream px-6 text-center"
    >
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 0.72, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 210, damping: 17 }}
        aria-hidden
      >
        <Mascot className="h-32 w-32 sm:h-40 sm:w-40" mood="happy" />
      </motion.div>

      <div>
        <motion.p
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduceMotion ? { duration: 0 } : { delay: 0.25, duration: 0.4 }}
          className="text-5xl font-black tracking-tight text-ink sm:text-6xl"
        >
          Lumio
        </motion.p>
        <motion.p
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduceMotion ? { duration: 0 } : { delay: 0.4, duration: 0.4 }}
          className="mt-2 text-sm font-extrabold uppercase tracking-[0.22em] text-sun-ink"
        >
          Aprende todos os dias
        </motion.p>
      </div>

      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-line sm:w-64" aria-hidden>
        <motion.div
          className="h-full rounded-full bg-brand"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: reduceMotion ? 0 : duration / 1000, ease: 'linear' }}
          style={{ transformOrigin: 'left' }}
        />
      </div>

      <span className="sr-only">A abrir o Lumio…</span>
    </div>
  );
}
