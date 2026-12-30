'use client';

import { useEffect, useState } from 'react';
import { useResolvedReduceMotion } from '@/lib/theme';

/** Abertura limpa seguida de uma onda que revela a aplicação. */
const VISIBLE_MS = 5_000;
const EXIT_MS = 900;

export function Splash() {
  const reduceMotion = useResolvedReduceMotion();
  const [leaving, setLeaving] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setLeaving(true), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    if (reduceMotion) {
      setFinished(true);
      return;
    }
    // Garante a remoção mesmo se o evento de animação não chegar.
    const timer = window.setTimeout(() => setFinished(true), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [leaving, reduceMotion]);

  if (finished) return null;

  return (
    <div
      role="status"
      aria-label="Lumio English — a abrir"
      onAnimationEnd={(event) => { if (event.target === event.currentTarget && leaving) setFinished(true); }}
      className={`${leaving ? 'splash-wave-exit' : ''} fixed inset-0 z-[100] flex items-center justify-center bg-[#7C3AED] px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center text-white`}
    >
      <span aria-hidden="true" className="text-[clamp(3.25rem,12vw,5.5rem)] font-black leading-none tracking-[-0.055em]">Lumio</span>
      <span className="sr-only">A abrir o Lumio English…</span>
    </div>
  );
}
