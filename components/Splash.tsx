'use client';

import { useEffect, useState } from 'react';
import { useResolvedReduceMotion } from '@/lib/theme';

/** Abertura limpa seguida de uma onda que revela a aplicação. */
const VISIBLE_MS = 3_500;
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
      className={`${leaving ? 'splash-wave-exit' : 'bg-[#6831da]'} fixed inset-0 z-[100] flex items-center justify-center overflow-hidden text-center text-white`}
    >
      {leaving && (
        <svg
          className="splash-wave-shape"
          viewBox="0 0 1000 1200"
          preserveAspectRatio="none"
          aria-hidden="true"
          onAnimationEnd={() => setFinished(true)}
        >
          <path fill="#c0a3ff" d="M0 0 H1000 V1115 C950 1115 950 1050 875 1050 S800 1140 750 1140 S700 1060 625 1060 S550 1140 500 1140 S450 1050 375 1050 S300 1140 250 1140 S200 1060 125 1060 S50 1140 0 1140 Z" />
          <path fill="#a67aff" d="M0 0 H1000 V1085 C950 1085 940 1155 875 1155 S810 1070 750 1070 S690 1150 625 1150 S560 1070 500 1070 S440 1155 375 1155 S310 1070 250 1070 S190 1150 125 1150 S60 1070 0 1070 Z" />
          <path fill="#6831da" d="M0 0 H1000 V1070 C950 1070 940 1145 875 1145 S810 1060 750 1060 S690 1145 625 1145 S560 1060 500 1060 S440 1145 375 1145 S310 1060 250 1060 S190 1145 125 1145 S60 1060 0 1060 Z" />
        </svg>
      )}
      {/* As duas imagens partilham a mesma área para manter o olho alinhado. */}
      <div className="splash-art" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/lumio-abertura.webp" alt="" width={848} height={1264} fetchPriority="high" />
        {!reduceMotion && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/images/lumio-abertura-piscar.webp" alt="" className="splash-wink" width={848} height={1264} />
        )}
      </div>
      <span className="sr-only">A abrir o Lumio English…</span>
    </div>
  );
}
