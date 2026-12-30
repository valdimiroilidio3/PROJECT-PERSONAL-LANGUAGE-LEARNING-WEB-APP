'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  RefreshCw,
  Flame,
  GraduationCap,
  Home,
  MessageCircle,
  Route,
  Sparkles,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import { deriveLeague } from '@/lib/gamification';
import { languages } from '@/lib/languages';
import type { LanguageId } from '@/lib/types';
import { useResolvedReduceMotion } from '@/lib/theme';
import { useApp } from './AppContext';
import { Mascot } from './Mascot';
import { Avatar } from './Avatar';
import { Splash } from './Splash';
import { WelcomeScreen } from './WelcomeScreen';
import { PwaManager } from './pwa/PwaManager';
import { useGoalStreak } from './useGoalStreak';
import { DailyReminderManager } from './DailyReminder';
import { MobileMoreMenu } from './MobileMoreMenu';

const navigation = [
  { href: '/', label: 'Início', icon: Home },
  { href: '/learn', label: 'Aprender', icon: Route },
  { href: '/practice', label: 'Praticar', icon: Volume2 },
  { href: '/tutor', label: 'Tutor', icon: MessageCircle },
  { href: '/vocabulary', label: 'Vocabulário', icon: BookOpen },
  { href: '/review', label: 'Revisão', icon: Sparkles },
  { href: '/exames', label: 'Simulados', icon: GraduationCap },
  { href: '/progress', label: 'Progresso', icon: BarChart3 },
];

const bottomNavigation = [navigation[0], navigation[1], navigation[5], navigation[4], navigation[7]];

const routeTitles: Array<{ prefix: string; title: string }> = [
  { prefix: '/learn', title: 'Aprender — Lumio' },
  { prefix: '/practice', title: 'Praticar — Lumio' },
  { prefix: '/tutor', title: 'Tutor — Lumio' },
  { prefix: '/vocabulary', title: 'Vocabulário — Lumio' },
  { prefix: '/review', title: 'Revisão — Lumio' },
  { prefix: '/exames', title: 'Simulados — Lumio' },
  { prefix: '/progress', title: 'Progresso — Lumio' },
  { prefix: '/profile', title: 'Perfil — Lumio' },
  { prefix: '/settings', title: 'Definições — Lumio' },
  { prefix: '/mistakes', title: 'Erros — Lumio' },
  { prefix: '/onboarding', title: 'Começar — Lumio' },
  { prefix: '/welcome', title: 'Lumio English — começa hoje' },
  { prefix: '/entrar', title: 'Entrar — Lumio' },
  { prefix: '/lesson/', title: 'Lição — Lumio' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const reduceMotion = useResolvedReduceMotion();
  const { ready, profile, completions, attempts, error, dismissError, updateProfile, storageIssue, memoryFallback, continueInMemory, allCompletions, allAttempts } = useApp();
  // Configuração SEMPRE primeiro: sem perfil concluído, nenhuma página interior
  // é mostrada — o aluno é encaminhado para o onboarding. /onboarding e /entrar
  // continuam acessíveis (a primeira é o destino; a segunda permite recuperar
  // a conta e restaurar o perfil sincronizado).
  const showStorageIssue = ready && storageIssue && !memoryFallback;
  // Portas de entrada para utilizadores sem perfil concluído: /welcome (boas-vindas),
  // onboarding e entrar. A raiz redireciona para /welcome — a app nunca mostra
  // conteúdo de marketing/boas-vindas no lugar do estado real da app.
  const entryPaths = new Set(['/welcome', '/onboarding', '/entrar']);
  const isEntryPath = entryPaths.has(pathname);
  const entryMode = ready && !showStorageIssue && !profile.onboarded && isEntryPath;
  const needsSetup = ready && !showStorageIssue && !profile.onboarded && !entryMode;
  // Quem já concluiu o onboarding não fica preso nas telas de entrada.
  const onboardedAtWelcome = ready && !showStorageIssue && profile.onboarded && pathname === '/welcome';
  // Modo focado durante uma lição (/lesson/*): sem navegação que provoque
  // toques acidentais nem distravações — o caminho de saída é o botão da
  // própria lição (e o header mantém XP/dias). A sessão é guardada a cada
  // resposta, por isso sair a meio nunca perde o que já foi confirmado.
  const focusedLesson = pathname.startsWith('/lesson/');
  const xp = completions.reduce((sum, item) => sum + item.xpAwarded, 0)
    + attempts.filter((item) => item.source === 'practice' || item.source === 'review').reduce((sum, item) => sum + item.xpAwarded, 0);
  const streakDays = useGoalStreak(profile, allCompletions ?? completions, allAttempts ?? attempts).streak;
  const league = deriveLeague(xp);

  // Per-route <title>: client pages can not export metadata, so keep it in sync here.
  useEffect(() => {
    const match = routeTitles.find((item) => pathname.startsWith(item.prefix));
    document.title = match ? match.title : 'Lumio — Aprende todos os dias';
  }, [pathname]);

  useEffect(() => {
    if (needsSetup) router.replace('/welcome');
    if (onboardedAtWelcome) router.replace('/');
  }, [needsSetup, onboardedAtWelcome, router]);

  // Entrada sem perfil concluído: ecrã completo, sem navegação da app —
  // boas-vindas (/welcome) ou os fluxos /onboarding e /entrar. A raiz mostra o
  // dashboard ou redireciona para /welcome; as outras rotas mostram o seu conteúdo.
  if (entryMode) {
    return (
      <div className="min-h-dvh bg-cream">
        <Splash />
        <PwaManager />
        <a href="#conteudo-principal" className="skip-link">Saltar para o conteúdo principal</a>
        <main id="conteudo-principal" tabIndex={-1} className="min-h-dvh outline-none">
          {pathname === '/welcome' ? <WelcomeScreen /> : children}
        </main>
      </div>
    );
  }

  return (
    <div className={`min-h-screen${focusedLesson ? ' bg-surface' : ' lg:pl-64'}`}>
      <Splash />
      <PwaManager />
      <DailyReminderManager />
      <a href="#conteudo-principal" className="skip-link">Saltar para o conteúdo principal</a>
      {!focusedLesson && (
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto border-r border-line bg-surface px-5 py-6 lg:flex" aria-label="Barra lateral">
        <Link href="/" className="mb-9 flex items-center gap-3 rounded-2xl px-2">
          <Mascot className="h-12 w-12" mood="wink" />
          <div>
            <p className="text-xl font-black leading-none tracking-tight">Lumio</p>
            <p className="mt-1 text-[11px] font-bold text-muted">Um passo de cada vez</p>
          </div>
        </Link>
        <label className="mb-5 block">
          <span className="label">A aprender</span>
          <select
            className="input mt-1 !py-2 text-sm"
            aria-label="Língua de aprendizagem"
            value={profile.targetLanguage}
            onChange={(event) => void updateProfile({ targetLanguage: event.target.value as LanguageId, recommendedLessonId: undefined }).catch(() => undefined)}
          >
            {languages.map((item) => <option key={item.id} value={item.id}>{item.emblem} {item.label}</option>)}
          </select>
        </label>
        <nav className="flex flex-1 flex-col gap-1 pb-4" aria-label="Navegação principal">
          {navigation.map((item) => {
            const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition ${
                  active ? 'bg-brand-soft text-brand-ink shadow-sm' : 'text-muted hover:bg-cream hover:text-ink'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={19} strokeWidth={2.2} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <Link href="/profile" className="mb-3 flex items-center gap-3 rounded-3xl border border-line bg-cream p-3 transition hover:border-brand/40 hover:bg-brand-soft/50" aria-label="Abrir o teu perfil">
          <Avatar name={profile.displayName} size={40} className="h-10 w-10 shrink-0 text-sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-extrabold leading-tight text-ink">{profile.displayName ?? 'O teu Lumio'}</span>
            <span className="mt-0.5 block text-[11px] font-bold text-muted">Ver perfil →</span>
          </span>
        </Link>
        <div className="rounded-3xl bg-cream p-4 text-xs text-muted">
          <p className="font-extrabold text-ink">Os teus dados ficam contigo</p>
          <p className="mt-1 leading-relaxed">Guardados neste browser. Se ativares a sincronização nas Definições, o progresso acompanha a tua conta entre dispositivos.</p>
        </div>
      </aside>
      )}

      {!focusedLesson && <header className="app-chrome app-chrome-header sticky top-0 z-20 flex items-center justify-between px-4 py-3 lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <Mascot className="h-9 w-9" mood="wink" />
          <span className="text-lg font-black tracking-tight">Lumio</span>
        </Link>
        <div className="flex items-center gap-2 text-xs font-extrabold">
          <motion.span
            className="pill bg-surface text-muted"
            title={`${streakDays} dias consecutivos`}
            animate={!reduceMotion && streakDays > 0 ? { scale: [1, 1.22, 1] } : { scale: 1 }}
            transition={!reduceMotion && streakDays > 0 ? { repeat: 2, duration: 1.9, ease: 'easeInOut' } : undefined}
          >
            <Flame size={13} className="text-danger" /> {streakDays}
          </motion.span>
          <span className="pill bg-surface" title={`Liga ${league.name}`}>{league.emblem}</span>
          <span className="pill bg-sun"><Trophy size={13} /> {xp} XP</span>
          <Link href="/profile" className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-line bg-surface transition hover:border-brand/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" aria-label="Abrir o teu perfil">
            <Avatar name={profile.displayName} size={28} className="h-7 w-7 text-[10px]" />
          </Link>
        </div>
      </header>}
      {!focusedLesson && (
      <div className="relative z-20 flex items-center gap-3 border-b border-line bg-surface px-4 py-2 lg:hidden">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted">A aprender</span>
        <select
          className="min-w-0 flex-1 rounded-xl border border-line bg-cream px-3 py-1.5 text-sm font-extrabold"
          aria-label="Língua de aprendizagem"
          value={profile.targetLanguage}
          onChange={(event) => void updateProfile({ targetLanguage: event.target.value as LanguageId, recommendedLessonId: undefined }).catch(() => undefined)}
        >
          {languages.map((item) => <option key={item.id} value={item.id}>{item.emblem} {item.label}</option>)}
        </select>
        <MobileMoreMenu pathname={pathname} />
      </div>
      )}

      {error && (
        <div className="mx-4 mt-4 flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-ink lg:mx-8" role="alert">
          <p className="flex-1">{error}</p>
          <button type="button" onClick={dismissError} aria-label="Fechar aviso"><X size={16} /></button>
        </div>
      )}

      {showStorageIssue ? (
        <div className="flex min-h-[60vh] items-center justify-center px-4" role="alert" aria-label="Armazenamento local indisponível">
          <div className="max-w-md text-center">
            <Mascot className="mx-auto h-24 w-24" mood="wink" scenario="42-erro-sistema" motion="encourage" />
            <h1 className="mt-4 text-xl font-black">Não conseguimos abrir o armazenamento local</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Os teus dados podem continuar guardados neste dispositivo — esta falha <strong>não apaga nada</strong>.
              Fecha e reabre a app; se persistir, verifica o espaço disponível do browser ou sai do modo de navegação privada.
            </p>
            <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-5 inline-flex">
              <RefreshCw size={16} /> Tentar novamente
            </button>
            <div className="mt-3">
              <button type="button" onClick={continueInMemory} className="text-xs font-bold text-muted underline hover:text-ink">
                Continuar mesmo assim (o progresso perde-se ao fechar)
              </button>
            </div>
          </div>
        </div>
      ) : !ready || needsSetup ? (
        <div className="flex min-h-[60vh] items-center justify-center" role="status" aria-live="polite">
          <div className="text-center">
            <Mascot className="mx-auto h-24 w-24" scenario="39-carregamento" lively />
            <p className="mt-3 text-sm font-bold text-muted">{needsSetup ? 'Vamos configurar o teu Lumio — são só 2 minutos…' : 'A preparar o teu espaço…'}</p>
            {needsSetup && (
              <Link href="/welcome" className="btn-primary mt-4 inline-flex">Configurar agora <ArrowRight size={16} /></Link>
            )}
          </div>
        </div>
      ) : (
        <main
          id="conteudo-principal"
          tabIndex={-1}
          className={pathname === '/' ? 'w-full pb-28 outline-none lg:pb-12' : `mx-auto w-full max-w-5xl px-4 outline-none sm:px-6 ${focusedLesson ? 'pb-10 pt-4 lg:pb-10 lg:pt-8' : 'pb-28 pt-6 lg:pb-12 lg:pt-10'}`}
        >
          {children}
        </main>
      )}

      {!focusedLesson && (
      <nav className="app-chrome app-chrome-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.06)] lg:hidden" aria-label="Navegação inferior">
        {bottomNavigation.map((item) => {
          const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`home-press flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold ${active ? 'text-brand-ink' : 'text-muted'}`}
              aria-current={active ? 'page' : undefined}
            >
              <span className={`flex h-8 w-10 items-center justify-center rounded-full ${active ? 'bg-brand-soft' : ''}`}>
                <Icon size={19} strokeWidth={2.2} />
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>
      )}
    </div>
  );
}
