/**
 * Small IndexedDB wrapper with a session-only memory fallback.
 * No learning data leaves the browser: there is no network code in this module.
 */

import { reconcileSnapshots } from './reconcile';
import { TOMBSTONE_KEY, mergeTombstones } from './tombstones';
import type { AppSnapshot, LessonCompletion, Tombstone } from './types';

export type StoreName = 'kv' | 'completions' | 'attempts' | 'vocabulary' | 'sessions';

const DB_NAME = 'lumio-learning';
const DB_VERSION = 2;
const STORES: StoreName[] = ['kv', 'completions', 'attempts', 'vocabulary', 'sessions'];
const DEFAULT_LANG = 'en';

/** Conclusões sem idioma (legacy) são tratadas como 'en' — convenção usada em todo o lado. */
const completionLang = (value: { languageId?: unknown } | null | undefined): string => {
  const lang = value?.languageId;
  return typeof lang === 'string' && lang.length > 0 ? lang : DEFAULT_LANG;
};

const normalizeCompletion = <T extends Record<string, unknown>>(value: T): T => ({
  ...value,
  languageId: completionLang(value),
});

const SEED = '\u001f';
const completionMemoryKey = (value: { languageId?: unknown; lessonId?: unknown }): string =>
  `${completionLang(value)}${SEED}${String(value.lessonId ?? '')}`;

/** Chave de armazenamento para o store completions: legacy string → ('en', key); array passa tal e qual. */
const normalizeCompletionKey = (key: string | number | IDBValidKey): IDBValidKey => {
  if (Array.isArray(key)) return [String(key[0] ?? DEFAULT_LANG), String(key[1] ?? '')];
  return [DEFAULT_LANG, String(key)];
};

export type StorageMode = 'indexeddb' | 'memory';

let dbPromise: Promise<IDBDatabase> | null = null;
let mode: StorageMode | null = null;
let nextMemoryId = 1;
const memory: Record<StoreName, Map<string, unknown>> = {
  kv: new Map(),
  completions: new Map(),
  attempts: new Map(),
  vocabulary: new Map(),
  sessions: new Map(),
};

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const oldVersion = event.oldVersion;
      const upgradeTx = request.transaction;
      const hadCompletions = db.objectStoreNames.contains('completions');
      for (const name of STORES) {
        if (name === 'completions') continue; // tratado abaixo (migração ou criação direta)
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, {
            keyPath: name === 'kv' ? 'key' : name === 'attempts' ? 'id' : 'id',
            autoIncrement: name === 'attempts',
          });
        }
      }
      if (!hadCompletions) {
        db.createObjectStore('completions', { keyPath: ['languageId', 'lessonId'] });
      }
      // Migração v1 → v2: o store completions passava keyPath 'lessonId' e
      // colide em lições com o mesmo id em idiomas diferentes. Passa a chave
      // composta (idioma, lição). Registos sem idioma contam como 'en'.
      // Duplicados após normalização ficam com o snapshot de maior XP
      // (determinístico: XP, acertos, completedAt mais recente).
      if (hadCompletions && oldVersion < 2 && upgradeTx) {
        const oldStore = upgradeTx.objectStore('completions');
        const getAllRequest = oldStore.getAll();
        getAllRequest.onsuccess = () => {
          const items = (getAllRequest.result ?? []) as Array<Record<string, unknown>>;
          const best = new Map<string, Record<string, unknown>>();
          for (const raw of items) {
            const item = normalizeCompletion(raw);
            const key = completionMemoryKey(item);
            const current = best.get(key);
            if (!current) {
              best.set(key, item);
              continue;
            }
            const score = (r: Record<string, unknown>) =>
              [Number(r.xpAwarded) || 0, Number(r.correctCount) || 0, String(r.completedAt ?? '')] as const;
            const a = score(item);
            const b = score(current);
            if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]) || (a[0] === b[0] && a[1] === b[1] && a[2] >= b[2])) {
              best.set(key, item);
            }
          }
          db.deleteObjectStore('completions');
          const store = db.createObjectStore('completions', { keyPath: ['languageId', 'lessonId'] });
          for (const item of best.values()) store.put(item);
        };
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open IndexedDB.'));
    request.onblocked = () => reject(new Error('IndexedDB upgrade is blocked by another tab.'));
  }).catch((error: unknown) => {
    mode = 'memory';
    throw error;
  });
  return dbPromise;
}

/** Switch to session-only storage when a write fails; never presented as durable storage. */
export function markMemoryMode(): void {
  mode = 'memory';
}

export async function getStorageMode(): Promise<StorageMode> {
  if (mode === 'memory') return 'memory';
  try {
    await openDatabase();
    mode = 'indexeddb';
  } catch {
    mode = 'memory';
  }
  return mode;
}

function memoryKey(store: StoreName, value: unknown): string {
  if (store === 'kv') return String((value as { key: string }).key);
  if (store === 'completions') return completionMemoryKey(value as LessonCompletion);
  if (store === 'attempts') {
    const record = value as { id?: number };
    if (record.id == null) {
      record.id = nextMemoryId++;
    } else if (Number.isFinite(record.id)) {
      // Imported attempts may already carry ids; never hand out a colliding auto id later.
      nextMemoryId = Math.max(nextMemoryId, Math.trunc(record.id) + 1);
    }
    return String(record.id);
  }
  return String((value as { id?: string; lessonId?: string }).id ?? (value as { lessonId?: string }).lessonId);
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  if (await getStorageMode() === 'memory') return [...memory[store].values()] as T[];
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readonly').objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result as T[]);
    request.onerror = () => reject(request.error ?? new Error(`Could not read ${store}.`));
  });
}

export async function getRecord<T>(store: StoreName, key: string | number | IDBValidKey): Promise<T | undefined> {
  if (store === 'completions') {
    const normalized = normalizeCompletionKey(key);
    if (await getStorageMode() === 'memory') return memory[store].get(`${String((normalized as [string, string])[0])}${SEED}${String((normalized as [string, string])[1])}`) as T | undefined;
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const request = db.transaction(store, 'readonly').objectStore(store).get(normalized);
      request.onsuccess = () => resolve(request.result as T | undefined);
      request.onerror = () => reject(request.error ?? new Error(`Could not read ${store}.`));
    });
  }
  if (await getStorageMode() === 'memory') return memory[store].get(String(key)) as T | undefined;
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readonly').objectStore(store).get(key as string | number);
    request.onsuccess = () => resolve(request.result as T | undefined);
    request.onerror = () => reject(request.error ?? new Error(`Could not read ${store}.`));
  });
}

export async function putRecord(store: StoreName, value: unknown): Promise<void> {
  const normalized = store === 'completions' ? normalizeCompletion(value as Record<string, unknown>) : value;
  if (await getStorageMode() === 'memory') {
    memory[store].set(memoryKey(store, normalized), normalized);
    return;
  }
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readwrite').objectStore(store).put(normalized);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error(`Could not save to ${store}.`));
  });
}

export async function deleteRecord(store: StoreName, key: string | number | IDBValidKey): Promise<void> {
  if (store === 'completions') {
    const normalized = normalizeCompletionKey(key);
    if (await getStorageMode() === 'memory') {
      memory[store].delete(`${String((normalized as [string, string])[0])}${SEED}${String((normalized as [string, string])[1])}`);
      return;
    }
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const request = db.transaction(store, 'readwrite').objectStore(store).delete(normalized);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error ?? new Error(`Could not delete from ${store}.`));
    });
  }
  if (await getStorageMode() === 'memory') {
    memory[store].delete(String(key));
    return;
  }
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readwrite').objectStore(store).delete(key as string | number);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error(`Could not delete from ${store}.`));
  });
}

export async function clearStore(store: StoreName): Promise<void> {
  if (await getStorageMode() === 'memory') {
    memory[store].clear();
    return;
  }
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readwrite').objectStore(store).clear();
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error(`Could not clear ${store}.`));
  });
}

function memorySnapshot(merged: AppSnapshot): AppSnapshot {
  const profileRecord = memory.kv.get('profile') as { key: string; value: AppSnapshot['profile'] } | undefined;
  const tombRecord = memory.kv.get(TOMBSTONE_KEY) as { key: string; value: Tombstone[] } | undefined;
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: profileRecord?.value ?? merged.profile,
    completions: [...memory.completions.values()] as unknown as AppSnapshot['completions'],
    attempts: [...memory.attempts.values()] as unknown as AppSnapshot['attempts'],
    vocabulary: [...memory.vocabulary.values()] as unknown as AppSnapshot['vocabulary'],
    sessions: [...memory.sessions.values()] as unknown as AppSnapshot['sessions'],
    deletions: mergeTombstones(tombRecord?.value, merged.deletions),
  };
}

function writeMemorySnapshot(snapshot: AppSnapshot): void {
  memory.kv.set('profile', { key: 'profile', value: snapshot.profile });
  if (snapshot.deletions !== undefined) {
    memory.kv.set(TOMBSTONE_KEY, { key: TOMBSTONE_KEY, value: mergeTombstones(snapshot.deletions, undefined) });
  }
  memory.completions = new Map(snapshot.completions.map((item) => [completionMemoryKey(item), item]));
  memory.attempts = new Map(snapshot.attempts.map((item) => [memoryKey('attempts', item), item]));
  memory.vocabulary = new Map(snapshot.vocabulary.map((item) => [String((item as { id?: unknown }).id), item]));
  memory.sessions = new Map(snapshot.sessions.map((item) => [String((item as { id?: unknown }).id), item]));
}

/**
 * Aplica um snapshot já fundado (reconcileSnapshots) ao armazenamento local
 * de forma ATÓMICA e CONSCIENTE DE ESCRITURAS CONCORRENTES:
 * numa única transação IndexedDB (todos os stores), lê o estado atual,
 * volta a fundir com o snapshot, e só então limpa e regrava. Como as
 * transações do IndexedDB são serializadas pelo browser — inclusive entre
 * separadores — nenhuma conclusão ou tentativa gravada durante a sincronização
 * se perde e nada é duplicado. No modo memória (session-only) faz o mesmo
 * sem await intermédio, portanto à prova de interleavings neste separador.
 *
 * NÃO toca nas chaves kv que não sejam o perfil (sync, sessões de lição).
 * Devolve o snapshot efetivamente persistido (pode conter escritas que
 * chegaram ao disco durante a transação).
 */
export async function applyReconciled(merged: AppSnapshot): Promise<AppSnapshot> {
  if (await getStorageMode() === 'memory') {
    const current = memorySnapshot(merged);
    const finalSnap = reconcileSnapshots(current, merged).snapshot;
    writeMemorySnapshot(finalSnap);
    return finalSnap;
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let failure: unknown = null;
    let finalSnapshot: AppSnapshot | null = null;
    const transaction = db.transaction(STORES, 'readwrite');
    const kv = transaction.objectStore('kv');
    const completionsStore = transaction.objectStore('completions');
    const attemptsStore = transaction.objectStore('attempts');
    const vocabularyStore = transaction.objectStore('vocabulary');
    const sessionsStore = transaction.objectStore('sessions');

    const profileRequest = kv.get('profile');
    const tombstonesRequest = kv.get(TOMBSTONE_KEY);
    const completionsRequest = completionsStore.getAll();
    const attemptsRequest = attemptsStore.getAll();
    const vocabularyRequest = vocabularyStore.getAll();
    const sessionsRequest = sessionsStore.getAll();

    let pending = 6;
    const fail = (error: unknown) => {
      failure = error;
      try {
        transaction.abort();
      } catch {
        /* a transação já pode ter sido abortada */
      }
    };

    const maybeApply = () => {
      pending -= 1;
      if (pending !== 0) return;
      try {
        // Tombstones locais (kv) entram na reconciliação — mesmo que o chamador
        // tenha construído o snapshot sem eles, eliminações explícitas nunca se perdem.
        const kvTombstones = (tombstonesRequest.result as { value?: Tombstone[] } | undefined)?.value;
        const current: AppSnapshot = {
          version: 1,
          exportedAt: new Date().toISOString(),
          profile: (profileRequest.result as { key: string; value: AppSnapshot['profile'] } | undefined)?.value ?? merged.profile,
          completions: completionsRequest.result as AppSnapshot['completions'],
          attempts: attemptsRequest.result as AppSnapshot['attempts'],
          vocabulary: vocabularyRequest.result as AppSnapshot['vocabulary'],
          sessions: sessionsRequest.result as AppSnapshot['sessions'],
          deletions: mergeTombstones(kvTombstones, merged.deletions),
        };
        const finalSnap = reconcileSnapshots(current, merged).snapshot;
        finalSnapshot = finalSnap;
        for (const store of [completionsStore, attemptsStore, vocabularyStore, sessionsStore]) store.clear();
        kv.put({ key: 'profile', value: finalSnap.profile });
        kv.put({ key: TOMBSTONE_KEY, value: finalSnap.deletions ?? [] });
        for (const item of finalSnap.completions) completionsStore.put(normalizeCompletion(item as unknown as Record<string, unknown>));
        for (const item of finalSnap.attempts) attemptsStore.put(item);
        for (const item of finalSnap.vocabulary) vocabularyStore.put(item);
        for (const item of finalSnap.sessions) sessionsStore.put(item);
      } catch (error) {
        fail(error);
      }
    };

    profileRequest.onsuccess = maybeApply;
    tombstonesRequest.onsuccess = maybeApply;
    completionsRequest.onsuccess = maybeApply;
    attemptsRequest.onsuccess = maybeApply;
    vocabularyRequest.onsuccess = maybeApply;
    sessionsRequest.onsuccess = maybeApply;

    profileRequest.onerror = () => fail(profileRequest.error);
    tombstonesRequest.onerror = () => fail(tombstonesRequest.error);
    completionsRequest.onerror = () => fail(completionsRequest.error);
    attemptsRequest.onerror = () => fail(attemptsRequest.error);
    vocabularyRequest.onerror = () => fail(vocabularyRequest.error);
    sessionsRequest.onerror = () => fail(sessionsRequest.error);

    transaction.oncomplete = () => resolve(finalSnapshot as unknown as AppSnapshot);
    transaction.onabort = () => {
      // Nada foi gravado — o estado anterior mantém-se intacto (garantias da transação).
      reject(failure ?? transaction.error ?? new Error('A reconciliação foi abortada pelo browser.'));
    };
    transaction.onerror = () => {
      if (!failure) failure = transaction.error ?? new Error('A transação de reconciliação falhou.');
    };
  });
}

export interface SnapshotRecords {
  profile: unknown;
  completions: unknown[];
  attempts: unknown[];
  vocabulary: unknown[];
  sessions: unknown[];
}

export interface ReplaceAllOptions {
  /** Kv keys to carry over (e.g. the sync preference) so a data restore never silently drops the account link. */
  preserveKvKeys?: string[];
  /** Kv key prefixes to carry over (e.g. 'lesson-session:') so a restore never silently drops in-progress work. */
  preserveKvPrefixes?: string[];
}

async function readKvRecordsByPrefix(prefixes: string[]): Promise<Map<string, unknown>> {
  const preserved = new Map<string, unknown>();
  if (prefixes.length === 0) return preserved;
  if (await getStorageMode() === 'memory') {
    for (const [key, record] of memory.kv) {
      if (prefixes.some((prefix) => key.startsWith(prefix))) preserved.set(key, record);
    }
    return preserved;
  }
  const records = await getAll<KvRecord<unknown>>('kv').catch(() => [] as KvRecord<unknown>[]);
  for (const record of records) {
    if (prefixes.some((prefix) => record.key.startsWith(prefix))) preserved.set(record.key, { key: record.key, value: record.value });
  }
  return preserved;
}

async function readKvRecords(keys: string[]): Promise<Map<string, unknown>> {
  const preserved = new Map<string, unknown>();
  if (keys.length === 0) return preserved;
  if (await getStorageMode() === 'memory') {
    for (const key of keys) {
      const record = memory.kv.get(key);
      if (record) preserved.set(key, record);
    }
    return preserved;
  }
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('kv', 'readonly');
    const store = transaction.objectStore('kv');
    for (const key of keys) {
      const request = store.get(key);
      request.onsuccess = () => {
        if (request.result !== undefined) preserved.set(key, request.result);
      };
    }
    transaction.oncomplete = () => resolve(preserved);
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not read preferences before restore.'));
  });
}

/** Replaces all local data in one transaction so a failed import cannot leave a partial restore. */
export async function replaceAll(data: SnapshotRecords, options: ReplaceAllOptions = {}): Promise<void> {
  const preserved = await readKvRecords(options.preserveKvKeys ?? []);
  for (const [key, record] of await readKvRecordsByPrefix(options.preserveKvPrefixes ?? [])) preserved.set(key, record);
  if (await getStorageMode() === 'memory') {
    const next = {
      kv: new Map<string, unknown>([['profile', { key: 'profile', value: data.profile }]]),
      completions: new Map<string, unknown>(),
      attempts: new Map<string, unknown>(),
      vocabulary: new Map<string, unknown>(),
      sessions: new Map<string, unknown>(),
    };
    for (const [key, record] of preserved) next.kv.set(key, record);
    for (const raw of data.completions) {
      const item = normalizeCompletion(raw as Record<string, unknown>);
      next.completions.set(completionMemoryKey(item as unknown as LessonCompletion), item);
    }
    for (const item of data.attempts) next.attempts.set(memoryKey('attempts', item), item);
    for (const item of data.vocabulary) next.vocabulary.set(memoryKey('vocabulary', item), item);
    for (const item of data.sessions) next.sessions.set(memoryKey('sessions', item), item);
    memory.kv = next.kv as typeof memory.kv;
    memory.completions = next.completions as typeof memory.completions;
    memory.attempts = next.attempts as typeof memory.attempts;
    memory.vocabulary = next.vocabulary as typeof memory.vocabulary;
    memory.sessions = next.sessions as typeof memory.sessions;
    return;
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORES, 'readwrite');
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not replace local data.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Data replacement was aborted.'));
    try {
      for (const store of STORES) transaction.objectStore(store).clear();
      transaction.objectStore('kv').put({ key: 'profile', value: data.profile });
      for (const record of preserved.values()) transaction.objectStore('kv').put(record);
      for (const raw of data.completions) transaction.objectStore('completions').put(normalizeCompletion(raw as Record<string, unknown>));
      for (const item of data.attempts) transaction.objectStore('attempts').put(item);
      for (const item of data.vocabulary) transaction.objectStore('vocabulary').put(item);
      for (const item of data.sessions) transaction.objectStore('sessions').put(item);
    } catch (error) {
      // A synchronous failure (e.g. an item without the store's keyPath) must abort,
      // otherwise the queued clear() requests would wipe existing data.
      try {
        transaction.abort();
      } catch {
        // The transaction may already have finished aborting.
      }
      reject(error);
    }
  });
}

/**
 * Atomically records a lesson completion and the vocabulary it introduces.
 * Uses `add` for the completion record, so a completion that already exists
 * (same lessonId) aborts the whole transaction instead of awarding XP twice —
 * even across tabs. Existing vocabulary is kept untouched: finishing a lesson
 * must not erase review progress of a word the learner already has.
 * Returns 'exists' when the lesson was already recorded.
 */
export async function commitCompletion(completion: unknown, vocabulary: unknown[]): Promise<'added' | 'exists'> {
  const normalized = normalizeCompletion((completion ?? {}) as Record<string, unknown>);
  const key = completionMemoryKey(normalized as unknown as LessonCompletion);
  if (await getStorageMode() === 'memory') {
    if (memory.completions.has(key)) return 'exists';
    memory.completions.set(key, normalized);
    for (const item of vocabulary) {
      const id = memoryKey('vocabulary', item);
      if (!memory.vocabulary.has(id)) memory.vocabulary.set(id, item);
    }
    return 'added';
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    let outcome: 'added' | 'exists' = 'added';
    let failure: unknown = null;
    const transaction = db.transaction(['completions', 'vocabulary'], 'readwrite');
    const completions = transaction.objectStore('completions');
    const vocabularyStore = transaction.objectStore('vocabulary');
    const addRequest = completions.add(normalized);
    addRequest.onerror = () => {
      if ((addRequest.error as DOMException | null)?.name === 'ConstraintError') {
        // Deliberate: leave the error unhandled so the transaction aborts and
        // the vocabulary writes roll back with it.
        outcome = 'exists';
        return;
      }
      failure = addRequest.error ?? new Error('Could not save the lesson completion.');
    };
    for (const item of vocabulary) {
      const id = (item as { id?: unknown }).id;
      if (typeof id !== 'string' && typeof id !== 'number') {
        failure = new Error('Vocabulary item is missing its id.');
        transaction.abort();
        continue;
      }
      const getRequest = vocabularyStore.get(id);
      getRequest.onsuccess = () => {
        // If the completion already exists, the transaction is aborting — do not queue new writes.
        if (outcome !== 'added' || failure) return;
        if (getRequest.result === undefined) {
          try {
            vocabularyStore.put(item);
          } catch (error) {
            failure = error;
          }
        }
      };
      getRequest.onerror = () => {
        failure = getRequest.error ?? new Error('Could not check the lesson vocabulary.');
      };
    }
    transaction.oncomplete = () => resolve(outcome);
    transaction.onabort = () => {
      if (outcome === 'exists') {
        resolve('exists');
        return;
      }
      reject(failure ?? transaction.error ?? new Error('Completion was aborted by the browser.'));
    };
    transaction.onerror = () => {
      // Request errors already abort the transaction; this only surfaces unexpected failures.
      if (outcome !== 'exists' && !failure) failure = transaction.error ?? new Error('Completion transaction failed.');
    };
  });
}

export interface KvRecord<T> {
  key: string;
  value: T;
}

export async function readKv<T>(key: string): Promise<T | undefined> {
  const record = await getRecord<KvRecord<T>>('kv', key);
  return record?.value;
}

export async function writeKv<T>(key: string, value: T): Promise<void> {
  await putRecord('kv', { key, value } satisfies KvRecord<T>);
}

export function describeStorageError(error: unknown): string {
  return error instanceof Error ? error.message : 'Erro desconhecido ao guardar dados.';
}
