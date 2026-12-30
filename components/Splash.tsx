'use client';

import { useEffect, useState } from 'react';

/** Ecrã inicial limpo, apresentado durante três segundos. */
const VISIBLE_MS = 3_000;

export function Splash() {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setLeaving(true), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, []);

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
