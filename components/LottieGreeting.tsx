'use client';

import { useEffect, useRef, useState } from 'react';
import type { AnimationItem } from 'lottie-web';

/** Saudação local, carregada apenas quando a mascote deve realmente animar. */
export function LottieGreeting({ active, onReady }: { active: boolean; onReady: (ready: boolean) => void }) {
  const container = useRef<HTMLSpanElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(false);
    onReady(false);
    if (!active || !container.current) return;
    const controller = new AbortController();
    let disposed = false;
    let animation: AnimationItem | undefined;

    async function start() {
      try {
        const response = await fetch('/images/lottie/nori-boas-vindas.json', { signal: controller.signal });
        if (!response.ok) throw new Error('Animação indisponível');
        const animationData = await response.json();
        const { default: lottie } = await import('lottie-web');
        if (disposed || !container.current) return;
        animation = lottie.loadAnimation({
          container: container.current,
          renderer: 'svg',
          loop: false,
          autoplay: true,
          animationData,
          rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
        });
        animation.addEventListener('DOMLoaded', () => { if (!disposed) { setReady(true); onReady(true); } });
        animation.addEventListener('data_failed', () => { if (!disposed) { setReady(false); onReady(false); } });
      } catch {
        // A imagem estática permanece visível se rede, JSON ou leitor falharem.
      }
    }
    void start();
    return () => {
      disposed = true;
      controller.abort();
      animation?.destroy();
    };
  }, [active, onReady]);

  return <span ref={container} aria-hidden="true" data-testid="lottie-greeting" className={`pointer-events-none absolute inset-0 ${ready && active ? 'opacity-100' : 'opacity-0'}`} />;
}
