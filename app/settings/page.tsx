'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Cloud, Download, LogIn, LogOut, RefreshCw, Trash2, Upload, Volume2 } from 'lucide-react';
import { useApp } from '@/components/AppContext';
import { authClient } from '@/lib/auth-client';
import { fetchRemoteSnapshot } from '@/lib/sync';
import { PageHeader, SectionTitle } from '@/components/ui';
import { createSnapshot, parseSnapshot } from '@/lib/backup';
import { getStorageMode } from '@/lib/db';
import { languages } from '@/lib/languages';
import { lessonsFor } from '@/lib/content';
import {
  VOICE_PERSONAS,
  listVoicesFor,
  preferredVoiceURI,
  setPreferredVoice,
  setVoicePersona,
  speak,
  voicePersona,
  type VoiceDescriptor,
  type VoicePersonaId,
} from '@/lib/speech';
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

export default function SettingsPage() {
  const { profile, updateProfile, language, allCompletions, allAttempts, allVocabulary, allSessions, importSnapshot, resetAll, syncEnabled, syncState, syncError, lastSyncedAt, enableSync, disableSync, syncNow } = useApp();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [voices, setVoices] = useState<VoiceDescriptor[]>([]);
  const [currentPersona, setCurrentPersona] = useState<VoicePersonaId>('auto');
  const [preferredUri, setPreferredUri] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);
  const [remoteFoundAt, setRemoteFoundAt] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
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
        await enableSync('keep-local');
        setMessage('Sincronização ativada — o teu progresso foi enviado para a nuvem.');
      }
    } finally {
      setActivating(false);
    }
  };

  useEffect(() => {
    setCurrentPersona(voicePersona().id);
    setPreferredUri(preferredVoiceURI(language.locale));
    const load = () => setVoices(listVoicesFor(language.locale));
    load();
    const timer = window.setTimeout(load, 800);
    try {
      window.speechSynthesis?.addEventListener('voiceschanged', load);
    } catch {
      /* engines sem evento de vozes — o timeout acima cobre */
    }
    return () => {
      window.clearTimeout(timer);
      try {
        window.speechSynthesis?.removeEventListener('voiceschanged', load);
      } catch {
        /* ignora */
      }
    };
  }, [language.locale]);

  const samplePhrase = lessonsFor(profile.targetLanguage)[0]?.vocabulary[0]?.example ?? 'Hello, how are you?';

  const exportData = () => {
    const snapshot = createSnapshot({ profile, completions: allCompletions, attempts: allAttempts, vocabulary: allVocabulary, sessions: allSessions });
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lumio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage('Backup exportado. Guarda o ficheiro num local seguro.');
    setError(null);
  };

  const importFile = async (file: File) => {
    setMessage(null);
    setError(null);
    try {
      const snapshot = parseSnapshot(await file.text());
      await importSnapshot(snapshot);
      if (await getStorageMode() === 'memory') {
        // Never claim a durable import when only session memory was written.
        setError('A escrita no armazenamento local falhou: o backup foi carregado apenas em memória nesta sessão e perde-se ao fechar. Resolve o problema de armazenamento e importa novamente.');
        setMessage(null);
      } else {
        setMessage('Backup importado com sucesso. Os dados anteriores foram substituídos.');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível importar o ficheiro.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const reset = async () => {
    if (confirmation !== 'REDEFINIR') {
      setError('Escreve REDEFINIR para confirmar.');
      return;
    }
    try {
      await resetAll();
    } catch (caught) {
      setError(caught instanceof Error ? `Não foi possível apagar os dados: ${caught.message}` : 'Não foi possível apagar os dados. Tenta novamente.');
      return;
    }
    setConfirmation('');
    if (await getStorageMode() === 'memory') {
      setError('Os dados foram apagados apenas em memória nesta sessão: a escrita no armazenamento local falhou e nada ficou guardado ao fechar.');
      setMessage(null);
    } else {
      setMessage('Todos os dados locais foram apagados.');
      setError(null);
    }
  };

  return (
    <div>
      <PageHeader eyebrow="Preferências e dados" title="Definições" description="Ajusta o teu plano e gere os teus dados." />

      {message && <div className="mb-5 rounded-2xl border border-success/30 bg-success-soft p-4 text-sm font-bold text-success" role="status">{message}</div>}
      {error && <div className="mb-5 rounded-2xl border border-danger/30 bg-danger-soft p-4 text-sm font-bold text-danger" role="alert">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <SectionTitle title="Plano de aprendizagem" />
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
            </div>
          </div>
        </section>

        <section>
          <SectionTitle title="Privacidade" />
          <div className="card text-sm text-muted">
            <p>Tudo fica neste browser. Sem conta, sem envio automático.</p>
          </div>
        </section>
      </div>

      <section className="mt-8">
        <SectionTitle title="Conta e sincronização" />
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
                <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => void authClient.signOut()}><LogOut size={14} /> Sair</button>
              </div>

              {!syncEnabled ? (
                remoteFoundAt ? (
                  <div className="rounded-2xl border border-line bg-cream p-4">
                    <p className="font-bold text-ink">Encontrámos progresso na nuvem ({new Date(remoteFoundAt).toLocaleString('pt-PT')}).</p>
                    <p className="mt-1 text-xs">Escolhe antes de ativares — só uma versão fica ativa:</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className="btn-primary !py-2 text-xs" onClick={() => void enableSync('use-cloud').then(() => { setRemoteFoundAt(null); setMessage('Progresso da nuvem aplicado neste dispositivo.'); })}><Cloud size={14} /> Usar a versão da nuvem</button>
                      <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => void enableSync('keep-local').then(() => { setRemoteFoundAt(null); setMessage('Este dispositivo substituiu a nuvem.'); })}>Enviar este dispositivo</button>
                    </div>
                    <button type="button" className="mt-3 text-xs font-extrabold text-muted underline hover:text-ink" onClick={() => setRemoteFoundAt(null)}>Cancelar</button>
                  </div>
                ) : (
                  <button type="button" className="btn-primary" disabled={activating} onClick={() => void startActivation()}><Cloud size={16} /> {activating ? 'A verificar…' : 'Ativar sincronização'}</button>
                )
              ) : (
                <div className="space-y-3">
                  <p className="text-xs" role="status">
                    {syncState === 'syncing' ? 'A sincronizar…' : syncState === 'error' ? (syncError ?? 'Erro ao sincronizar.') : `Tudo sincronizado${lastSyncedAt ? ` · última: ${new Date(lastSyncedAt).toLocaleString('pt-PT')}` : ''}.`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => void syncNow()}><RefreshCw size={14} /> Sincronizar agora</button>
                    <button type="button" className="text-xs font-extrabold text-muted underline hover:text-ink" onClick={() => void disableSync()}>Desativar sincronização (fica neste browser)</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle title="Backup e restauro" />
        <div className="card">
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={exportData} className="btn-primary"><Download size={16} /> Exportar dados</button>
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost"><Upload size={16} /> Importar backup</button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile(file);
            }} aria-label="Ficheiro de backup" />
          </div>
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle title="Repor progresso" />
        <div className="rounded-3xl border border-danger/30 bg-danger-soft p-5">
          <p className="text-sm font-bold">Apaga permanentemente o progresso guardado neste browser{syncEnabled ? ' — e também a cópia na nuvem' : ''}.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="sr-only" htmlFor="confirm-reset">Confirmação</label>
            <input id="confirm-reset" className="input max-w-xs" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} placeholder="Escreve REDEFINIR" />
            <button type="button" onClick={() => void reset()} className="inline-flex items-center gap-2 rounded-full bg-danger px-5 py-3 text-sm font-extrabold text-white transition hover:brightness-95 disabled:opacity-50" disabled={confirmation !== 'REDEFINIR'}>
              <Trash2 size={16} /> Apagar todos os dados
            </button>
          </div>
        </div>
      </section>

      <section className="mt-8">
        <SectionTitle title="Vozes de leitura" />
        <div className="card">
          <p className="text-sm text-muted">Vozes do teu dispositivo para {language.label.toLowerCase()}.</p>

          <div className="mt-6">
            <p className="label">Persona</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {VOICE_PERSONAS.map((persona) => {
                const active = persona.id === currentPersona;
                return (
                  <div key={persona.id} className={`rounded-2xl border p-3 transition ${active ? 'border-ink bg-sun-soft' : 'border-line'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        className="min-w-0 text-left"
                        aria-pressed={active}
                        onClick={() => {
                          setVoicePersona(persona.id);
                          setCurrentPersona(persona.id);
                        }}
                      >
                        <span className="block text-sm font-extrabold">{persona.label}{active ? ' · ativa' : ''}</span>
                        <span className="mt-1 block text-xs leading-snug text-muted">{persona.description}</span>
                      </button>
                      <button
                        type="button"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink transition hover:bg-sun-soft"
                        aria-label={`Ouvir persona ${persona.label}`}
                        onClick={() => void speak(samplePhrase, { lang: language.locale, personaId: persona.id })}
                      >
                        <Volume2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6">
            <label className="label" htmlFor="voice-select">Voz para {language.label.toLowerCase()}</label>
            {voices.length === 0 ? (
              <p className="rounded-2xl bg-cream p-3 text-xs leading-relaxed text-muted">
                Sem vozes detetadas — recarrega a página; o resto da app funciona na mesma.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  id="voice-select"
                  className="input max-w-md"
                  value={preferredUri ?? ''}
                  onChange={(event) => {
                    const value = event.target.value || null;
                    setPreferredVoice(language.locale, value);
                    setPreferredUri(value);
                  }}
                >
                  <option value="">Automática (recomendada)</option>
                  {voices.map((voice) => (
                    <option key={voice.voiceURI} value={voice.voiceURI}>
                      {voice.name}{voice.localService ? '' : ' · online'}{voice.isDefault ? ' · predefinida' : ''}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn-ghost !py-2 text-xs" onClick={() => void speak(samplePhrase, { lang: language.locale })}>
                  <Volume2 size={14} /> Ouvir voz
                </button>
              </div>
            )}
            <p className="mt-2 text-xs text-muted">
              {voices.length === 0 ? 'Sem vozes detetadas para esta língua.' : `${voices.length} ${voices.length === 1 ? 'voz detetada' : 'vozes detetadas'}.`}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
