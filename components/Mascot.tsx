'use client';

import { useEffect, useState } from 'react';
import { useResolvedReduceMotion } from '@/lib/theme';
import { MASCOT_DEFAULT, type MascotScenario } from '@/lib/mascot-scenarios';
import { LottieGreeting } from './LottieGreeting';

export type MascotMotion = 'greet' | 'celebrate' | 'encourage';

/** O lobo usa uma imagem estática por defeito e animações curtas por evento. */
export function Mascot({ className = 'h-28 w-28', mood = 'happy', lively = false, motion, scenario }: {
  className?: string;
  mood?: 'happy' | 'wink' | 'celebrate';
  lively?: boolean;
  motion?: MascotMotion;
  scenario?: MascotScenario;
}) {
  const reduceMotion = useResolvedReduceMotion();
  const movement = motion ?? (lively ? 'greet' : undefined);
  const selected = scenario ?? (movement === 'celebrate' || mood === 'celebrate'
    ? '03-festa'
    : movement === 'encourage' ? '15-tentar-outra-vez' : MASCOT_DEFAULT);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [interrupted, setInterrupted] = useState(false);
  const [failed, setFailed] = useState(0);
  const [lottieReady, setLottieReady] = useState(false);

  useEffect(() => setInterrupted(document.visibilityState === 'hidden'), [selected, movement]);

  // WebP animado não pode ser pausado via CSS: enquanto o separador está
  // oculto, trocar pela versão estática impede trabalho decorativo em fundo.
  useEffect(() => {
    const update = () => {
      const shown = document.visibilityState !== 'hidden';
      setPageVisible(shown);
      if (!shown) setInterrupted(true);
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  // Não consumir a única reprodução atrás da splash de abertura.
  useEffect(() => {
    setVisible(false);
    const isSplashPresent = () => !!document.querySelector('[aria-label="Lumio English — a abrir"]');
    if (!isSplashPresent()) {
      setVisible(true);
      return;
    }
    const observer = new MutationObserver(() => {
      if (!isSplashPresent()) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [selected, movement]);

  useEffect(() => setFailed(0), [selected, movement, reduceMotion]);
  const animated = Boolean(movement) && visible && pageVisible && !interrupted && !reduceMotion && failed === 0;
  const isGreeting = selected === MASCOT_DEFAULT;
  const src = isGreeting
    ? `/images/lottie/nori-boas-vindas.${failed ? 'png' : 'webp'}`
    : failed >= 2
      ? '/images/mascote/01-boas-vindas-fallback.png'
      : `/images/mascote/${selected}${animated ? '' : '-static'}.webp`;

  if (isGreeting) {
    const active = animated && movement === 'greet';
    return (
      <span className={`relative inline-block ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Nori, a loba mascote do Lumio"
          className={`h-full w-full object-contain${movement ? ` nori-reaction-${movement}` : ''}${active && lottieReady ? ' opacity-0' : ''}`}
          width={256}
          height={256}
          decoding="async"
          onError={() => setFailed(1)}
        />
        <LottieGreeting active={active} onReady={setLottieReady} />
      </span>
    );
  }

  return (
    // Assets locais já otimizados; o WebP animado não passa pelo otimizador do Next.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="Nori, a loba mascote do Lumio"
      className={`${className} object-contain${movement ? ` nori-reaction-${movement}` : ''}`}
      width={256}
      height={256}
      decoding="async"
      onError={() => setFailed((previous) => previous === 0 && animated ? 1 : 2)}
    />
  );
}
