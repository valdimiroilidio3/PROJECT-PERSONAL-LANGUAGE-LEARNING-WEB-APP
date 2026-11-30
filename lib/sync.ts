import { createSnapshot, parseSnapshot } from './backup';
import type { AppSnapshot, Attempt, LessonCompletion, Profile, TutorSession, VocabularyItem, Tombstone } from './types';

/** Chaves kv locais para a sincronização com a nuvem. */
export const SYNC_FLAG_KEY = 'sync-enabled';
export const SYNC_CURSOR_KEY = 'sync-last-at'; // ISO da última sincronização confirmada

export type SyncDecision = 'push' | 'pull';

/**
 * Regra histórica de resolução de conflitos — mantida apenas como referência
 * descritiva e para compatibilidade de testes. NÃO é usada para descartar
 * dados: a sincronização real reconcilia os dois lados com união por
 * identidade (ver lib/reconcile.ts). Em particular, `cursor: null` nunca é
 * prova de que a nuvem vence; significa apenas "ainda não confirmámos uma
 * sincronização completa", e o tratamento é reconciliar, não substituir.
 */
export function decideSync(lastSyncedAt: string | null, remoteUpdatedAt: string | null): SyncDecision {
  if (!remoteUpdatedAt) return 'push';
  if (!lastSyncedAt) return 'pull';
  return remoteUpdatedAt > lastSyncedAt ? 'pull' : 'push';
}

/** Constrói o snapshot que representa o estado local. */
export function snapshotFromState(state: {
  profile: Profile;
  completions: LessonCompletion[];
  attempts: Attempt[];
  vocabulary: VocabularyItem[];
  sessions: TutorSession[];
  deletions?: Tombstone[];
}): AppSnapshot {
  return createSnapshot({ ...state, deletions: state.deletions ?? [] });
}

interface RemotePayload {
  snapshot: AppSnapshot;
  updatedAt: string;
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    if (typeof data.error === 'string' && data.error.length > 0) return data.error;
  } catch {
    /* corpo não JSON */
  }
  return fallback;
}

/** GET /api/snapshot → payload, `null` quando ainda não há dados na nuvem; lança noutras falhas. */
export async function fetchRemoteSnapshot(): Promise<RemotePayload | null> {
  const response = await fetch('/api/snapshot', { credentials: 'same-origin' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(await errorMessage(response, 'Não foi possível ler os dados da nuvem.'));
  const data = (await response.json()) as { snapshot?: unknown; updatedAt?: string };
  if (typeof data.updatedAt !== 'string') throw new Error('Resposta inválida do servidor de sincronização.');
  return { snapshot: parseSnapshot(JSON.stringify(data.snapshot)), updatedAt: data.updatedAt };
}

/** Erro de conflito de escrita condicional (CAS): outro dispositivo escreveu entre a leitura e a confirmação. */
export class SnapshotConflictError extends Error {
  readonly updatedAt: string | null;
  constructor(message: string, updatedAt: string | null) {
    super(message);
    this.name = 'SnapshotConflictError';
    this.updatedAt = updatedAt;
  }
}

/** PUT /api/snapshot — envia o estado local para a nuvem; lança em caso de falha. */
export async function pushRemoteSnapshot(snapshot: AppSnapshot, expectedUpdatedAt?: string | null): Promise<string> {
  const response = await fetch('/api/snapshot', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(expectedUpdatedAt ? { snapshot, expectedUpdatedAt } : { snapshot }),
  });
  if (response.status === 409) {
    const data = (await response.json().catch(() => ({}))) as { error?: string; updatedAt?: string | null };
    throw new SnapshotConflictError(data.error ?? 'Outro dispositivo sincronizou entretanto.', typeof data.updatedAt === 'string' ? data.updatedAt : null);
  }
  if (!response.ok) throw new Error(await errorMessage(response, 'Não foi possível enviar os dados para a nuvem.'));
  const data = (await response.json().catch(() => ({}))) as { updatedAt?: string };
  return data.updatedAt ?? new Date().toISOString();
}

/** DELETE /api/snapshot — apaga a cópia na nuvem (destrutivo; a interface de definições já não expõe este fluxo). */
export async function deleteRemoteSnapshot(): Promise<void> {
  const response = await fetch('/api/snapshot', { method: 'DELETE', credentials: 'same-origin' });
  if (!response.ok && response.status !== 404) {
    throw new Error(await errorMessage(response, 'Não foi possível apagar os dados da nuvem.'));
  }
}
