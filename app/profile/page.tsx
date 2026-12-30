'use client';

import Link from 'next/link';
import { Award, BookOpen, ChevronRight, Flame, Settings, Trophy, X, Zap } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { useApp } from '@/components/AppContext';
import { useGoalStreak } from '@/components/useGoalStreak';
import { deriveAchievements, deriveAnalytics } from '@/lib/analytics';
import { deriveLeague } from '@/lib/gamification';

export default function ProfilePage() {
  const { profile, language, completions, attempts, vocabulary, sessions, allCompletions, allAttempts } = useApp();
  const daily = useGoalStreak(profile, allCompletions ?? completions, allAttempts ?? attempts);
  const xp = completions.reduce((sum, item) => sum + item.xpAwarded, 0)
    + attempts.filter((item) => item.source === 'practice' || item.source === 'review').reduce((sum, item) => sum + item.xpAwarded, 0);
  const league = deriveLeague(xp);
  const analytics = { ...deriveAnalytics(completions, attempts, vocabulary), streak: daily.streak, personalBestStreak: daily.best };
  const achievements = deriveAchievements(analytics, attempts.filter((item) => item.source === 'review').length, sessions.length);
  const earned = achievements.filter((item) => item.earned);
  const createdAt = new Date(profile.createdAt);
  const joined = Number.isNaN(createdAt.getTime()) ? null : createdAt.toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' });

  return (
    <div className="mx-auto max-w-2xl">
      <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
        <header className="relative bg-brand-soft px-4 pb-8 pt-4 text-center sm:px-6">
          <div className="flex items-center justify-between">
            <Link href="/" aria-label="Fechar perfil e voltar ao início" className="flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-surface/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><X size={23} aria-hidden /></Link>
            <p className="text-sm font-black uppercase tracking-[0.14em] text-brand-ink">O teu perfil</p>
            <Link href="/settings" aria-label="Abrir definições" className="flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-surface/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><Settings size={23} aria-hidden /></Link>
          </div>
          <div className="mx-auto mt-5 flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-4 border-surface bg-surface/70 shadow-soft sm:h-36 sm:w-36">
            <Avatar name={profile.displayName} size={112} className="h-28 w-28 sm:h-32 sm:w-32" />
          </div>
          <h1 className="mt-4 break-words text-2xl font-black tracking-tight text-ink">{profile.displayName || 'O teu Lumio'}</h1>
          {joined && <p className="mt-1 text-sm font-bold text-muted">No Lumio desde {joined}</p>}
        </header>

        <div className="space-y-8 p-5 sm:p-7">
          <section aria-labelledby="profile-overview">
            <div className="flex items-center justify-between gap-3">
              <h2 id="profile-overview" className="text-xs font-extrabold uppercase tracking-[0.14em] text-muted">Visão geral</h2>
              <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-extrabold text-brand-ink">{language.emblem} {language.label}</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-line bg-cream p-4"><Flame size={20} className="text-danger" aria-hidden /><p className="mt-2 text-xl font-black">{daily.streak} {daily.streak === 1 ? 'dia' : 'dias'}</p><p className="text-xs text-muted">Sequência global</p></div>
              <div className="rounded-2xl border border-line bg-cream p-4"><Zap size={20} className="text-sun-ink" aria-hidden /><p className="mt-2 text-xl font-black">{xp} XP</p><p className="text-xs text-muted">No idioma atual</p></div>
              <div className="rounded-2xl border border-line bg-cream p-4"><Trophy size={20} className="text-brand-ink" aria-hidden /><p className="mt-2 text-xl font-black">{league.name}</p><p className="text-xs text-muted">Liga por XP</p></div>
              <div className="rounded-2xl border border-line bg-cream p-4"><BookOpen size={20} className="text-success" aria-hidden /><p className="mt-2 text-xl font-black">{analytics.completedLessons}</p><p className="text-xs text-muted">Lições concluídas</p></div>
            </div>
          </section>

          <section aria-labelledby="profile-achievements">
            <div className="flex items-center justify-between gap-3">
              <h2 id="profile-achievements" className="text-xs font-extrabold uppercase tracking-[0.14em] text-muted">Conquistas</h2>
              <Link href="/progress#conquistas" className="inline-flex min-h-11 items-center gap-1 text-sm font-extrabold text-brand-ink hover:underline">Ver todas <ChevronRight size={16} aria-hidden /></Link>
            </div>
            {earned.length ? (
              <ul className="mt-2 grid gap-3 sm:grid-cols-2">
                {earned.slice(0, 4).map((item) => <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-line p-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sun-soft text-sun-ink"><Award size={22} aria-hidden /></span><span><span className="block text-sm font-black">{item.title}</span><span className="block text-xs text-muted">{item.description}</span></span></li>)}
              </ul>
            ) : <p className="mt-2 rounded-2xl border border-dashed border-line p-4 text-sm leading-relaxed text-muted">Ainda sem conquistas. Continua a aprender para desbloqueares a primeira.</p>}
          </section>
          <Link href="/progress" className="btn-ghost flex w-full items-center justify-center gap-2">Ver o meu progresso <ChevronRight size={16} aria-hidden /></Link>
        </div>
      </div>
    </div>
  );
}
