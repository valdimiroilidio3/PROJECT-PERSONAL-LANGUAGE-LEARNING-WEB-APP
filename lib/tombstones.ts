import type { Tombstone } from './types';

/**
 * Eliminações distribuídas (tombstones).
 *
 * Mecanismo mínimo e deliberadamente pequeno — NÃO é um sistema de eventos:
 * um registo eliminado explicitamente fica marcado; a reconciliação remove
 * as cópias vivas correspondentes e propaga o marcador.
 *
 * Regras:
 *  - União por (entity, id); em duplicado fica o `deletedAt` mais recente.
 *  - Tombstones nunca são purgados automaticamente. Só uma política futura
 *    explícita (com confirmação de sincronização) poderá removê-los.
 *  - Backups antigos sem `deletions` apenas não contribuem eliminações —
 *    os seus registos vivos continuam sujeitos aos tombstones do outro lado.
 */

/** Chave kv local onde os tombstones ficam persistidos (e de onde a app constrói os snapshots). */
export const TOMBSTONE_KEY = 'vocab-tombstones';

const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Valida a forma de um candidato a tombstone. Devolve o tombstone normalizado ou null. Nunca lança. */
export function parseTombstone(candidate: unknown): Tombstone | null {
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) return null;
  const value = candidate as Record<string, unknown>;
  if (value.entity !== 'vocabulary') return null;
  if (typeof value.id !== 'string' || value.id.trim().length === 0) return null;
  if (typeof value.deletedAt !== 'string' || Number.isNaN(Date.parse(value.deletedAt))) return null;
  if (value.languageId !== undefined && typeof value.languageId !== 'string') return null;
  return {
    entity: 'vocabulary',
    id: value.id,
    ...(typeof value.languageId === 'string' ? { languageId: value.languageId as Tombstone['languageId'] } : {}),
    deletedAt: value.deletedAt,
  };
}

/** União determinística: por (entity, id), vence o `deletedAt` mais recente; ordenação final estável. */
export function mergeTombstones(
  local: readonly Tombstone[] | undefined,
  remote: readonly Tombstone[] | undefined,
): Tombstone[] {
  const byKey = new Map<string, Tombstone>();
  for (const item of [...(local ?? []), ...(remote ?? [])]) {
    const key = `${item.entity} ${item.id}`;
    const existing = byKey.get(key);
    if (!existing || cmpStr(existing.deletedAt, item.deletedAt) < 0) byKey.set(key, item);
  }
  return [...byKey.values()].sort((a, b) => cmpStr(a.entity, b.entity) || cmpStr(a.id, b.id));
}

/** Ids eliminados para uma entidade — usado pela reconciliação para suprimir registos vivos. */
export function tombstoneIdSet(tombstones: readonly Tombstone[] | undefined, entity: Tombstone['entity']): Set<string> {
  const ids = new Set<string>();
  for (const item of tombstones ?? []) {
    if (item.entity === entity) ids.add(item.id);
  }
  return ids;
}
