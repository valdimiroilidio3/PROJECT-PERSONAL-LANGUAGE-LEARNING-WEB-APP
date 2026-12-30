'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Cloud, LogIn, LogOut, RefreshCw, X } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { authClient } from '@/lib/auth-client';
import { fetchRemoteSnapshot } from '@/lib/sync';
import { AppearanceControls } from '@/components/AppearanceControls';
import { DailyReminderSettings } from '@/components/DailyReminder';
import { InstallCard } from '@/components/pwa/InstallCard';
import { Avatar } from '@/components/Avatar';
import { isValidDisplayName, sanitizeDisplayName } from '@/lib/profile';
import { languages } from '@/lib/languages';
import type { LanguageId, LearnerGoal, LearnerLevel } from '@/lib/types';

const levels: { id: LearnerLevel; label: string }[] = [
  { id: 'beginner', label: 'Iniciante' },
  { id: 'elementary', label: 'Elementar' },
  { id: 'intermediate', label: 'Intermédio' },
  { id: 'advanced', label: 'Avançado' },
];

const goals: { id: LearnerGoal; label: string }[] = [
  { id: 'everyday', label: 'Vida diária' },
  { id: 'work', label: 'Trabalho' },
  { id: 'travel', label: 'Viagens' },
  { id: 'study', label: 'Estudo' },
  { id: 'fluency', label: 'Fluência geral' },
];

function SettingsItem({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <details className="group border-b border-line last:border-b-0">
      <summary className="flex min-h-[76px] cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-base font-black text-ink sm:text-lg">{title}</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-muted sm:text-sm">{description}</span>
        </span>
        <ChevronRight size={22} className="shrink-0 text-muted transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { profile, updateProfile, syncEnabled, syncState, syncError, lastSyncedAt, syncNotice, syncConflicts, enableSync, disableSync, syncNow, dismissSyncNotice } = useApp();
  const [nameDraft, setNameDraft] = useState(profile.displayName ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const nameDirty = sanitizeDisplayName(nameDraft) !== (profile.displayName ?? undefined);
  const saveName = async () => {
    if (!isValidDisplayName(nameDraft)) {
      setNameError('Usa apenas letras, espaços, pontos, hífenes e apóstrofos — até 40 caracteres.');
      return;
    }
    setNameError(null);
    try {
      await updateProfile({ displayName: sanitizeDisplayName(nameDraft) });
      setMessage('Nome guardado.');
    } catch {
      setError('Não foi possível guardar o nome. Tenta novamente.');
    }
  };
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);
  const [remoteFoundAt, setRemoteFoundAt] = useState<string | null>(null);
  const [confirmUseCloud, setConfirmUseCloud] = useState(false);
  const { data: authSession } = authClient.useSession();
  const sessionUser = authSession?.user ?? null;

  const startActivation = async () => {
    if (activating) return;
    setActivating(true);
    setError(null);
    try {
      const remote = await fetchRemoteSnapshot().catch(() => null);
      if (remote) {
        setRemoteFoundAt(remote.updatedAt);
      } else {
        const ok = await enableSync('keep-local');
        if (ok) {
          setMessage('Sincronização ativada — o teu progresso está na nuvem.');
        } else {
          setError('Não foi possível ativar a sincronização. Verifica a ligação — o progresso continua guardado neste dispositivo.');
        }
      }
    } finally {
      setActivating(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <header className="relative mb-5 flex min-h-14 items-center justify-center border-b border-line pb-4">
        <Link href="/profile" aria-label="Fechar definições e voltar ao perfil" className="absolute left-0 inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><X size={24} aria-hidden /></Link>
        <h1 className="text-2xl font-black tracking-tight">Definições</h1>
      </header>

      {message && <div className="mb-5 rounded-2xl border border-success/30 bg-success-soft p-4 text-sm font-bold text-success" role="status">{message}</div>}
      {error && <div className="mb-5 rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm font-bold text-danger" role="alert">{error}</div>}

      <section aria-labelledby="settings-account" className="border-b border-line pb-5">
        <h2 id="settings-account" className="mb-2 pt-4 text-xs font-extrabold uppercase tracking-[0.14em] text-muted">Conta</h2>
        <SettingsItem title="Perfil" description="Nome de apresentação e avatar">
          <div className="card flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar name={profile.displayName} size={64} className="h-16 w-16 shrink-0 text-xl" />
            <div className="min-w-0 flex-1">
              <label className="label" htmlFor="display-name">Nome de apresentação</label>
              <input
                id="display-name"
                className="input"
                type="text"
                maxLength={40}
                autoComplete="nickname"
                placeholder="Como te chamas?"
                value={nameDraft}
                onChange={(event) => { setNameDraft(event.target.value); setNameError(null); }}
                onKeyDown={(event) => { if (event.key === 'Enter' && nameDirty) void saveName(); }}
                aria-describedby="display-name-hint"
              />
              <p id="display-name-hint" className="mt-1 text-[11px] leading-snug text-muted">Opcional. Aparece no avatar e nas saudações — fica guardado contigo, neste browser.</p>
              {nameError && <p className="mt-1 text-xs font-bold text-danger" role="alert">{nameError}</p>}
            </div>
            <button type="button" className="btn-ghost shrink-0 !px-4 !py-2 text-xs" disabled={!nameDirty} onClick={() => void saveName()}>Guardar nome</button>
          </div>
        </SettingsItem>
        <SettingsItem title="Plano de aprendizagem" description="Idioma, nível e meta diária">
          <div className="card space-y-5">
            <div>
              <label className="label" htmlFor="target-language">O que queres aprender</label>
              <select
                id="target-language"
                className="input"
                value={profile.targetLanguage}
                onChange={(event) => void updateProfile({ targetLanguage: event.target.value as LanguageId, recommendedLessonId: undefined }).catch(() => undefined)}
              >
                {languages.map((item) => <option key={item.id} value={item.id}>{item.emblem} {item.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="level">Nível atual</label>
              <select id="level" className="input" value={profile.level} onChange={(event) => void updateProfile({ level: event.target.value as LearnerLevel }).catch(() => undefined)}>
                {levels.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="goal">Objetivo principal</label>
              <select id="goal" className="input" value={profile.goal} onChange={(event) => void updateProfile({ goal: event.target.value as LearnerGoal }).catch(() => undefined)}>
                {goals.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="support-locale">Português de apoio</label>
              <select id="support-locale" className="input" value={profile.supportLocale ?? 'pt-PT'} onChange={(event) => void updateProfile({ supportLocale: event.target.value as 'pt-PT' | 'pt-BR' }).catch(() => undefined)}>
                <option value="pt-PT">Português europeu</option>
                <option value="pt-BR">Português brasileiro</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="minutes">Meta diária</label>
              <select id="minutes" className="input" value={profile.dailyGoalMinutes} onChange={(event) => void updateProfile({ dailyGoalMinutes: Number(event.target.value) as 5 | 10 | 15 | 20 }).catch(() => undefined)}>
                {[5, 10, 15, 20].map((value) => <option key={value} value={value}>{value} minutos/dia</option>)}
              </select>
              <p className="mt-1 text-xs text-muted">Alterações entram em vigor amanhã.</p>
            </div>
          </div>
        </SettingsItem>
        <SettingsItem title="Conta e sincronização" description="Iniciar sessão e gerir o progresso na nuvem">
          <div className="card text-sm text-muted">
            {!sessionUser ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="max-w-md leading-relaxed">Cria uma conta para teres o teu progresso sempre contigo, em qualquer dispositivo. Opcional — a app funciona sem ela, só neste browser.</p>
                <Link href="/entrar" className="btn-primary"><LogIn size={16} /> Entrar / criar conta</Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-bold text-ink">{sessionUser.email ?? sessionUser.name ?? 'Conta'}{syncEnabled ? ' · sincronizada' : ' · sincronização desativada'}</p>
                  <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => void authClient.signOut().then(() => { setMessage('Sessão terminada. O teu progresso continua guardado neste dispositivo.'); router.push('/'); })}><LogOut size={14} /> Sair</button>
                </div>

                {!syncEnabled ? (
                  remoteFoundAt ? (
                    <div className="rounded-2xl border border-line bg-cream p-4">
                      <p className="font-bold text-ink">Encontrámos progresso na nuvem ({new Date(remoteFoundAt).toLocaleString('pt-PT')}).</p>
                      <p className="mt-1 text-xs">Recomendado: <strong>enviar e fundir</strong> — une o progresso deste dispositivo com o da nuvem, sem apagar nada de nenhum dos lados.</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" className="btn-primary !py-2 text-xs" onClick={() => void enableSync('keep-local').then((ok) => { setRemoteFoundAt(null); setConfirmUseCloud(false); if (ok) { setMessage('Progresso deste dispositivo fundido com a nuvem — nada se perdeu.'); } else { setError('Não foi possível fundir com a nuvem. O teu progresso continua guardado neste dispositivo — tenta novamente.'); } })}><Cloud size={14} /> Enviar e fundir com a nuvem</button>
                        {!confirmUseCloud ? (
                          <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => setConfirmUseCloud(true)}>Usar apenas a versão da nuvem</button>
                        ) : null}
                      </div>
                      {confirmUseCloud && (
                        <div className="mt-3 rounded-2xl border border-danger/40 bg-danger-soft p-3" role="alert">
                          <p className="text-xs font-bold text-danger">Atenção: esta opção descarta o progresso feito apenas neste dispositivo que ainda não chegou à nuvem — lições concluídas, XP, palavras e conversas guardadas localmente serão substituídos pelo conteúdo da nuvem. As eliminações que já enviaste à nuvem são mantidas.</p>
                          <p className="mt-1 text-xs text-ink">Se tiveres dúvidas, cancela e usa «Enviar e fundir».</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button type="button" className="btn-primary !border-[#A94438] !bg-[#A94438] !py-2 text-xs !text-white" onClick={() => void enableSync('use-cloud').then((ok) => { setRemoteFoundAt(null); setConfirmUseCloud(false); if (ok) { setMessage('Conteúdo da nuvem aplicado neste dispositivo.'); } else { setError('Não foi possível aplicar a versão da nuvem. Nada foi substituído — verifica a ligação.'); } })}><Cloud size={14} /> Confirmar: descartar o progresso local</button>
                            <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => setConfirmUseCloud(false)}>Cancelar</button>
                          </div>
                        </div>
                      )}
                      <button type="button" className="mt-3 text-xs font-extrabold text-muted underline hover:text-ink" onClick={() => { setRemoteFoundAt(null); setConfirmUseCloud(false); }}>Cancelar</button>
                    </div>
                  ) : (
                    <button type="button" className="btn-primary" disabled={activating} onClick={() => void startActivation()}><Cloud size={16} /> {activating ? 'A verificar…' : 'Ativar sincronização'}</button>
                  )
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs" role="status">
                      {syncState === 'syncing' ? 'A sincronizar…' : syncState === 'error' ? (syncError ?? 'Erro ao sincronizar.') : `Tudo sincronizado${lastSyncedAt ? ` · última: ${new Date(lastSyncedAt).toLocaleString('pt-PT')}` : ''}.`}
                    </p>
                    {syncNotice && (
                      <div className="rounded-2xl border border-line bg-cream p-3 text-xs" role="status">
                        <p className="font-bold text-ink">{syncNotice}</p>
                        {syncConflicts.length > 0 && (
                          <details className="mt-2">
                            <summary className="cursor-pointer font-extrabold text-muted">Ver detalhes ({syncConflicts.length})</summary>
                            <ul className="mt-2 list-disc space-y-1 pl-4">
                              {syncConflicts.map((conflict, index) => <li key={`${conflict.kind}-${index}`}>{conflict.message}</li>)}
                            </ul>
                          </details>
                        )}
                        <button type="button" className="mt-2 font-extrabold text-muted underline hover:text-ink" onClick={dismissSyncNotice}>Fechar</button>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => void syncNow()}><RefreshCw size={14} /> Sincronizar agora</button>
                      <button type="button" className="text-xs font-extrabold text-muted underline hover:text-ink" onClick={() => void disableSync()}>Desativar sincronização (fica neste browser)</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </SettingsItem>
        <SettingsItem title="Privacidade" description="Como os teus dados são guardados">
          <div className="card flex flex-1 flex-col justify-center gap-2 text-sm text-muted">
            <p className="font-bold text-ink">Os teus dados ficam contigo</p>
            <p className="leading-relaxed">O progresso é guardado neste browser (IndexedDB). A sincronização é opcional; serviços como o tutor remoto precisam de ligação e podem enviar os dados necessários ao seu funcionamento.</p>
          </div>
        </SettingsItem>
      </section>

      <section aria-labelledby="settings-preferences" className="border-b border-line py-5">
        <h2 id="settings-preferences" className="mb-2 pt-2 text-xs font-extrabold uppercase tracking-[0.14em] text-muted">Preferências</h2>
        <SettingsItem title="Aparência e acessibilidade" description="Tema e movimento">
          <AppearanceControls />
        </SettingsItem>
        <SettingsItem title="Notificações" description="Gerir o lembrete diário neste dispositivo">
          <DailyReminderSettings />
        </SettingsItem>
      </section>

      <section aria-labelledby="settings-device" className="py-5">
        <h2 id="settings-device" className="mb-2 pt-2 text-xs font-extrabold uppercase tracking-[0.14em] text-muted">Aplicação</h2>
        <SettingsItem title="Instalação e acesso offline" description="Usar o Lumio no teu dispositivo">
          <InstallCard />
        </SettingsItem>
      </section>
    </div>
  );
}
