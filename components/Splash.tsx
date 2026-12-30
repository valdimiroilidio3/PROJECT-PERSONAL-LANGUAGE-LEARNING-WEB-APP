'use client';

import { useEffect, useState } from 'react';
import { useResolvedReduceMotion } from '@/lib/theme';

/** Abertura limpa seguida de uma onda que revela a aplicação. */
const VISIBLE_MS = 5_000;
const EXIT_MS = 1_400;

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
      className={`${leaving ? 'splash-wave-exit' : 'bg-[#7C3AED]'} fixed inset-0 z-[100] flex items-center justify-center overflow-hidden px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center text-white`}
    >
      {leaving && (
        <svg
          className="splash-wave-shape"
          viewBox="0 0 1000 1200"
          preserveAspectRatio="none"
          aria-hidden="true"
          onAnimationEnd={() => setFinished(true)}
        >
          <path fill="#a67aff" d="M0 0H1000V1070 C850 1180 740 970 580 1070 S260 1170 0 1050Z" />
          <path fill="#7C3AED" d="M0 0H1000V1030 C840 1140 740 940 560 1035 S240 1130 0 1020Z" />
        </svg>
      )}
      <span aria-hidden="true" className="relative text-[clamp(3.25rem,12vw,5.5rem)] font-black leading-none tracking-[-0.055em]">Lumio</span>
      <span className="sr-only">A abrir o Lumio English…</span>
    </div>
  );
}
