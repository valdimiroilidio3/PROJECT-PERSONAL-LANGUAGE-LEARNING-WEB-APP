'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Award, Flame, Play } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { useGoalStreak } from '@/components/useGoalStreak';
import { Mascot } from '@/components/Mascot';
import { FadeUp, Stagger, StaggerItem } from '@/components/effects';
import { PageHeader, ProgressBar, SectionTitle } from '@/components/ui';
import { JourneyPath } from '@/components/JourneyPath';
import { SmartLearningStrip } from '@/components/SmartLearningStrip';
import { deriveAchievements, deriveAnalytics, recommendLesson } from '@/lib/analytics';
import { lessonsFor } from '@/lib/content';
import { packCompletions } from '@/lib/lesson-progress';
import { maxLessonXp } from '@/lib/scoring';
import type { LessonLevel } from '@/lib/types';

const naturalFilters: Array<{ id: LessonLevel | 'all'; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'A1', label: 'A1 · Base' },
  { id: 'A2', label: 'A2 · Elementar' },
  { id: 'B1', label: 'B1 · Intermédio' },
];

const codeFilters: Array<{ id: LessonLevel | 'all'; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'L1', label: 'Iniciação' },
  { id: 'L2', label: 'Intermédio' },
  { id: 'L3', label: 'Avançado' },
];

export default function LearnPage() {
  const { profile, language, completions, attempts, vocabulary, sessions, allCompletions, allAttempts } = useApp();
  const daily = useGoalStreak(profile, allCompletions ?? completions, allAttempts ?? attempts);
  const lessons = lessonsFor(profile.targetLanguage);
  const filters = language.kind === 'programming' ? codeFilters : naturalFilters;
  const [filter, setFilter] = useState<LessonLevel | 'all'>('all');
  useEffect(() => setFilter('all'), [profile.targetLanguage]);
  // Marca de celebração deixada pelo /lesson — lida e apagada uma única vez,
  // para a festa nunca repetir ao revisitar o percurso.
  const [celebrateId, setCelebrateId] = useState<string | null>(null);
  const [celebrateUnitId, setCelebrateUnitId] = useState<string | null>(null);
  useEffect(() => {
    try {
      const just = window.sessionStorage.getItem('lumio.justCompleted');
      const justUnit = window.sessionStorage.getItem('lumio.justCompletedUnit');
      if (just) {
        window.sessionStorage.removeItem('lumio.justCompleted');
        setCelebrateId(just);
      }
      if (justUnit) {
        window.sessionStorage.removeItem('lumio.justCompletedUnit');
        setCelebrateUnitId(justUnit);
      }
    } catch {
      /* armazenamento indisponível — percurso funciona na mesma */
    }
  }, []);
  const currentPackCompletions = useMemo(() => packCompletions(completions, lessons), [completions, lessons]);
  const recommended = recommendLesson(profile, lessons, currentPackCompletions);
  // Count only completions inside the current pack (other packs must not inflate the bar).
  const doneInPack = useMemo(() => new Set(currentPackCompletions.map((item) => item.lessonId)).size, [currentPackCompletions]);
  const percent = lessons.length > 0 ? Math.min(100, Math.round((doneInPack / lessons.length) * 100)) : 0;
  const analytics = useMemo(() => ({ ...deriveAnalytics(completions, attempts, vocabulary), streak: daily.streak, personalBestStreak: daily.best }), [completions, attempts, vocabulary, daily.streak, daily.best]);
  const goalPercent = Math.min(100, Math.floor(daily.todayMs / (daily.goalMinutes * 60_000) * 100));
  // Próxima conquista verificável — primeiro objetivo ainda por cumprir (dados reais).
  const nextAchievement = useMemo(() => {
    const reviewCount = attempts.filter((item) => item.source === 'review').length;
    return deriveAchievements(analytics, reviewCount, sessions.length).find((item) => !item.earned) ?? null;
  }, [analytics, attempts, sessions.length]);
  // Mensagem contextual do Lumi — técnica de orientação, nunca reporta sucesso/falha por engano.
  const guide = useMemo(() => {
    if (doneInPack === 0) {
      return 'Olá! Eu sou o Lumi. A tua primeira lição está pronta — são só alguns minutos.';
    }
    if (doneInPack >= lessons.length) {
      return 'Percurso completo! Revê o teu caderno para manteres tudo afiado.';
    }
    const variants = [
      `A lição “${recommended.title}” está à tua espera — ${maxLessonXp()} XP a ganhar.`,
      `Já completaste ${doneInPack} de ${lessons.length} lições. A seguir: “${recommended.title}”.`,
      `Vamos mais uma? “${recommended.title}” demora poucos minutos.`,
    ];
    return variants[new Date().getDay() % variants.length];
  }, [doneInPack, lessons.length, recommended]);

  // Preserva a posição no mapa quando o aluno volta de uma lição (recuperação de contexto).
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem('lumio.learnScrollY');
      if (saved) {
        const y = Number(saved);
        if (Number.isFinite(y) && y > 0) window.scrollTo(0, y);
        window.sessionStorage.removeItem('lumio.learnScrollY');
      }
    } catch {
      /* armazenamento indisponível — não impede a página */
    }
    return () => {
      try {
        window.sessionStorage.setItem('lumio.learnScrollY', String(window.scrollY));
      } catch {
        /* ignora */
      }
    };
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow="Percurso de aprendizagem"
        title={`Aprender ${language.label.toLowerCase()}`}
        description="Lições curtas com vocabulário, exercícios e explicações em português. Desbloqueia a seguinte ao concluir a anterior."
        action={
          <Link href={`/lesson/${recommended.id}`} className="btn-primary">
            <Play size={16} /> Continuar: {recommended.title}
          </Link>
        }
      />

      <div className="card mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Progresso do percurso</p>
          <p className="mt-1 text-2xl font-black">{doneInPack} de {lessons.length} lições</p>
        </div>
        <div className="min-w-[200px] flex-1"><ProgressBar value={doneInPack} max={lessons.length} label="Progresso do percurso" /></div>
        <p className="text-sm font-black">{percent}%</p>
        <div className="flex min-w-[180px] items-center gap-2 border-t border-line pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0" title={`Meta de hoje: ${Math.floor(daily.todayMs / 60_000)} de ${daily.goalMinutes} minutos`}>
          <Flame size={16} className="shrink-0 text-danger" aria-hidden />
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Meta de hoje</p>
            <p className="text-xs font-black">{Math.min(Math.floor(daily.todayMs / 60_000), daily.goalMinutes)}/{daily.goalMinutes} min · {goalPercent}%</p>
          </div>
        </div>
      </div>

      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrar por nível">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full px-4 py-2 text-xs font-extrabold transition ${filter === item.id ? 'bg-brand text-white' : 'border border-line bg-surface text-muted hover:text-ink'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Continuous learning journey: units → parts → lesson nodes, driven by real completion data. */}
      <JourneyPath
        lessons={lessons}
        visibleLevel={filter}
        completions={completions}
        currentId={currentPackCompletions.some((item) => item.lessonId === recommended.id) ? null : recommended.id}
        onRevealCurrent={() => setFilter('all')}
        celebrateId={celebrateId}
        celebrateUnitId={celebrateUnitId}
      />

      <div className="mt-9">
      <SmartLearningStrip />

      <FadeUp className="relative mb-7 overflow-hidden rounded-4xl border border-line shadow-card">
        <Image
          src="/images/nori-learn.jpg"
          alt="Nori com uma mochila e um livro na mão, a apontar para o caminho em direção à escola"
          width={1376}
          height={768}
          priority
          className="h-36 w-full object-cover object-[50%_45%] sm:h-48"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-panel/75 via-panel/25 to-transparent" aria-hidden />
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-center p-5 sm:p-7">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sun">O caminho é feito a caminhar</p>
          <p className="mt-1 max-w-[250px] text-lg font-black leading-snug text-white sm:max-w-xs sm:text-2xl">Uma lição de cada vez — a próxima desbloqueia-se sozinha.</p>
        </div>
      </FadeUp>

      {/* Lumi: orientação curta e contextual (nunca reporta um estado que não aconteceu). */}
      <div className="card mb-4 flex items-center gap-3 !py-3">
        <Mascot className="h-14 w-14 shrink-0" mood={doneInPack >= lessons.length ? 'celebrate' : 'wink'} />
        <p className="min-w-0 flex-1 text-xs font-semibold leading-relaxed">{guide}</p>
        {doneInPack < lessons.length ? (
          <Link href={`/lesson/${recommended.id}`} className="btn-ghost inline-flex min-h-[44px] shrink-0 items-center gap-1 !px-4 !py-2 text-[11px]">
            Ir para a lição <ArrowRight size={12} aria-hidden />
          </Link>
        ) : (
          <Link href="/review" className="btn-ghost inline-flex min-h-[44px] shrink-0 items-center gap-1 !px-4 !py-2 text-[11px]">
            Ir para revisão <ArrowRight size={12} aria-hidden />
          </Link>
        )}
      </div>

      {/* Próxima conquista verificável com dados reais */}
      {nextAchievement && (
        <div className="card mb-4 flex flex-wrap items-center gap-3 !py-3">
          <Award size={17} className="shrink-0 text-sun-ink" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-muted">Próxima conquista</p>
            <p className="text-xs font-extrabold">{nextAchievement.title} <span className="font-bold text-muted">· {nextAchievement.progress}</span></p>
          </div>
          <Link href="/progress" className="btn-ghost inline-flex min-h-[44px] shrink-0 items-center gap-1 !px-4 !py-2 text-[11px]">
            Ver progresso <ArrowRight size={12} aria-hidden />
          </Link>
        </div>
      )}

      </div>

      <section className="mt-9">
        <SectionTitle title="Como funciona" />
        <Stagger className="grid gap-3 sm:grid-cols-3">
          {[
            ['1', 'Aprende o vocabulário', 'Cada lição apresenta palavras e frases com contexto e áudio.'],
            ['2', 'Pratica de verdade', 'Escolha, tradução, ordem das palavras, escuta e leitura.'],
            ['3', 'Guarda e revê', 'As palavras novas vão para o caderno e voltam no momento certo.'],
          ].map(([number, title, text]) => (
            <StaggerItem key={number}>
            <div className="h-full rounded-3xl border border-line bg-surface p-5">
              <p className="text-sm font-black text-sun-ink">{number}</p>
              <p className="mt-1 font-extrabold">{title}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{text}</p>
            </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>
    </div>
  );
}
