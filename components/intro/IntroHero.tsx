'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpenCheck, GraduationCap, Headphones, Languages, MessageCircle, Sparkles } from 'lucide-react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Mascot } from '@/components/Mascot';
import {
  introBackground,
  introChip,
  introCta,
  introLede,
  introNori,
  introStageExit,
  introWord,
} from '@/lib/motion';
import { useResolvedReduceMotion as useReducedMotion } from '@/lib/theme';

/**
 * FASE 8 — Palco da introdução cinematográfica do Lumio (passo "welcome" do
 * onboarding — a primeira página real de quem abre a app pela primeira vez).
 *
 * Sequência: fundo → Nori (spring) → palavras do título (cascata curta) →
 * texto secundário → CTA. Delays máximos ~0,9s: a aprendizagem nunca espera
 * pela animação. Tudo respeita prefers-reduced-motion (entradas simples).
 *
 * Nori reutiliza o SVG original (`components/Mascot.tsx`, `lively`) — sem
 * nova identidade. A saída é curta e coerente com o passo seguinte.
 */

const TITLE_WORDS: Array<{ text: string; sun?: boolean }> = [
  { text: 'Vamos' },
  { text: 'aprender' },
  { text: 'uma' },
  { text: 'nova', sun: true },
  { text: 'língua?', sun: true },
];
const TITLE_LABEL = TITLE_WORDS.map((word) => word.text).join(' ');

const FLOAT_CHIPS = [
  { icon: Languages, label: 'Hola', className: 'flex left-[6%] top-[12%] xl:left-[10%]', motion: 'intro-chip-float-slow' },
  { icon: MessageCircle, label: 'Hello', className: 'flex right-[7%] top-[16%] xl:right-[12%]', motion: 'intro-chip-float-late' },
  { icon: Headphones, label: 'Bonjour', className: 'left-[9%] top-[42%] hidden sm:flex xl:left-[14%]', motion: 'intro-chip-float' },
  { icon: BookOpenCheck, label: 'Hallo', className: 'right-[9%] top-[40%] hidden sm:flex xl:right-[14%]', motion: 'intro-chip-float-slow' },
  { icon: Sparkles, label: 'Ciao', className: 'left-[14%] bottom-[13%] hidden md:flex', motion: 'intro-chip-float-late' },
  { icon: GraduationCap, label: 'Hej', className: 'right-[14%] bottom-[13%] hidden md:flex', motion: 'intro-chip-float' },
] as const;

export function IntroHero({ onBegin }: { onBegin: () => void }) {
  const reduceMotion = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const onBeginRef = useRef(onBegin);
  onBeginRef.current = onBegin;
  const exitDoneRef = useRef(false);

  // Parallax discreto apenas por pointer fino; em touch/teclado fica estático.
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const springX = useSpring(pointerX, { stiffness: 55, damping: 18, mass: 0.6 });
  const springY = useSpring(pointerY, { stiffness: 55, damping: 18, mass: 0.6 });
  const blobX = useTransform(springX, (value) => value * 16);
  const blobY = useTransform(springY, (value) => value * 12);
  const chipX = useTransform(springX, (value) => value * 30);
  const chipY = useTransform(springY, (value) => value * 22);

  const finishExit = () => {
    if (exitDoneRef.current) return;
    exitDoneRef.current = true;
    onBeginRef.current();
  };

  const begin = () => {
    if (leaving) return;
    if (reduceMotion) {
      finishExit();
      return;
    }
    setLeaving(true);
  };

  // Rede de segurança: se a animação de saída for interrompida (reload, BFCache,
  // troca de rota), avança na mesma — o fluxo nunca fica preso na introdução.
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(finishExit, 480);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  const initial = reduceMotion ? false : 'hidden';

  return (
    <motion.section
      aria-labelledby="intro-title"
      initial={initial}
      animate={leaving ? 'exit' : 'show'}
      variants={{
        hidden: {},
        show: {},
        exit: introStageExit,
      }}
      onAnimationComplete={(definition) => {
        if (definition === 'exit') finishExit();
      }}
      onMouseMove={reduceMotion ? undefined : (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
        pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
      }}
      onMouseLeave={reduceMotion ? undefined : () => {
        pointerX.set(0);
        pointerY.set(0);
      }}
      className="relative isolate mx-auto flex min-h-[64vh] w-full max-w-3xl flex-col items-center justify-center overflow-hidden rounded-4xl border border-white/10 px-5 py-8 text-center shadow-card sm:min-h-[68vh] sm:px-10 sm:py-10 lg:min-h-[74vh]"
    >
      {/* ---------- Fundo com profundidade (decorativo) ---------- */}
      <motion.div
        aria-hidden
        variants={introBackground}
        initial={initial}
        animate="show"
        style={{ x: blobX, y: blobY }}
        className="absolute inset-0 -z-10"
      >
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(120% 90% at 50% -10%, #4A3573 0%, rgba(74,53,115,0) 55%), radial-gradient(90% 70% at 50% 118%, #1D3A2A 0%, rgba(29,58,42,0) 58%), linear-gradient(168deg, #332347 0%, #251A31 58%, #1F1626 100%)',
          }}
        />
        {/* Grelha de pontos subtil — profundidade sem competir com o texto. */}
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage: 'radial-gradient(rgba(247,245,239,0.055) 1px, transparent 1.4px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="intro-drift-a absolute -left-24 top-[-15%] h-72 w-72 rounded-full bg-brand/45 blur-3xl" />
        <div className="intro-drift-b absolute -right-24 top-[28%] h-80 w-80 rounded-full bg-lilac/35 blur-3xl" />
        <div className="intro-drift-c absolute bottom-[-18%] left-[18%] h-72 w-72 rounded-full bg-sun/20 blur-3xl" />
      </motion.div>

      {/* ---------- Chips flutuantes de aprendizagem (decorativos) ---------- */}
      <motion.div
        aria-hidden
        style={{ x: chipX, y: chipY }}
        className="pointer-events-none absolute inset-0 -z-[5]"
        initial={initial}
        animate="show"
      >
        {FLOAT_CHIPS.map((chip, index) => {
          const Icon = chip.icon;
          return (
            <motion.span
              key={chip.label}
              custom={index}
              variants={introChip}
              className={`absolute items-center gap-1.5 rounded-2xl border border-white/12 bg-white/[0.07] px-3 py-2 text-[11px] font-extrabold text-onpanel/85 backdrop-blur-sm ${chip.className} ${reduceMotion ? '' : chip.motion}`}
            >
              <Icon size={13} strokeWidth={2.4} className="text-sun/90" />
              {chip.label}
            </motion.span>
          );
        })}
      </motion.div>

      {/* ---------- Nori ---------- */}
      <motion.div
        variants={introNori}
        initial={initial}
        animate="show"
        className="relative"
      >
        <Mascot className="h-32 w-32 sm:h-44 sm:w-44 lg:h-48 lg:w-48" mood="happy" lively={!reduceMotion} />
      </motion.div>

      {/* ---------- Título (entrada por palavras) ---------- */}
      <h1
        id="intro-title"
        aria-label={TITLE_LABEL}
        className="relative mt-5 text-balance text-3xl font-black leading-[1.12] tracking-tight text-onpanel sm:mt-7 sm:text-5xl"
      >
        {TITLE_WORDS.map((word, index) => (
          <span aria-hidden key={`${word.text}-${index}`} className="inline-block whitespace-pre">
            <motion.span
              custom={index}
              variants={introWord}
              initial={initial}
              animate="show"
              className={`inline-block ${word.sun ? 'text-sun' : ''}`}
            >
              {word.text}
              {index < TITLE_WORDS.length - 1 ? ' ' : ''}
            </motion.span>
          </span>
        ))}
      </h1>

      {/* ---------- Texto secundário ---------- */}
      <motion.p
        variants={introLede}
        initial={initial}
        animate="show"
        className="relative mt-3 max-w-xs text-sm leading-relaxed text-onpanel/70 sm:mt-4 sm:text-base"
      >
        Um pouco de prática todos os dias pode transformar a forma como comunicas.
      </motion.p>

      {/* ---------- CTA ---------- */}
      <motion.div variants={introCta} custom={0} initial={initial} animate="show" className="relative mt-6 sm:mt-8">
        <button
          type="button"
          onClick={begin}
          disabled={leaving}
          aria-busy={leaving}
          className="btn-reward !px-8 !py-4 text-base disabled:opacity-70"
        >
          {leaving ? 'A começar…' : 'Vamos começar'} {!leaving && <ArrowRight size={19} strokeWidth={2.6} />}
        </button>
      </motion.div>
    </motion.section>
  );
}
