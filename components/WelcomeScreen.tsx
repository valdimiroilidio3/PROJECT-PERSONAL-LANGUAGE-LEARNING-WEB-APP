'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, LogIn } from 'lucide-react';
import { motion } from 'framer-motion';
import { Mascot } from '@/components/Mascot';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

/**
 * Boas-vindas do Lumio English — porta de entrada para quem ainda não tem
 * perfil concluído neste browser.
 *
 * Superfície clara da identidade Lumio, Nori em destaque, logótipo próprio e
 * dois caminhos reais: começar (onboarding) ou entrar com uma conta existente
 * (/entrar). Nenhum botão é decorativo; tudo é operável por toque, teclado e
 * leitor de ecrã. "Lumio English" é a marca do produto — nada do design é
 * copiado das referências.
 */
export function WelcomeScreen() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    document.title = 'Lumio English — começa hoje';
  }, []);

  const rise = (delay: number) =>
    reduceMotion
      ? { initial: false as const }
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0, transition: { delay, duration: 0.45, ease: 'easeOut' as const } },
        };

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-between overflow-hidden bg-cream px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] text-center">
      {/* Halo suave de marca — decorativo */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-brand-soft blur-3xl"
      />

      <div className="relative" aria-hidden>
        <span className="rounded-full border border-brand/30 bg-brand-soft px-4 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.22em] text-brand-ink">
          Aprender · Praticar · Fluir
        </span>
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center gap-5 py-6">
        <motion.div
          {...rise(0.05)}
          className="flex items-center justify-center"
        >
          <Mascot className="h-36 w-36 sm:h-44 sm:w-44" mood="happy" lively={!reduceMotion} />
        </motion.div>

        <motion.div {...rise(0.18)}>
          <h1 className="text-5xl font-black leading-none tracking-tight text-ink sm:text-6xl">
            Lumio<span className="text-brand"> English</span>
          </h1>
          <p className="mx-auto mt-4 max-w-xs text-balance text-sm leading-relaxed text-muted sm:max-w-sm sm:text-base">
            Aprende inglês, outras línguas ou programação — um pouco todos os dias. Lições curtas, prática real, revisão espaçada.
          </p>
        </motion.div>
      </div>

      <motion.div {...rise(0.32)} className="relative w-full max-w-sm space-y-3">
        <button
          type="button"
          onClick={() => router.push('/onboarding')}
          className="btn-primary w-full !py-4 text-base"
        >
          Começar <ArrowRight size={18} strokeWidth={2.4} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => router.push('/entrar')}
          className="btn-ghost w-full !py-4 text-base"
        >
          <LogIn size={18} aria-hidden /> Já tenho conta
        </button>
        <p className="pt-1 text-[11px] leading-relaxed text-muted">
          Sem registo obrigatório — o progresso fica guardado neste browser.
        </p>
      </motion.div>
    </div>
  );
}
