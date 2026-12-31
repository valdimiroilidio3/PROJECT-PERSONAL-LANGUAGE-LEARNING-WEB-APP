'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  applyReconciled,
  commitCompletion,
  deleteRecord,
  describeStorageError,
  getAll,
  getRecord,
  getStorageMode,
  markMemoryMode,
  putRecord,
  readKv,
  replaceAll,
  writeKv,
  type StorageMode,
} from '@/lib/db';
import { getLanguage } from '@/lib/languages';
import { scheduleGoalChange } from '@/lib/streak';
import { calculateLessonXp } from '@/lib/scoring';
import { vocabularyFromLesson } from '@/lib/vocabulary';
import { authClient } from '@/lib/auth-client';
import { createSnapshot, validateSnapshot } from '@/lib/backup';
import { reconcileSnapshots, snapshotDataSignatureOf, type SyncConflict, type ReconcileReport } from '@/lib/reconcile';
import { TOMBSTONE_KEY, mergeTombstones } from '@/lib/tombstones';
import { LESSON_SESSION_PREFIX } from '@/lib/lesson-session';
import {
  SYNC_CURSOR_KEY,
  SYNC_FLAG_KEY,
  SnapshotConflictError,
  deleteRemoteSnapshot,
  fetchRemoteSnapshot,
  pushRemoteSnapshot,
  snapshotFromState,
} from '@/lib/sync';
import type {
  AppSnapshot,
  Attempt,
  Lesson,
  LessonCompletion,
  LessonMistake,
  Profile,
  Tombstone,
  TutorSession,
  VocabularyItem,
} from '@/lib/types';

function buildSyncNotice(report: ReconcileReport): string {
  const n = report.conflicts.length;
  return n === 1
    ? 'Reconciliámos os teus dados entre dispositivos: 1 conflito resolvido automaticamente. Nada foi apagado — vê os detalhes abaixo.'
    : `Reconciliámos os teus dados entre dispositivos: ${n} conflitos resolvidos automaticamente. Nada foi apagado — vê os detalhes abaixo.`;
}

/** Assinatura do conteúdo de dados (ignora exportedAt); usada para não reescrever estado nem a nuvem quando nada mudou. */
function dataSignatureOf(state: Pick<AppState, 'profile' | 'completions' | 'attempts' | 'vocabulary' | 'sessions' | 'tombstones'>): string {
  return snapshotDataSignatureOf({
    version: 1,
    exportedAt: '',
    profile: state.profile,
    completions: state.completions,
    attempts: state.attempts,
    vocabulary: state.vocabulary,
    sessions: state.sessions,
    deletions: state.tombstones,
  });
}

export const defaultProfile: Profile = {
  onboarded: false,
  nativeLanguage: 'pt',
  targetLanguage: 'en',
  level: 'beginner',
  goal: 'everyday',
  dailyGoalMinutes: 10,
  supportLocale: 'pt-PT',
  createdAt: new Date().toISOString(),
};

export type SyncState = 'idle' | 'syncing' | 'synced' | 'error';

interface AppState {
  ready: boolean;
  profile: Profile;
  completions: LessonCompletion[];
  attempts: Attempt[];
  vocabulary: VocabularyItem[];
  sessions: TutorSession[];
  storageMode: StorageMode;
  /**
   * true quando o carregamento inicial NÃO conseguiu verificar os dados guardados
   * (IndexedDB indisponível ou leitura falhou). Nunca é usado como prova de que
   * o onboarding está por concluir — o AppShell mostra um ecrã de recuperação.
   */
  storageIssue: boolean;
  /** true quando o aluno escolheu continuar nesta sessão sem armazenamento. */
  memoryFallback: boolean;
  error: string | null;
  syncEnabled: boolean;
  syncState: SyncState;
  syncError: string | null;
  lastSyncedAt: string | null;
  /** Aviso de reconciliação entre dispositivos (conflitos resolvidos automaticamente). */
  syncNotice: string | null;
  /** Detalhes estruturados dos conflitos resolvidos na última sincronização. */
  syncConflicts: SyncConflict[];
  /** Eliminações explícitas de vocabulário (tombstones) — persistidas em kv e sincronizadas no snapshot. */
  tombstones: Tombstone[];
}

export interface CompleteLessonInput {
  lesson: Lesson;
  correctCount: number;
  totalExercises: number;
  durationMs: number;
  mistakes: LessonMistake[];
}

interface AppActions {
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  completeLesson: (input: CompleteLessonInput) => Promise<number>;
  recordAttempt: (attempt: Omit<Attempt, 'id' | 'timestamp'>) => Promise<void>;
  addVocabulary: (item: VocabularyItem) => Promise<void>;
  updateVocabulary: (item: VocabularyItem) => Promise<void>;
  deleteVocabulary: (id: string) => Promise<void>;
  saveSession: (session: TutorSession) => Promise<void>;
  importSnapshot: (snapshot: AppSnapshot) => Promise<void>;
  resetAll: () => Promise<void>;
  dismissError: () => void;
  /** Ativar a sincronização: 'keep-local' FUNDE local com a nuvem (nada é descartado); 'use-cloud' substitui o local pela nuvem (escolha destrutiva explícita). Devolve true apenas quando a sincronização ficou ativa. */
  enableSync: (choice: 'keep-local' | 'use-cloud') => Promise<boolean>;
  /** Desativa a sincronização; o progresso local e a cópia na nuvem ficam intactos. */
  disableSync: () => Promise<void>;
  /** Força um ciclo de reconciliação (une local e nuvem; nenhum dos lados é descartado). */
  syncNow: () => Promise<void>;
  /** Fecha o aviso de conflitos resolvidos da última sincronização. */
  dismissSyncNotice: () => void;
  /** Continuar nesta sessão sem armazenamento (o progresso perde-se ao fechar). */
  continueInMemory: () => void;
}

interface AppContextExtras {
  language: ReturnType<typeof getLanguage>;
  allCompletions: LessonCompletion[];
  allAttempts: Attempt[];
  allVocabulary: VocabularyItem[];
  allSessions: TutorSession[];
}

type AppContextValue = AppState & AppActions & AppContextExtras;

const AppContext = createContext<AppContextValue | null>(null);

const initialState: AppState = {
  ready: false,
  profile: defaultProfile,
  completions: [],
  attempts: [],
  vocabulary: [],
  sessions: [],
  storageMode: 'indexeddb',
  storageIssue: false,
  memoryFallback: false,
  error: null,
  syncEnabled: false,
  syncState: 'idle',
  syncError: null,
  lastSyncedAt: null,
  syncNotice: null,
  syncConflicts: [],
  tombstones: [],
};

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/** Aceita os dois formatos que o auth client pode devolver. */
function sessionUserId(session: unknown): string | null {
  if (!session || typeof session !== 'object') return null;
  const root = session as { data?: { user?: { id?: string } } | null; user?: { id?: string } };
  return root.data?.user?.id ?? root.user?.id ?? null;
}

function uniqueBy<T>(items: T[], keyOf: (item: T) => string | number): T[] {
  const seen = new Map<string | number, T>();
  for (const item of items) seen.set(keyOf(item), item);
  return [...seen.values()];
}

/** Imported backups may contain repeated ids; normalise before replacing local data. */
function normalizeSnapshot(snapshot: AppSnapshot): AppSnapshot {
  const withLanguage = <T extends { languageId?: string }>(items: T[]): T[] =>
    items.map((item) => ({ ...item, languageId: item.languageId ?? 'en' }));
  const attempts = withLanguage(snapshot.attempts).map((attempt, index) => ({
    ...attempt,
    id: typeof attempt.id === 'number' && Number.isFinite(attempt.id) ? attempt.id : index + 1,
  })) as Attempt[];
  return {
    ...snapshot,
    completions: uniqueBy(withLanguage(snapshot.completions), (item) => `${item.languageId ?? 'en'} ${item.lessonId}`),
    attempts: uniqueBy(attempts, (item) => item.id as number),
    vocabulary: uniqueBy(withLanguage(snapshot.vocabulary), (item) => item.id),
    sessions: uniqueBy(withLanguage(snapshot.sessions), (item) => item.id),
    deletions: mergeTombstones(snapshot.deletions, undefined),
  };
}

type LocalRecords = Pick<AppSnapshot, 'profile' | 'completions' | 'attempts' | 'vocabulary' | 'sessions' | 'deletions'>;

const withLanguageLocal = <T extends { languageId?: string }>(items: T[]): T[] =>
  items.map((item) => ({ ...item, languageId: item.languageId ?? 'en' }));

function toLocalRecords(snapshot: AppSnapshot): LocalRecords & { attempts: Attempt[] } {
  return {
    profile: snapshot.profile,
    completions: withLanguageLocal(snapshot.completions),
    attempts: withLanguageLocal(snapshot.attempts).sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
    vocabulary: withLanguageLocal(snapshot.vocabulary),
    sessions: withLanguageLocal(snapshot.sessions),
    deletions: snapshot.deletions ?? [],
  };
}

/**
 * Funde o estado local com a nuvem de forma atómica e devolve o snapshot
 * efetivamente persistido. Nenhuma escrita local é perdida em caso de falha:
 * a reconciliação é read-merge-write numa única transação IndexedDB.
 */
async function reconcileRemote(local: LocalRecords, remoteNormalized: AppSnapshot) {
  const localSnapshot = createSnapshot(withLanguageLocalAll(local));
  const { snapshot: merged, report } = reconcileSnapshots(localSnapshot, remoteNormalized);
  const finalSnap = await applyReconciled(merged);
  return { snapshot: finalSnap, report };
}

const withLanguageLocalAll = (local: LocalRecords): LocalRecords => ({
  profile: local.profile,
  completions: withLanguageLocal(local.completions),
  attempts: withLanguageLocal(local.attempts),
  vocabulary: withLanguageLocal(local.vocabulary),
  sessions: withLanguageLocal(local.sessions),
  deletions: local.deletions ?? [],
});

/**
 * Confirma a cópia na nuvem. Se a reconciliação não acrescentou nada ao remoto,
 * não reescreve a nuvem (evita churn de updated_at entre dispositivos); o cursor
 * avança para o updated_at conhecido. Caso contrário envia o snapshot final com
 * escrita condicional (CAS) na versão reconciliada: se outro dispositivo
 * escreveu entretanto, refaz a fusão contra a cópia mais recente e tenta uma
 * única vez — nunca escreve por cima em silêncio. Devolve o snapshot efetivamente
 * confirmado (pode incluir dados do outro dispositivo após a nova fusão).
 */
async function confirmCloud(finalSnap: AppSnapshot, remoteNormalized: AppSnapshot, remoteUpdatedAt: string): Promise<{ updatedAt: string; snapshot: AppSnapshot }> {
  if (snapshotDataSignatureOf(finalSnap) === snapshotDataSignatureOf(remoteNormalized)) {
    await writeKv(SYNC_CURSOR_KEY, remoteUpdatedAt).catch(() => undefined);
    return { updatedAt: remoteUpdatedAt, snapshot: finalSnap };
  }
  try {
    const updatedAt = await pushRemoteSnapshot(finalSnap, remoteUpdatedAt);
    await writeKv(SYNC_CURSOR_KEY, updatedAt).catch(() => undefined);
    return { updatedAt, snapshot: finalSnap };
  } catch (error) {
    if (!(error instanceof SnapshotConflictError)) throw error;
    // Outro dispositivo sincronizou entretanto: refaz a fusão contra a cópia atual.
    const latest = await fetchRemoteSnapshot();
    if (!latest) throw error;
    const latestNormalized = normalizeSnapshot(validateSnapshot(latest.snapshot));
    const { snapshot: merged } = await reconcileRemote(toLocalRecords(finalSnap), latestNormalized);
    const updatedAt = await pushRemoteSnapshot(merged, latest.updatedAt);
    await writeKv(SYNC_CURSOR_KEY, updatedAt).catch(() => undefined);
    return { updatedAt, snapshot: merged };
  }
}

/** A mesma verificação para snapshots sem remoto (nuvem vazia): envia o estado local. */
async function pushLocalSnapshot(base: AppSnapshot): Promise<string> {
  const updatedAt = await pushRemoteSnapshot(base);
  await writeKv(SYNC_CURSOR_KEY, updatedAt).catch(() => undefined);
  return updatedAt;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const { data: authSession } = authClient.useSession();
  const signedIn = !!authSession?.user?.id;
  const completingLessons = useRef(new Set<string>());
  const attemptSequence = useRef(0);
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    let active = true;
    async function load() {
      const mode = await getStorageMode();
      try {
        const [profile, completions, attempts, vocabulary, sessions, syncEnabled, lastSyncedAt, storedTombstones] = await Promise.all([
          readKv<Profile>('profile'),
          getAll<LessonCompletion>('completions'),
          getAll<Attempt>('attempts'),
          getAll<VocabularyItem>('vocabulary'),
          getAll<TutorSession>('sessions'),
          readKv<boolean>(SYNC_FLAG_KEY).catch(() => undefined),
          readKv<string>(SYNC_CURSOR_KEY).catch(() => undefined),
          readKv<Tombstone[]>(TOMBSTONE_KEY).catch(() => undefined),
        ]);
        if (!active) return;
        const withLanguage = <T extends { languageId?: string }>(items: T[]): T[] =>
          items.map((item) => ({ ...item, languageId: item.languageId ?? 'en' }));
        let local: LocalRecords = {
          profile: profile ?? defaultProfile,
          completions: withLanguage(completions),
          attempts: withLanguage(attempts).sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
          vocabulary: withLanguage(vocabulary),
          sessions: withLanguage(sessions),
          deletions: mergeTombstones(storedTombstones, undefined),
        };

        // A aplicação NÃO espera pela rede: o estado local (IndexedDB) fica
        // pronto de imediato — a splash abre sobre dados reais, nunca bloqueada
        // por get-session/snapshot. A sincronização corre em segundo plano e
        // atualiza o estado quando termina (a app já está utilizável).
        {
          const { deletions, ...restLocal } = local;
          setState({
            ready: true,
            ...restLocal,
            tombstones: deletions ?? [],
            storageMode: mode,
            storageIssue: mode !== 'indexeddb',
            memoryFallback: false,
            error: mode === 'memory' ? 'O armazenamento local não está disponível. O progresso durará apenas esta sessão.' : null,
            syncEnabled: Boolean(syncEnabled),
            syncState: syncEnabled ? 'syncing' : 'idle',
            syncError: null,
            lastSyncedAt: lastSyncedAt ?? null,
            syncNotice: null,
            syncConflicts: [],
          });
        }

        let syncState: SyncState = 'idle';
        let syncError: string | null = null;
        let syncNotice: string | null = null;
        let syncConflicts: SyncConflict[] = [];
        let cursor = lastSyncedAt ?? null;
        // Sincronização na montagem: reconcilia local ↔ nuvem (união por identidade,
        // tipo a tipo) — nunca descarta um lado. Timeout de 4s por pedido.
        if (syncEnabled) {
          try {
            const session = await withTimeout(authClient.getSession().catch(() => null), 4000);
            if (sessionUserId(session)) {
              // Só 404 significa nuvem vazia; falhas de rede/autorização devem
              // permanecer visíveis, nunca ser confundidas com ausência de dados.
              const remote = await withTimeout(fetchRemoteSnapshot(), 4000);
              if (remote) {
                const remoteNormalized = normalizeSnapshot(validateSnapshot(remote.snapshot));
                const { snapshot: finalSnap, report } = await reconcileRemote(local, remoteNormalized);
                local = { ...toLocalRecords(finalSnap), deletions: finalSnap.deletions ?? [] };
                if (report.conflicts.length > 0) {
                  syncNotice = buildSyncNotice(report);
                  syncConflicts = report.conflicts;
                }
                try {
                  const { updatedAt, snapshot: confirmed } = await confirmCloud(finalSnap, remoteNormalized, remote.updatedAt);
                  cursor = updatedAt;
                  local = { ...toLocalRecords(confirmed), deletions: confirmed.deletions ?? [] };
                  syncState = 'synced';
                } catch {
                  syncState = 'error';
                  syncError = 'Reconciliámos os teus dados neste dispositivo, mas não foi possível confirmar a cópia na nuvem. Nada se perdeu — tenta novamente nas Definições.';
                }
              }
            }
          } catch (error) {
            syncState = 'error';
            syncError = error instanceof Error ? error.message : 'Não foi possível sincronizar com a nuvem.';
          }
        }
        const { deletions, ...restLocal } = local;
        setState((previous) => ({
          ...previous,
          ...restLocal,
          tombstones: deletions ?? [],
          syncEnabled: Boolean(syncEnabled),
          syncState,
          syncError,
          lastSyncedAt: cursor,
          syncNotice,
          syncConflicts,
        }));
      } catch (error) {
        if (!active) return;
        setState({
          ...initialState,
          ready: true,
          storageMode: mode,
          storageIssue: true,
          error: `Não foi possível ler os dados guardados: ${describeStorageError(error)}`,
        });
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const persist = useCallback(async (operation: () => Promise<void>) => {
    try {
      await operation();
    } catch (error) {
      const detail = describeStorageError(error);
      markMemoryMode();
      setState((previous) => ({
        ...previous,
        storageMode: 'memory',
        error: `Não foi possível guardar no armazenamento local (${detail}). O progresso desta sessão fica apenas em memória e perde-se ao fechar.`,
      }));
      try {
        await operation();
      } catch (retryError) {
        setState((previous) => ({ ...previous, error: `Não foi possível guardar: ${describeStorageError(retryError)}` }));
        // Callers must be able to react to a total persistence failure instead of showing silent success.
        throw retryError;
      }
    }
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      const next = { ...state.profile, ...patch };
      if (state.profile.onboarded && patch.dailyGoalMinutes !== undefined && patch.dailyGoalMinutes !== state.profile.dailyGoalMinutes) {
        next.dailyGoalHistory = scheduleGoalChange(state.profile, patch.dailyGoalMinutes, new Date());
      }
      await persist(() => writeKv('profile', next));
      setState((previous) => ({ ...previous, profile: next }));
    },
    [persist, state.profile],
  );

  const recordAttempt = useCallback(
    async (input: Omit<Attempt, 'id' | 'timestamp'>) => {
      attemptSequence.current += 1;
      const attempt: Attempt = {
        languageId: state.profile.targetLanguage,
        ...input,
        id: Date.now() * 1000 + (attemptSequence.current % 1000),
        timestamp: new Date().toISOString(),
      };
      await persist(() => putRecord('attempts', attempt));
      setState((previous) => ({ ...previous, attempts: [...previous.attempts, attempt] }));
    },
    [persist, state.profile.targetLanguage],
  );

  const completeLesson = useCallback(
    async ({ lesson, correctCount, totalExercises, durationMs, mistakes }: CompleteLessonInput) => {
      // Identidade da conclusão é (idioma, lição) — a mesma lição noutro idioma é outra conclusão.
      const completionLanguage = lesson.languageId ?? state.profile.targetLanguage;
      const completionKey = `${completionLanguage} ${lesson.id}`;
      if (completingLessons.current.has(completionKey)) return 0;
      completingLessons.current.add(completionKey);
      try {
        const stored = await getRecord<LessonCompletion>('completions', [completionLanguage, lesson.id]).catch(() => undefined);
        const existsLocally = state.completions.some(
          (item) => item.lessonId === lesson.id && (item.languageId ?? 'en') === completionLanguage,
        );
        if (stored || existsLocally) return 0;

        const xpAwarded = calculateLessonXp({ totalExercises, correctCount, firstCompletion: true });
        const completion: LessonCompletion = {
          languageId: completionLanguage,
          lessonId: lesson.id,
          completedAt: new Date().toISOString(),
          correctCount,
          totalExercises,
          xpAwarded,
          durationMs,
          mistakes,
        };
        const newWords = vocabularyFromLesson(lesson);
        let outcome: 'added' | 'exists' = 'exists';
        await persist(async () => {
          outcome = await commitCompletion(completion, newWords);
        });
        if (outcome === 'exists') return 0;
        setState((previous) => {
          if (previous.completions.some((item) => item.lessonId === lesson.id && (item.languageId ?? 'en') === completionLanguage)) return previous;
          return {
            ...previous,
            completions: [...previous.completions, completion],
            vocabulary: [
              ...previous.vocabulary,
              ...newWords.filter((item) => !previous.vocabulary.some((existing) => existing.id === item.id)),
            ],
          };
        });
        return xpAwarded;
      } finally {
        completingLessons.current.delete(completionKey);
      }
    },
    [persist, state.completions, state.profile.targetLanguage],
  );

  const addVocabulary = useCallback(
    async (item: VocabularyItem) => {
      const record = { ...item, languageId: item.languageId ?? state.profile.targetLanguage };
      await persist(() => putRecord('vocabulary', record));
      setState((previous) => ({
        ...previous,
        vocabulary: previous.vocabulary.some((existing) => existing.id === record.id)
          ? previous.vocabulary.map((existing) => (existing.id === record.id ? record : existing))
          : [...previous.vocabulary, record],
      }));
    },
    [persist, state.profile.targetLanguage],
  );

  const updateVocabulary = useCallback(
    async (item: VocabularyItem) => {
      await persist(() => putRecord('vocabulary', item));
      setState((previous) => ({
        ...previous,
        vocabulary: previous.vocabulary.map((existing) => (existing.id === item.id ? item : existing)),
      }));
    },
    [persist],
  );

  const deleteVocabulary = useCallback(
    async (id: string) => {
      const deleted = latest.current.vocabulary.find((item) => item.id === id);
      const tombstone: Tombstone = { entity: 'vocabulary', id, languageId: deleted?.languageId, deletedAt: new Date().toISOString() };
      const nextTombstones = mergeTombstones(latest.current.tombstones, [tombstone]);
      // Eliminação explícita: tombstone persistido ANTES/JUNTAMENTE com a remoção.
      // Falhas nesta operação revertem tudo (persist) — nunca fica "eliminado" sem marcador.
      await persist(async () => {
        await writeKv(TOMBSTONE_KEY, nextTombstones);
        await deleteRecord('vocabulary', id);
      });
      setState((previous) => ({
        ...previous,
        vocabulary: previous.vocabulary.filter((item) => item.id !== id),
        tombstones: nextTombstones,
      }));
    },
    [persist],
  );

  const saveSession = useCallback(
    async (session: TutorSession) => {
      const record = { ...session, languageId: session.languageId ?? state.profile.targetLanguage };
      await persist(() => putRecord('sessions', record));
      setState((previous) => ({
        ...previous,
        sessions: previous.sessions.some((existing) => existing.id === record.id)
          ? previous.sessions.map((existing) => (existing.id === record.id ? record : existing))
          : [record, ...previous.sessions],
      }));
    },
    [persist, state.profile.targetLanguage],
  );

  const importSnapshot = useCallback(
    async (rawSnapshot: AppSnapshot) => {
      const snapshot = normalizeSnapshot(validateSnapshot(rawSnapshot));
      // Tombstones unidos (atuais ∪ do snapshot): nenhum caminho ressuscita
      // palavras eliminadas explicitamente neste dispositivo.
      const deletions = mergeTombstones(latest.current.tombstones, snapshot.deletions);
      await persist(async () => {
        await replaceAll({
          profile: snapshot.profile,
          completions: snapshot.completions,
          attempts: snapshot.attempts,
          vocabulary: snapshot.vocabulary,
          sessions: snapshot.sessions,
        }, { preserveKvKeys: [SYNC_FLAG_KEY, SYNC_CURSOR_KEY, TOMBSTONE_KEY], preserveKvPrefixes: [LESSON_SESSION_PREFIX] });
        await writeKv(TOMBSTONE_KEY, deletions);
      });
      setState((previous) => ({
        ...previous,
        profile: snapshot.profile,
        completions: snapshot.completions,
        attempts: snapshot.attempts,
        vocabulary: snapshot.vocabulary,
        sessions: snapshot.sessions,
        tombstones: deletions,
      }));
    },
    [persist],
  );

  const resetAll = useCallback(async () => {
    const hadSync = latest.current.syncEnabled;
    const tombstones = latest.current.tombstones;
    await persist(async () => {
      await replaceAll({
        profile: defaultProfile,
        completions: [],
        attempts: [],
        vocabulary: [],
        sessions: [],
      });
      // Os tombstones sobrevivem à reposição: apenas suprimem palavras
      // eliminadas explicitamente — sem eles, a cópia em outros dispositivos
      // ressuscitaria o vocabulário eliminado nesta conta.
      await writeKv(TOMBSTONE_KEY, tombstones);
    });
    setState((previous) => ({
      ...previous,
      profile: defaultProfile,
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
      tombstones,
      ...(hadSync ? { lastSyncedAt: null } : {}),
    }));
    if (hadSync) {
      await writeKv(SYNC_CURSOR_KEY, null).catch(() => undefined);
      try {
        await deleteRemoteSnapshot();
      } catch {
        setState((previous) => ({
          ...previous,
          syncState: 'error',
          syncError: 'Os dados locais foram apagados, mas não foi possível apagar a cópia na nuvem. Tenta novamente nas Definições.',
        }));
      }
    }
  }, [persist]);

  const continueInMemory = useCallback(() => {
    setState((previous) => ({
      ...previous,
      memoryFallback: true,
      error: 'O progresso desta sessão fica apenas em memória e perde-se ao fechar.',
    }));
  }, []);

  const dismissError = useCallback(() => setState((previous) => ({ ...previous, error: null })), []);

  const syncInFlight = useRef(false);
  const syncQueued = useRef(false);

  const pushNow = useCallback(async () => {
    // Duas sincronizações em simultâneo não se sobrepõem: a segunda fica à
    // espera e corre UMA vez no fim (fusão é idempotente — nada se perde).
    if (syncInFlight.current) {
      syncQueued.current = true;
      return;
    }
    syncInFlight.current = true;
    try {
      await pushNowInner();
    } finally {
      syncInFlight.current = false;
      if (syncQueued.current) {
        syncQueued.current = false;
        void pushNow();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pushNowInner é estável (usa apenas refs)
  }, []);

  const pushNowInner = useCallback(async () => {
    const snapshot = snapshotFromState({
      profile: latest.current.profile,
      completions: latest.current.completions,
      attempts: latest.current.attempts,
      vocabulary: latest.current.vocabulary,
      sessions: latest.current.sessions,
      deletions: latest.current.tombstones,
    });
    setState((previous) => ({ ...previous, syncState: 'syncing', syncError: null }));
    try {
      const remote = await fetchRemoteSnapshot();
      if (!remote) {
        // Nuvem vazia — o estado local vence sem reconciliação necessária.
        const updatedAt = await pushLocalSnapshot(snapshot);
        setState((previous) => ({ ...previous, syncState: 'synced', syncError: null, lastSyncedAt: updatedAt }));
        return;
      }
      const remoteNormalized = normalizeSnapshot(validateSnapshot(remote.snapshot));
      const { snapshot: finalSnap, report } = await reconcileRemote(
        {
          profile: snapshot.profile,
          completions: snapshot.completions,
          attempts: snapshot.attempts,
          vocabulary: snapshot.vocabulary,
          sessions: snapshot.sessions,
          deletions: snapshot.deletions ?? latest.current.tombstones,
        },
        remoteNormalized,
      );
      const notice = report.conflicts.length > 0 ? buildSyncNotice(report) : null;
      const conflicts = report.conflicts;
      // Atualiza o estado apenas se os dados mudaram (evita re-renders e loops de auto-sync).
      setState((previous) => {
        const dataChanged = dataSignatureOf(previous) !== snapshotDataSignatureOf(finalSnap);
        const base = dataChanged
          ? {
            ...previous,
            profile: finalSnap.profile,
            completions: finalSnap.completions,
            attempts: finalSnap.attempts,
            vocabulary: finalSnap.vocabulary,
            sessions: finalSnap.sessions,
            tombstones: finalSnap.deletions ?? [],
          }
          : previous;
        return { ...base, syncState: 'syncing', syncError: null, syncNotice: notice ?? previous.syncNotice, syncConflicts: conflicts.length > 0 ? conflicts : previous.syncConflicts };
      });
      try {
        const { updatedAt, snapshot: confirmed } = await confirmCloud(finalSnap, remoteNormalized, remote.updatedAt);
        setState((previous) => {
          // A fusão pode ter trazido mais dados do outro dispositivo (retry após CAS 409).
          const dataChanged = dataSignatureOf(previous) !== snapshotDataSignatureOf(confirmed);
          const base = dataChanged
            ? {
              ...previous,
              profile: confirmed.profile,
              completions: confirmed.completions,
              attempts: confirmed.attempts,
              vocabulary: confirmed.vocabulary,
              sessions: confirmed.sessions,
              tombstones: confirmed.deletions ?? [],
            }
            : previous;
          return { ...base, syncState: 'synced', syncError: null, lastSyncedAt: updatedAt, syncNotice: notice ?? previous.syncNotice, syncConflicts: conflicts.length > 0 ? conflicts : previous.syncConflicts };
        });
      } catch {
        setState((previous) => ({
          ...previous,
          syncState: 'error',
          syncError: 'Reconciliámos os teus dados neste dispositivo, mas não foi possível confirmar a cópia na nuvem. Nada se perdeu — tenta novamente nas Definições.',
          syncNotice: notice ?? previous.syncNotice,
          syncConflicts: conflicts.length > 0 ? conflicts : previous.syncConflicts,
        }));
      }
    } catch (error) {
      setState((previous) => ({
        ...previous,
        syncState: 'error',
        syncError: error instanceof Error ? error.message : 'Não foi possível sincronizar com a nuvem.',
      }));
    }
  }, []);

  const applyRemoteSnapshot = useCallback(
    async (rawSnapshot: AppSnapshot) => {
      const snapshot = normalizeSnapshot(validateSnapshot(rawSnapshot));
      // Tombstones unidos (atuais ∪ do snapshot): nenhum caminho ressuscita
      // palavras eliminadas explicitamente neste dispositivo.
      const deletions = mergeTombstones(latest.current.tombstones, snapshot.deletions);
      await persist(async () => {
        await replaceAll({
          profile: snapshot.profile,
          completions: snapshot.completions,
          attempts: snapshot.attempts,
          vocabulary: snapshot.vocabulary,
          sessions: snapshot.sessions,
        }, { preserveKvKeys: [SYNC_FLAG_KEY, SYNC_CURSOR_KEY, TOMBSTONE_KEY], preserveKvPrefixes: [LESSON_SESSION_PREFIX] });
        await writeKv(TOMBSTONE_KEY, deletions);
      });
      setState((previous) => ({
        ...previous,
        profile: snapshot.profile,
        completions: snapshot.completions,
        attempts: snapshot.attempts,
        vocabulary: snapshot.vocabulary,
        sessions: snapshot.sessions,
        tombstones: deletions,
      }));
    },
    [persist],
  );

  const enableSync = useCallback(
    async (choice: 'keep-local' | 'use-cloud') => {
      const previousLast = latest.current.lastSyncedAt;
      setState((prev) => ({ ...prev, syncState: 'syncing', syncError: null }));
      try {
        const remote = await fetchRemoteSnapshot();
        if (choice === 'use-cloud') {
          if (remote) {
            await applyRemoteSnapshot(remote.snapshot);
            await writeKv(SYNC_FLAG_KEY, true);
            await writeKv(SYNC_CURSOR_KEY, remote.updatedAt).catch(() => undefined);
            setState((prev) => ({ ...prev, syncEnabled: true, syncState: 'synced', syncError: null, lastSyncedAt: remote.updatedAt }));
            return true;
          }
          // A nuvem ficou vazia desde a deteção — não há nada para o utilizador "usar";
          // comporta-se como keep-local (funde/envia o estado local) e nada se perde.
        }
        if (remote) {
          // keep-local: funda com a nuvem (união por identidade) — o progresso
          // de outros dispositivos NUNCA é descartado em silêncio.
          const remoteNormalized = normalizeSnapshot(validateSnapshot(remote.snapshot));
          const { snapshot: finalSnap, report } = await reconcileRemote(
            {
              profile: latest.current.profile,
              completions: latest.current.completions,
              attempts: latest.current.attempts,
              vocabulary: latest.current.vocabulary,
              sessions: latest.current.sessions,
              deletions: latest.current.tombstones,
            },
            remoteNormalized,
          );
          const notice = report.conflicts.length > 0 ? buildSyncNotice(report) : null;
          const conflicts = report.conflicts;
          const { updatedAt, snapshot: confirmed } = await confirmCloud(finalSnap, remoteNormalized, remote.updatedAt);
          await writeKv(SYNC_FLAG_KEY, true);
          const { deletions, ...restSnap } = confirmed;
          setState((prev) => ({
            ...prev,
            syncEnabled: true,
            syncState: 'synced',
            syncError: null,
            lastSyncedAt: updatedAt,
            profile: restSnap.profile,
            completions: restSnap.completions,
            attempts: restSnap.attempts,
            vocabulary: restSnap.vocabulary,
            sessions: restSnap.sessions,
            tombstones: deletions ?? [],
            syncNotice: notice ?? prev.syncNotice,
            syncConflicts: conflicts.length > 0 ? conflicts : prev.syncConflicts,
          }));
          return true;
        }
        // Nuvem vazia — o estado local é enviado tal e qual.
        const snapshot = snapshotFromState({
          profile: latest.current.profile,
          completions: latest.current.completions,
          attempts: latest.current.attempts,
          vocabulary: latest.current.vocabulary,
          sessions: latest.current.sessions,
          deletions: latest.current.tombstones,
        });
        const updatedAt = await pushRemoteSnapshot(snapshot);
        await writeKv(SYNC_FLAG_KEY, true);
        await writeKv(SYNC_CURSOR_KEY, updatedAt).catch(() => undefined);
        setState((prev) => ({ ...prev, syncEnabled: true, syncState: 'synced', syncError: null, lastSyncedAt: updatedAt ?? previousLast }));
        return true;
      } catch (error) {
        setState((prev) => ({
          ...prev,
          syncState: 'error',
          syncError: error instanceof Error ? error.message : 'Não foi possível ativar a sincronização.',
        }));
        return false;
      }
    },
    [applyRemoteSnapshot],
  );

  const disableSync = useCallback(async () => {
    await writeKv(SYNC_FLAG_KEY, false).catch(() => undefined);
    setState((prev) => ({ ...prev, syncEnabled: false, syncState: 'idle', syncError: null }));
  }, []);

  const syncNow = useCallback(async () => {
    if (!latest.current.syncEnabled) return;
    await pushNow();
  }, [pushNow]);

  const dismissSyncNotice = useCallback(() => {
    setState((previous) => ({ ...previous, syncNotice: null, syncConflicts: [] }));
  }, []);

  // Envio automático, com debounce de 1.5s, sempre que o estado muda e
  // a sincronização está ativa. Erros ficam visíveis nas Definições; a UI
  // local continua a funcionar normalmente (offline-first).
  const syncEnabled = state.syncEnabled;
  const syncSignature = [state.profile, state.completions, state.attempts, state.vocabulary, state.sessions];
  const firstPushRef = useRef(true);
  useEffect(() => {
    if (!state.ready || !syncEnabled || !signedIn) return;
    if (firstPushRef.current) {
      firstPushRef.current = false; // a montagem já tratou do ciclo pull/push
      return;
    }
    const timer = window.setTimeout(() => {
      void pushNow();
    }, 1500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- syncSignature é o conteúdo relevante, não as referências
  }, [state.ready, syncEnabled, signedIn, ...syncSignature]);

  const value = useMemo<AppContextValue>(() => {
    const languageId = state.profile.targetLanguage;
    const inLanguage = <T extends { languageId?: string }>(items: T[]) =>
      items.filter((item) => (item.languageId ?? 'en') === languageId);
    return {
      ...state,
      completions: inLanguage(state.completions),
      attempts: inLanguage(state.attempts),
      vocabulary: inLanguage(state.vocabulary),
      sessions: inLanguage(state.sessions),
      allCompletions: state.completions,
      allAttempts: state.attempts,
      allVocabulary: state.vocabulary,
      allSessions: state.sessions,
      language: getLanguage(languageId),
      updateProfile,
      completeLesson,
      recordAttempt,
      addVocabulary,
      updateVocabulary,
      deleteVocabulary,
      saveSession,
      importSnapshot,
      resetAll,
      dismissError,
      continueInMemory,
      enableSync,
      disableSync,
      syncNow,
      dismissSyncNotice,
    };
  }, [
    state,
    updateProfile,
    completeLesson,
    recordAttempt,
    addVocabulary,
    updateVocabulary,
    deleteVocabulary,
    saveSession,
    importSnapshot,
    resetAll,
    dismissError,
    continueInMemory,
    enableSync,
    disableSync,
    syncNow,
    dismissSyncNotice,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider.');
  return context;
}
