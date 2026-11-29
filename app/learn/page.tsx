'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Flame, Play } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { FadeUp, Stagger, StaggerItem } from '@/components/effects';
import { PageHeader, ProgressBar, SectionTitle } from '@/components/ui';
import { JourneyPath } from '@/components/JourneyPath';
import { deriveAnalytics, recommendLesson } from '@/lib/analytics';
import { lessonsFor } from '@/lib/content';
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
  const { profile, language, completions, attempts, vocabulary } = useApp();
  const lessons = lessonsFor(profile.targetLanguage);
  const filters = language.kind === 'programming' ? codeFilters : naturalFilters;
  const [filter, setFilter] = useState<LessonLevel | 'all'>('all');
  useEffect(() => setFilter('all'), [profile.targetLanguage]);
  const recommended = recommendLesson(profile, lessons, completions);
  // Count only completions inside the current pack (other packs must not inflate the bar).
  const doneInPack = useMemo(() => {
    const ids = new Set(lessons.map((lesson) => lesson.id));
    return new Set(completions.map((item) => item.lessonId).filter((id) => ids.has(id))).size;
  }, [lessons, completions]);
  const percent = lessons.length > 0 ? Math.min(100, Math.round((doneInPack / lessons.length) * 100)) : 0;
  // Meta diária compacta (mesma fórmula do painel inicial): 2 XP por minuto planeado.
  const todayXp = useMemo(() => deriveAnalytics(completions, attempts, vocabulary).todayXp, [completions, attempts, vocabulary]);
  const xpGoal = profile.dailyGoalMinutes * 2;
  const goalPercent = xpGoal > 0 ? Math.min(100, Math.round((todayXp / xpGoal) * 100)) : 0;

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

      <FadeUp className="relative mb-7 overflow-hidden rounded-4xl border border-line shadow-card">
        <Image
          src="/images/nori-learn.jpg"
          alt="Nori com uma mochila e um livro na mão, a apontar para o caminho em direção à escola"
          width={1376}
          height={768}
          priority
          className="h-36 w-full object-cover object-[50%_45%] sm:h-48"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/75 via-ink/25 to-transparent" aria-hidden />
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-center p-5 sm:p-7">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sun">O caminho é feito a caminhar</p>
          <p className="mt-1 max-w-[250px] text-lg font-black leading-snug text-white sm:max-w-xs sm:text-2xl">Uma lição de cada vez — a próxima desbloqueia-se sozinha.</p>
        </div>
      </FadeUp>

      <div className="card mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Progresso do percurso</p>
          <p className="mt-1 text-2xl font-black">{doneInPack} de {lessons.length} lições</p>
        </div>
        <div className="min-w-[200px] flex-1"><ProgressBar value={doneInPack} max={lessons.length} label="Progresso do percurso" /></div>
        <p className="text-sm font-black">{percent}%</p>
        <div className="flex min-w-[180px] items-center gap-2 border-t border-line pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0" title={`Meta de hoje: ${todayXp} de ${xpGoal} XP`}>
          <Flame size={16} className="shrink-0 text-danger" aria-hidden />
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Meta de hoje</p>
            <p className="text-xs font-black">{Math.min(todayXp, xpGoal)}/{xpGoal} XP · {goalPercent}%</p>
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
            className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full px-4 py-2 text-xs font-extrabold transition ${filter === item.id ? 'bg-ink text-white' : 'border border-line bg-white text-muted hover:text-ink'}`}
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
        currentId={completions.some((item) => item.lessonId === recommended.id) ? null : recommended.id}
      />

      <section className="mt-9">
        <SectionTitle title="Como funciona" />
        <Stagger className="grid gap-3 sm:grid-cols-3">
          {[
            ['1', 'Aprende o vocabulário', 'Cada lição apresenta palavras e frases com contexto e áudio.'],
            ['2', 'Pratica de verdade', 'Escolha, tradução, ordem das palavras, escuta e leitura.'],
            ['3', 'Guarda e revê', 'As palavras novas vão para o caderno e voltam no momento certo.'],
          ].map(([number, title, text]) => (
            <StaggerItem key={number}>
            <div className="h-full rounded-3xl border border-line bg-white p-5">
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
