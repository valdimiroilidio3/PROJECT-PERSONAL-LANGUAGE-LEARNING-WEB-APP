'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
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
import { calculateLessonXp } from '@/lib/scoring';
import { vocabularyFromLesson } from '@/lib/vocabulary';
import { authClient } from '@/lib/auth-client';
import { validateSnapshot } from '@/lib/backup';
import { LESSON_SESSION_PREFIX } from '@/lib/lesson-session';
import {
  SYNC_CURSOR_KEY,
  SYNC_FLAG_KEY,
  decideSync,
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
  TutorSession,
  VocabularyItem,
} from '@/lib/types';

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
  /** Ativar a sincronização: 'keep-local' envia o progresso local; 'use-cloud' substitui o local pela nuvem. */
  enableSync: (choice: 'keep-local' | 'use-cloud') => Promise<void>;
  /** Desativa a sincronização; o progresso local e a cópia na nuvem ficam intactos. */
  disableSync: () => Promise<void>;
  /** Força um ciclo de sincronização (puxa da nuvem se for mais recente, senão envia o local). */
  syncNow: () => Promise<void>;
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
    completions: uniqueBy(withLanguage(snapshot.completions), (item) => item.lessonId),
    attempts: uniqueBy(attempts, (item) => item.id as number),
    vocabulary: uniqueBy(withLanguage(snapshot.vocabulary), (item) => item.id),
    sessions: uniqueBy(withLanguage(snapshot.sessions), (item) => item.id),
  };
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
        const [profile, completions, attempts, vocabulary, sessions, syncEnabled, lastSyncedAt] = await Promise.all([
          readKv<Profile>('profile'),
          getAll<LessonCompletion>('completions'),
          getAll<Attempt>('attempts'),
          getAll<VocabularyItem>('vocabulary'),
          getAll<TutorSession>('sessions'),
          readKv<boolean>(SYNC_FLAG_KEY).catch(() => undefined),
          readKv<string>(SYNC_CURSOR_KEY).catch(() => undefined),
        ]);
        if (!active) return;
        const withLanguage = <T extends { languageId?: string }>(items: T[]): T[] =>
          items.map((item) => ({ ...item, languageId: item.languageId ?? 'en' }));
        let local = {
          profile: profile ?? defaultProfile,
          completions: withLanguage(completions),
          attempts: withLanguage(attempts).sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
          vocabulary: withLanguage(vocabulary),
          sessions: withLanguage(sessions),
        };
        let syncState: SyncState = 'idle';
        let syncError: string | null = null;
        let cursor = lastSyncedAt ?? null;
        // Sincronização na montagem: se a nuvem for mais recente que o cursor, ela vence
        // (a base de dados é a fonte da verdade). Timeout de 4s para não bloquear a UI.
        if (syncEnabled) {
          try {
            const session = await withTimeout(authClient.getSession().catch(() => null), 4000);
            if (sessionUserId(session)) {
              const remote = await withTimeout(fetchRemoteSnapshot().catch(() => null), 4000);
              if (remote && decideSync(cursor, remote.updatedAt) === 'pull') {
                const normalized = normalizeSnapshot(validateSnapshot(remote.snapshot));
                await replaceAll({
                  profile: normalized.profile,
                  completions: withLanguage(normalized.completions),
                  attempts: withLanguage(normalized.attempts).sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
                  vocabulary: withLanguage(normalized.vocabulary),
                  sessions: withLanguage(normalized.sessions),
                }, { preserveKvKeys: [SYNC_FLAG_KEY, SYNC_CURSOR_KEY], preserveKvPrefixes: [LESSON_SESSION_PREFIX] });
                local = {
                  profile: normalized.profile,
                  completions: withLanguage(normalized.completions),
                  attempts: withLanguage(normalized.attempts).sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
                  vocabulary: withLanguage(normalized.vocabulary),
                  sessions: withLanguage(normalized.sessions),
                };
                cursor = remote.updatedAt;
                await writeKv(SYNC_CURSOR_KEY, cursor).catch(() => undefined);
                syncState = 'synced';
              } else if (remote) {
                syncState = 'synced';
              }
            }
          } catch (error) {
            syncState = 'error';
            syncError = error instanceof Error ? error.message : 'Não foi possível sincronizar com a nuvem.';
          }
        }
        setState({
          ready: true,
          ...local,
          storageMode: mode,
          storageIssue: mode !== 'indexeddb',
          memoryFallback: false,
          error: mode === 'memory' ? 'O armazenamento local não está disponível. O progresso durará apenas esta sessão.' : null,
          syncEnabled: Boolean(syncEnabled),
          syncState,
          syncError,
          lastSyncedAt: cursor,
        });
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
      if (completingLessons.current.has(lesson.id)) return 0;
      completingLessons.current.add(lesson.id);
      try {
        const stored = await getRecord<LessonCompletion>('completions', lesson.id).catch(() => undefined);
        if (stored || state.completions.some((item) => item.lessonId === lesson.id)) return 0;

        const xpAwarded = calculateLessonXp({ totalExercises, correctCount, firstCompletion: true });
        const completion: LessonCompletion = {
          languageId: lesson.languageId,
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
          if (previous.completions.some((item) => item.lessonId === lesson.id)) return previous;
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
        completingLessons.current.delete(lesson.id);
      }
    },
    [persist, state.completions],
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
      await persist(() => deleteRecord('vocabulary', id));
      setState((previous) => ({ ...previous, vocabulary: previous.vocabulary.filter((item) => item.id !== id) }));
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
      await persist(() => replaceAll({
        profile: snapshot.profile,
        completions: snapshot.completions,
        attempts: snapshot.attempts,
        vocabulary: snapshot.vocabulary,
        sessions: snapshot.sessions,
      }, { preserveKvKeys: [SYNC_FLAG_KEY, SYNC_CURSOR_KEY], preserveKvPrefixes: [LESSON_SESSION_PREFIX] }));
      setState((previous) => ({
        ...previous,
        profile: snapshot.profile,
        completions: snapshot.completions,
        attempts: snapshot.attempts,
        vocabulary: snapshot.vocabulary,
        sessions: snapshot.sessions,
      }));
    },
    [persist],
  );

  const resetAll = useCallback(async () => {
    const hadSync = latest.current.syncEnabled;
    await persist(() => replaceAll({
      profile: defaultProfile,
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
    }));
    setState((previous) => ({
      ...previous,
      profile: defaultProfile,
      completions: [],
      attempts: [],
      vocabulary: [],
      sessions: [],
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

  const pushNow = useCallback(async () => {
    const snapshot = snapshotFromState({
      profile: latest.current.profile,
      completions: latest.current.completions,
      attempts: latest.current.attempts,
      vocabulary: latest.current.vocabulary,
      sessions: latest.current.sessions,
    });
    setState((previous) => ({ ...previous, syncState: 'syncing', syncError: null }));
    try {
      const updatedAt = await pushRemoteSnapshot(snapshot);
      await writeKv(SYNC_CURSOR_KEY, updatedAt).catch(() => undefined);
      setState((previous) => ({ ...previous, syncState: 'synced', syncError: null, lastSyncedAt: updatedAt }));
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
      await persist(() => replaceAll({
        profile: snapshot.profile,
        completions: snapshot.completions,
        attempts: snapshot.attempts,
        vocabulary: snapshot.vocabulary,
        sessions: snapshot.sessions,
      }, { preserveKvKeys: [SYNC_FLAG_KEY, SYNC_CURSOR_KEY], preserveKvPrefixes: [LESSON_SESSION_PREFIX] }));
      setState((previous) => ({
        ...previous,
        profile: snapshot.profile,
        completions: snapshot.completions,
        attempts: snapshot.attempts,
        vocabulary: snapshot.vocabulary,
        sessions: snapshot.sessions,
      }));
    },
    [persist],
  );

  const enableSync = useCallback(
    async (choice: 'keep-local' | 'use-cloud') => {
      const previousLast = latest.current.lastSyncedAt;
      setState((prev) => ({ ...prev, syncState: 'syncing', syncError: null }));
      try {
        const remote = choice === 'use-cloud' ? await fetchRemoteSnapshot() : null;
        if (choice === 'use-cloud' && remote) {
          await applyRemoteSnapshot(remote.snapshot);
          await writeKv(SYNC_FLAG_KEY, true);
          await writeKv(SYNC_CURSOR_KEY, remote.updatedAt).catch(() => undefined);
          setState((prev) => ({ ...prev, syncEnabled: true, syncState: 'synced', syncError: null, lastSyncedAt: remote.updatedAt }));
          return;
        }
        // keep-local (ou nuvem vazia): o dispositivo envia o seu estado
        const snapshot = snapshotFromState({
          profile: latest.current.profile,
          completions: latest.current.completions,
          attempts: latest.current.attempts,
          vocabulary: latest.current.vocabulary,
          sessions: latest.current.sessions,
        });
        const updatedAt = await pushRemoteSnapshot(snapshot);
        await writeKv(SYNC_FLAG_KEY, true);
        await writeKv(SYNC_CURSOR_KEY, updatedAt).catch(() => undefined);
        setState((prev) => ({ ...prev, syncEnabled: true, syncState: 'synced', syncError: null, lastSyncedAt: updatedAt ?? previousLast }));
      } catch (error) {
        setState((prev) => ({
          ...prev,
          syncState: 'error',
          syncError: error instanceof Error ? error.message : 'Não foi possível ativar a sincronização.',
        }));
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
    setState((prev) => ({ ...prev, syncState: 'syncing', syncError: null }));
    try {
      const cursor = latest.current.lastSyncedAt;
      const remote = await fetchRemoteSnapshot();
      if (remote && decideSync(cursor, remote.updatedAt) === 'pull') {
        await applyRemoteSnapshot(remote.snapshot);
        await writeKv(SYNC_CURSOR_KEY, remote.updatedAt).catch(() => undefined);
        setState((prev) => ({ ...prev, syncState: 'synced', syncError: null, lastSyncedAt: remote.updatedAt }));
        return;
      }
      await pushNow();
    } catch (error) {
      setState((prev) => ({
        ...prev,
        syncState: 'error',
        syncError: error instanceof Error ? error.message : 'Não foi possível sincronizar com a nuvem.',
      }));
    }
  }, [applyRemoteSnapshot, pushNow]);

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
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider.');
  return context;
}
