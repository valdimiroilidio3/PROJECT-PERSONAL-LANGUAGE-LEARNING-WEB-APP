'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Flame,
  GraduationCap,
  MessageCircle,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Mascot } from '@/components/Mascot';
import { useGoalStreak } from '@/components/useGoalStreak';
import { useInstall } from '@/components/pwa/InstallProvider';
import { JourneyUnits } from '@/components/JourneyUnits';
import { HomeJourney } from '@/components/HomeJourney';
import { useApp } from '@/components/AppContext';
import { EmptyState, ProgressBar, SectionTitle, StatTile, Tag } from '@/components/ui';
import { FadeUp } from '@/components/effects';
import { dateKey, deriveAnalytics, recommendLesson } from '@/lib/analytics';
import { getNextStep } from '@/lib/recommendations';
import { lessonsFor, scenariosFor } from '@/lib/content';
import { examsFor, examAttemptStats } from '@/lib/exams';
import { isOverdue } from '@/lib/srs';
import { deriveDailyQuests, deriveHabitGarden, deriveLeague, deriveMonthlyChallenge, deriveWeeklyChallenges } from '@/lib/gamification';

export default function DashboardPage() {
  const { profile, language, completions, attempts, vocabulary, allCompletions, allAttempts } = useApp();
  const daily = useGoalStreak(profile, allCompletions ?? completions, allAttempts ?? attempts);
  const { installed } = useInstall();
  const lessons = useMemo(() => lessonsFor(profile.targetLanguage), [profile.targetLanguage]);
  const scenarios = useMemo(() => scenariosFor(profile.targetLanguage), [profile.targetLanguage]);
  const analytics = useMemo(() => ({ ...deriveAnalytics(completions, attempts, vocabulary), streak: daily.streak, personalBestStreak: daily.best }), [completions, attempts, vocabulary, daily.streak, daily.best]);
  const recommended = useMemo(() => recommendLesson(profile, lessons, completions), [profile, completions, lessons]);
  const nextStep = useMemo(
    () => getNextStep({ analytics, profile, lessons, completions, attempts, vocabulary }),
    [analytics, profile, completions, attempts, vocabulary, lessons],
  );
  const quests = useMemo(
    () => deriveDailyQuests({ analytics, profile, completions, attempts, vocabulary }),
    [analytics, profile, completions, attempts, vocabulary],
  );
  const league = useMemo(() => deriveLeague(analytics.totalXp), [analytics.totalXp]);
  const weekly = useMemo(
    () => deriveWeeklyChallenges({ analytics, profile, completions, attempts, vocabulary }),
    [analytics, profile, completions, attempts, vocabulary],
  );
  const garden = useMemo(
    () => deriveHabitGarden({ completions, attempts }),
    [completions, attempts],
  );
  const monthly = useMemo(
    () => deriveMonthlyChallenge({ analytics, profile, completions, attempts, vocabulary }),
    [analytics, profile, completions, attempts, vocabulary],
  );
  const examStats = useMemo(
    () => examsFor(profile.targetLanguage).map((exam) => examAttemptStats(exam, attempts)),
    [profile.targetLanguage, attempts],
  );
  const lastReviewAt = useMemo(
    () => vocabulary.reduce<string | null>((latest, item) => (item.lastReviewedAt && (!latest || item.lastReviewedAt > latest) ? item.lastReviewedAt : latest), null),
    [vocabulary],
  );
  const overdue = vocabulary.filter((item) => isOverdue(item));
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 19 ? 'Boa tarde' : 'Boa noite';
  // Um pacote sem cenários de prática não pode rebentar o painel inteiro.
  const challenge = scenarios.length > 0 ? scenarios[new Date().getDate() % scenarios.length] : undefined;
  const challengeDone = Boolean(challenge) && attempts.some(
    (attempt) => attempt.source === 'practice' && attempt.lessonId === challenge?.id && dateKey(attempt.timestamp) === dateKey(new Date()),
  );
  const recentMistakes = attempts
    .filter((attempt) => !attempt.correct && attempt.source === 'lesson')
    .slice(-2)
    .reverse()
    .map((attempt) => {
      const exercise = lessons.flatMap((lesson) => lesson.exercises).find((item) => item.id === attempt.exerciseId);
      return {
        prompt: exercise ? ('question' in exercise ? exercise.question : exercise.prompt) : 'Exercício de uma lição anterior',
        correctAnswer: attempt.correctAnswer,
        explanation: exercise?.explanation ?? 'Revê este ponto na lição correspondente.',
        date: attempt.timestamp,
      };
    });

  return (
    <div>
      <HomeJourney lessons={lessons} completions={completions} currentId={recommended.id} />
      <section aria-label="Boas-vindas ao teu espaço" className="relative isolate overflow-hidden bg-[#21163f] px-6 py-8 text-white sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-violet-500/30 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-fuchsia-400/10 blur-3xl" aria-hidden />
        <div className="relative mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-6">
          <div className="min-w-0 flex-1 basis-64">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-violet-100">
              <Sparkles size={13} aria-hidden /> O teu espaço de aprendizagem
            </p>
            <p className="mt-6 text-sm font-bold text-violet-200">{greeting}{profile.displayName ? `, ${profile.displayName.split(' ')[0]}` : ''}!</p>
            <h2 className="mt-2 max-w-xl text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              O teu {language.label.toLowerCase()} cresce <span className="text-[#d2c1ff]">um dia de cada vez.</span>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-violet-100/80">Pequenos passos fazem grandes progressos. Continua de onde paraste.</p>
            <Link href={`/lesson/${recommended.id}`} className="btn-primary mt-6">
              Continuar a aprender <ArrowRight size={16} />
            </Link>
            {!installed && <Link href="/settings#install-heading" className="ml-0 mt-3 inline-flex text-xs font-bold text-violet-100 underline underline-offset-4 sm:ml-4">Instalar no dispositivo</Link>}
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 border-t border-white/15 pt-5 text-xs font-bold text-violet-100">
              <span className="inline-flex items-center gap-1.5"><Flame size={15} className="text-orange-300" aria-hidden /> {daily.streak} {daily.streak === 1 ? 'dia' : 'dias'} de sequência</span>
              <span className="inline-flex items-center gap-1.5"><Trophy size={15} className="text-yellow-300" aria-hidden /> {analytics.totalXp} XP</span>
              <span>{language.label}</span>
            </div>
          </div>
          <motion.div className="hidden shrink-0 rounded-full border border-white/10 bg-white/5 p-5 sm:block" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <Mascot className="h-36 w-36 lg:h-44 lg:w-44" mood="wink" scenario="52-voltar-estudar" lively />
          </motion.div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-5xl space-y-8 px-4 pt-8 sm:px-6">
      <FadeUp>
      <section aria-label="Objetivo e revisão de hoje" className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-4xl border border-line bg-surface p-6 shadow-card transition-shadow hover:shadow-lg">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-muted">O teu objetivo de hoje</p>
              <p className="mt-1 text-lg font-black">{Math.min(daily.goalMinutes, Math.floor(daily.todayMs / 60_000))} de {daily.goalMinutes} min</p>
            </div>
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${daily.completedToday ? 'bg-success-soft text-success' : 'bg-sun-soft text-sun-ink'}`} aria-hidden>
              {daily.completedToday ? <CheckCircle2 size={22} /> : <Flame size={22} />}
            </span>
          </div>
          <div className="mt-3"><ProgressBar value={daily.todayMs / 60_000} max={daily.goalMinutes} label="Meta diária de estudo em minutos" /></div>
          <p className="mt-2 text-xs font-bold text-muted">
            {daily.completedToday
              ? 'Meta de hoje concluída — excelente trabalho!'
              : `Faltam ${Math.ceil(Math.max(0, daily.goalMinutes * 60_000 - daily.todayMs) / 60_000)} min para a meta.`}
            {' '}{daily.freezeAvailable ? 'Congelador disponível esta semana.' : 'Congelador usado esta semana.'}
          </p>
          <p className="mt-1 text-xs text-muted">O congelador protege automaticamente um dia falhado por semana, de segunda a domingo.</p>
          <Link href={`/lesson/${recommended.id}`} className="btn-primary mt-3 w-full">Continuar a aprender <ArrowRight size={16} /></Link>
        </article>

        <article className="rounded-4xl border border-line bg-surface p-6 shadow-card transition-shadow hover:shadow-lg">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-muted">Revisão de vocabulário</p>
              <p className="mt-1 text-lg font-black">
                {vocabulary.length === 0
                  ? 'O teu caderno está vazio'
                  : overdue.length > 0
                    ? `${overdue.length} ${overdue.length === 1 ? 'palavra' : 'palavras'} à espera`
                    : 'Tudo em dia'}
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-lilac text-ink" aria-hidden><Sparkles size={20} /></span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {vocabulary.length === 0
              ? 'Conclui uma lição e as palavras entram sozinhas no caderno para revisão espaçada.'
              : overdue.length > 0
                ? `Revê antes que esmoreçam — a sessão usa os teus intervalos reais de memória.`
                : 'Nenhuma palavra vencida. Volta amanhã ou adiciona novas palavras ao caderno.'}
          </p>
          <p className="mt-2 text-xs text-muted">
            {lastReviewAt
              ? `Última revisão: ${new Date(lastReviewAt).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}`
              : 'Ainda sem revisões registadas.'}
          </p>
          <Link href={vocabulary.length === 0 ? '/learn' : '/review'} className="btn-ghost mt-2 w-full">
            {vocabulary.length === 0 ? 'Começar o percurso' : 'Ir para revisão'} <ArrowRight size={16} />
          </Link>
        </article>
      </section>
      </FadeUp>

      <FadeUp delay={0.05}>
      <section aria-labelledby="percurso">
        <SectionTitle
          title="O teu percurso"
          action={<Link href="/learn" className="text-xs font-extrabold text-muted hover:text-ink">Ver mapa completo →</Link>}
        />
        <JourneyUnits lessons={lessons} completions={completions} />
      </section>
      </FadeUp>

      <section className="rounded-4xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-muted">O teu próximo passo</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight">{nextStep.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">{nextStep.description}</p>
            <p className="mt-3 text-xs text-muted">Regra aplicada: {nextStep.reason}</p>
          </div>
          <Link href={nextStep.href} className="btn-primary">
            {nextStep.cta} <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="card">
          <SectionTitle title="Desafio de hoje" />
          {challenge ? (
            <>
              <p className="text-sm font-extrabold">{challenge.title}</p>
              <p className="mt-1 text-xs text-muted">{challenge.description}</p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <Tag tone={challengeDone ? 'green' : 'sun'}>{challengeDone ? 'Concluído hoje' : 'Por fazer'}</Tag>
                <Link href={`/practice?scenario=${challenge.id}`} className="btn-primary !px-4 !py-2 text-xs">
                  {challengeDone ? 'Repetir' : 'Começar'} <ArrowRight size={14} />
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-extrabold">Sem cenários para este pacote</p>
              <p className="mt-1 text-xs text-muted">Este pacote pratica com exercícios e projetos. As lições já te esperam no percurso.</p>
              <Link href="/learn" className="btn-primary mt-4 !px-4 !py-2 text-xs">Ir para o percurso <ArrowRight size={14} /></Link>
            </>
          )}
        </section>

        <section className="card">
          <SectionTitle
            title="Simulados"
            action={<Link href="/exames" className="text-xs font-extrabold text-muted hover:text-ink">Ver tudo →</Link>}
          />
          {examStats.length === 0 ? (
            <p className="text-xs leading-relaxed text-muted">Os simulados existem para as línguas naturais. No teu pacote praticas com exercícios e projetos guiados.</p>
          ) : (
            <div className="space-y-2">
              {examStats.map((stats) => (
                <div key={stats.examId} className="flex items-center justify-between gap-3 rounded-2xl border border-line p-3">
                  <p className="flex items-center gap-2 text-sm font-extrabold"><GraduationCap size={15} className="text-sun-ink" aria-hidden /> Simulado {stats.level}</p>
                  {stats.attempts > 0 ? (
                    <Tag tone={stats.passed ? 'green' : 'sun'}>{stats.passed ? 'Aprovado' : `${stats.bestPercent}%`}</Tag>
                  ) : (
                    <Tag tone="sun">Por fazer</Tag>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section aria-label="Atalhos rápidos" className="flex flex-wrap gap-2">
        <Link href="/tutor" className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs font-extrabold text-muted transition hover:border-brand/40 hover:text-brand-ink">
          <MessageCircle size={14} aria-hidden /> Tutor por voz
        </Link>
        <Link href="/practice" className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs font-extrabold text-muted transition hover:border-brand/40 hover:text-brand-ink">
          <Volume2 size={14} aria-hidden /> Cenário de prática
        </Link>
        <Link href="/exames" className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs font-extrabold text-muted transition hover:border-brand/40 hover:text-brand-ink">
          <GraduationCap size={14} aria-hidden /> Simulados
        </Link>
      </section>

      {/* Resumo compacto — sem repetir o que o hero já mostra (sequência e XP total vivem nos chips do cabeçalho) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Resumo de progresso">
        {[
          { label: 'Estudo', value: `${analytics.studyMinutes} min`, hint: 'Tempo guardado nas sessões', delay: 0, icon: <Clock3 size={17} className="text-muted" /> },
          { label: 'Lições', value: analytics.completedLessons, hint: `de ${lessons.length} disponíveis`, delay: 1, icon: <CheckCircle2 size={17} className="text-success" /> },
          { label: 'Precisão', value: `${analytics.accuracy}%`, hint: `${analytics.totalAttempts} respostas`, delay: 2, icon: <CheckCircle2 size={17} className="text-success" /> },
          { label: 'Palavras', value: vocabulary.length, hint: `${overdue.length} para revisar`, delay: 3, icon: <BookOpen size={17} className="text-muted" /> },
        ].map((tile) => (
          <FadeUp key={tile.label} delay={tile.delay * 0.05} className="h-full">
            <StatTile label={tile.label} value={tile.value} hint={tile.hint} icon={tile.icon} />
          </FadeUp>
        ))}
      </section>

      <section>
        <SectionTitle title="Missões de hoje" action={<span className="text-xs font-bold text-muted">{quests.filter((quest) => quest.completed).length} de {quests.length} concluídas</span>} />
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          {quests.map((quest) => (
            <Link
              key={quest.id}
              href={quest.href}
              className={`card flex flex-col gap-3 transition hover:-translate-y-0.5 hover:border-ink/25 ${quest.completed ? 'border-success/40 bg-success-soft' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-extrabold">{quest.title}</p>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${quest.completed ? 'bg-[#1F5D3A] text-white' : 'bg-cream text-muted'}`}>
                  {quest.completed ? <CheckCircle2 size={16} /> : `${quest.progress}`}
                </span>
              </div>
              <p className="flex-1 text-xs leading-relaxed text-muted">{quest.description}</p>
              <ProgressBar value={quest.progress} max={quest.target} color={quest.completed ? 'bg-success' : 'bg-sun'} label={`Missão: ${quest.title}`} />
              <p className="text-[11px] font-extrabold text-muted">{quest.progress} / {quest.target} {quest.unit}</p>
            </Link>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted">
          As duas últimas missões mudam todos os dias. Todo o progresso vem apenas de atividade guardada neste browser.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="flex items-center gap-4 rounded-4xl border border-line bg-surface p-5 shadow-card">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-sun-soft text-3xl" aria-hidden>{league.emblem}</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-extrabold uppercase tracking-wider text-muted">A tua liga</p>
            <p className="mt-1 text-2xl font-black">{league.name}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              {league.next
                ? `${league.next.minXp - analytics.totalXp} XP até ${league.next.name}.`
                : 'Topo da escala pessoal. Continua a praticar para manter o ritmo.'}
            </p>
            <div className="mt-3"><ProgressBar value={league.progress} max={league.target} label="Progresso na liga pessoal" /></div>
          </div>
          <Image
            src="/images/nori-league.jpg"
            alt="Nori no pódio com o troféu ao alto"
            width={1024}
            height={1024}
            className="hidden h-28 w-28 shrink-0 rounded-3xl border border-line object-cover sm:block"
          />
        </div>
        <div className="rounded-4xl border border-line bg-surface p-5 shadow-card">
          <p className="text-xs font-extrabold uppercase tracking-wider text-muted">Como funcionam as ligas</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Não há rivais inventados: a liga sobe apenas com o XP que ganhaste nas lições, prática e revisões guardadas neste browser.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-extrabold">
            <Tag>🥉 Bronze · 0 XP</Tag><Tag>🥈 Prata · 100 XP</Tag><Tag>🥇 Ouro · 300 XP</Tag><Tag>💎 Safira · 700 XP</Tag><Tag>👑 Diamante · 1500 XP</Tag>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden rounded-4xl bg-panel text-white shadow-card">
        <div className="absolute -left-10 -bottom-12 h-44 w-44 rounded-full bg-sun/15 blur-2xl" aria-hidden />
        <div className="relative flex flex-wrap items-center gap-5 p-5 sm:p-6">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl bg-sun text-onsun" aria-hidden>
            <Trophy size={30} />
          </span>
          <div className="min-w-[220px] flex-1">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sun">Desafio do mês · {monthly.monthLabel}</p>
            <h2 className="mt-1 text-2xl font-black">{monthly.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-white/70">{monthly.description}</p>
            <div className="mt-3 max-w-md"><ProgressBar value={monthly.progress} max={monthly.target} label="Desafio do mês" /></div>
            <p className="mt-2 text-[11px] font-extrabold text-white/60">{monthly.progress} / {monthly.target} {monthly.unit}{monthly.completed ? ' · concluído' : ''}</p>
          </div>
          <Link href={monthly.href} className="btn-primary shrink-0">
            {monthly.completed ? 'Repetir' : 'Começar'} <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="card min-w-0">
          <SectionTitle
            title="Desafios da semana"
            action={<span className="text-xs font-bold text-muted">{weekly.window.label}</span>}
          />
          <div className="space-y-3">
            {weekly.challenges.slice(0, 4).map((challenge) => (
              <Link
                key={challenge.id}
                href={challenge.href}
                className="flex flex-col gap-2 rounded-2xl border border-line p-3 transition hover:border-ink/30"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-extrabold">{challenge.title}</p>
                  <Tag tone={challenge.completed ? 'green' : 'sun'}>
                    {challenge.completed ? 'Feito' : `${challenge.progress} / ${challenge.target}`}
                  </Tag>
                </div>
                <p className="text-xs leading-relaxed text-muted">{challenge.description}</p>
                <ProgressBar value={challenge.progress} max={challenge.target} color={challenge.completed ? 'bg-success' : 'bg-sun'} label={`Desafio: ${challenge.title}`} />
              </Link>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-muted">
            A semana começa à segunda-feira. Quatro desafios de cada vez; dois alternam semanalmente. Não há penalização por dias sem atividade.
          </p>
        </div>

        <div className="card min-w-0">
          <div className="flex items-start justify-between gap-3">
            <SectionTitle title="Jardim de hábitos" />
            <Image
              src="/images/nori-garden.jpg"
              alt="Nori a regar plantas que nascem de livros abertos"
              width={1024}
              height={1024}
              className="-mt-2 h-20 w-20 shrink-0 rounded-2xl border border-line object-cover"
            />
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5" aria-label="Atividade dos últimos 28 dias">
            {garden.days.map((day) => {
              const dateLabel = new Date(`${day.key}T12:00:00`).toLocaleDateString('pt-PT', {
                day: 'numeric',
                month: 'short',
              });
              return (
                <div
                  key={day.key}
                  title={`${dateLabel}: ${day.active ? `${day.xp} XP · ${day.minutes} min` : 'sem atividade guardada'}`}
                  aria-label={`${dateLabel}: ${day.active ? `${day.xp} XP` : 'sem atividade'}`}
                  className={`flex h-9 items-center justify-center rounded-xl text-[10px] font-black ${
                    day.active
                      ? day.isToday
                        ? 'bg-brand text-white'
                        : 'bg-success-soft text-success'
                      : 'bg-line text-muted'
                  }`}
                >
                  {day.label}
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted">
            <span><strong className="text-ink">{garden.activeDays}</strong> dias com atividade</span>
            <span><strong className="text-ink">{garden.totalXp}</strong> XP no período</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Cada quadrado é um dia real guardado neste browser. Dias vazios não apagam XP, liga nem conquistas.
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <SectionTitle title="Esta semana" />
          <div className="card">
            <div className="flex h-32 items-end justify-between gap-2">
              {analytics.week.map((day) => (
                <div key={day.key} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[10px] font-bold text-muted">{day.xp || ''}</span>
                  <div className={`w-full rounded-t-xl transition-all ${day.xp > 0 ? 'bg-sun' : 'bg-line'}`} style={{ height: `${Math.max(6, Math.min(100, day.xp * 4))}%` }} />
                  <span className="text-[11px] font-bold text-muted">{day.label}</span>
                </div>
              ))}
            </div>
            <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
              {analytics.studyMinutes} minutos estudados · {analytics.totalAttempts} exercícios respondidos · melhor dia: {analytics.personalBestXp} XP
            </p>
          </div>
        </section>

        <section>
          <SectionTitle title="Erros recentes" />
          {recentMistakes.length === 0 ? (
            <EmptyState title="Ainda sem erros registados" description="Quando errares um exercício, guardamos a resposta correta aqui para poderes rever." />
          ) : (
            <div className="space-y-3">
              {recentMistakes.map((mistake) => (
                <div key={mistake.prompt + mistake.date} className="card !p-4">
                  <p className="text-xs text-muted">{mistake.prompt}</p>
                  <p className="mt-1 text-sm font-bold text-success">{mistake.correctAnswer}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{mistake.explanation}</p>
                </div>
              ))}
              <Link href="/review" className="inline-flex items-center gap-1 text-xs font-extrabold hover:underline">Rever vocabulário <ArrowRight size={13} /></Link>
            </div>
          )}
        </section>
      </div>

      {analytics.totalAttempts === 0 && (
        <p className="flex items-center gap-2 rounded-2xl bg-cream px-4 py-3 text-xs text-muted">
          <Clock3 size={14} /> As estatísticas aparecem à medida que estudas. Nada aqui é inventado.
        </p>
      )}
      </div>
    </div>
  );
}
