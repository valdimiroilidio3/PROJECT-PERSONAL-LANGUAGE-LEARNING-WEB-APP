'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { CheckCircle2, Lock, Play, Sparkles } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { FadeUp, Stagger, StaggerItem } from '@/components/effects';
import { PageHeader, ProgressBar, SectionTitle, Tag } from '@/components/ui';
import { isLessonUnlocked, recommendLesson } from '@/lib/analytics';
import { lessonsFor } from '@/lib/content';
import { levelLabel } from '@/lib/languages';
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
  const { profile, language, completions } = useApp();
  const lessons = lessonsFor(profile.targetLanguage);
  const filters = language.kind === 'programming' ? codeFilters : naturalFilters;
  const [filter, setFilter] = useState<LessonLevel | 'all'>('all');
  useEffect(() => setFilter('all'), [profile.targetLanguage]);
  const recommended = recommendLesson(profile, lessons, completions);
  const visible = filter === 'all' ? lessons : lessons.filter((lesson) => lesson.level === filter);
  const percent = lessons.length > 0 ? Math.round((completions.length / lessons.length) * 100) : 0;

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
          <p className="mt-1 text-2xl font-black">{completions.length} de {lessons.length} lições</p>
        </div>
        <div className="min-w-[200px] flex-1"><ProgressBar value={completions.length} max={lessons.length} label="Progresso do percurso" /></div>
        <p className="text-sm font-black">{percent}%</p>
      </div>

      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrar por nível">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold transition ${filter === item.id ? 'bg-ink text-white' : 'border border-line bg-white text-muted hover:text-ink'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <Stagger className="grid gap-4 md:grid-cols-2">
        {visible.map((lesson) => {
          const done = completions.some((item) => item.lessonId === lesson.id);
          const unlocked = isLessonUnlocked(lesson.id, lessons, completions);
          const isRecommended = recommended.id === lesson.id && !done;
          return (
            <StaggerItem key={lesson.id}>
            <article className={`card relative flex h-full flex-col transition ${unlocked ? 'hover:-translate-y-0.5 hover:border-ink/25' : 'opacity-70'}`}>
              {isRecommended && <span className="absolute -top-3 right-4"><Tag tone="sun"><Sparkles size={12} /> Recomendada</Tag></span>}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-muted">{levelLabel(lesson.languageId, lesson.level)} · {lesson.category}</p>
                  <h2 className="mt-1 text-xl font-black">{lesson.title}</h2>
                </div>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${done ? 'bg-success-soft text-success' : unlocked ? 'bg-sun' : 'bg-cream text-muted'}`}>
                  {done ? <CheckCircle2 size={20} /> : unlocked ? <Play size={18} fill="currentColor" /> : <Lock size={17} />}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted">{lesson.objective}</p>
              <p className="mt-4 text-xs text-muted">{lesson.exercises.length} exercícios · {lesson.vocabulary.length} palavras · {lesson.minutes} min · {lesson.xp} XP</p>
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
                {done ? <Tag tone="green">Concluída</Tag> : unlocked ? <Tag>Disponível</Tag> : <Tag>Bloqueada</Tag>}
                {unlocked ? (
                  <Link href={`/lesson/${lesson.id}`} className="btn-primary !px-4 !py-2 text-xs" aria-label={`${done ? 'Rever' : 'Começar'} lição: ${lesson.title}`}>
                    {done ? 'Rever lição' : 'Começar'}
                  </Link>
                ) : (
                  <span className="text-xs font-bold text-muted">Conclui a lição anterior</span>
                )}
              </div>
            </article>
            </StaggerItem>
          );
        })}
      </Stagger>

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
