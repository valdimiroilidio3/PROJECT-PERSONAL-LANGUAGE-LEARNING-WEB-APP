/**
 * Migração v1 → v2 do store `completions`.
 *
 * v1: keyPath 'lessonId' — duas conclusões com o mesmo lessonId em idiomas
 *     diferentes colidiam no armazenamento (a nuvem preservava ambas, o IDB local não).
 * v2: keyPath composto ['languageId', 'lessonId'] — ambas persistem; registos
 *     sem idioma contam como 'en'; duplicados após normalização ficam com a de maior XP.
 *
 * Este ficheiro cria explicitamente a base v1 com o esquema antigo, semeia
 * dados "de utilizador real", fecha e reabre pela lib (que abre em v2).
 */
import { describe, expect, it } from 'vitest';
import type { LessonCompletion } from '../lib/types';

const LESSON = {
  completedAt: '2026-11-01T10:00:00.000Z',
  correctCount: 7,
  totalExercises: 7,
  durationMs: 60_000,
  mistakes: [] as never[],
};

async function createV1Database() {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('lumio-learning', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('kv', { keyPath: 'key' });
      db.createObjectStore('completions', { keyPath: 'lessonId' });
      db.createObjectStore('attempts', { keyPath: 'id', autoIncrement: true });
      db.createObjectStore('vocabulary', { keyPath: 'id' });
      db.createObjectStore('sessions', { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(['completions'], 'readwrite');
      const store = tx.objectStore('completions');
      // 1) legacy SEM languageId (o formato guardado pelas versões antigas da app)
      store.put({ lessonId: 'greetings', xpAwarded: 25, ...LESSON });
      // 2) registo já gravado COM languageId explícito (versões recentes)
      store.put({ lessonId: 'cafe', languageId: 'es', xpAwarded: 33, ...LESSON });
      // 3) conclusão escrita antes do fix de idempotência — sobra a última escrita
      store.put({ lessonId: 'dup', xpAwarded: 40, completedAt: '2026-11-02T10:00:00.000Z', correctCount: 6, totalExercises: 7, durationMs: 1, mistakes: [] });
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
    request.onerror = () => reject(request.error ?? new Error('open v1 failed'));
  });
}

describe('migração v1 → v2 (chave composta idioma + lição)', () => {
  it('preserva todas as conclusões e XP sem duplicar', async () => {
    await createV1Database();

    // Abrir pela lib com o esquema novo (v2) — dispara o onupgradeneeded agora.
    const db = await import('../lib/db');
    const all = await db.getAll<LessonCompletion>('completions');
    const key = (item: { languageId?: string; lessonId: string }) => `${item.languageId ?? 'en'} ${item.lessonId}`;
    const keys = all.map(key).sort();

    expect(keys).toContain('en greetings');
    expect(keys).toContain('es cafe');
    expect(keys).toContain('en dup');
    expect(all).toHaveLength(3);

    // Registos legacy contam como 'en'; registos com idioma explícito sobrevivem intactos.
    const enGreeting = all.find((item) => item.lessonId === 'greetings' && item.languageId === 'en');
    expect(enGreeting?.xpAwarded).toBe(25);
    const esCafe = all.find((item) => item.lessonId === 'cafe' && item.languageId === 'es');
    expect(esCafe?.xpAwarded).toBe(33);

    // O duplicado mantido pós-normalização não perdeu XP nem foi inflacionado.
    const dup = all.find((item) => item.lessonId === 'dup');
    expect(dup?.xpAwarded).toBe(40);

    // getRecord legacy (string) continua a funcionar, mapeando para 'en'.
    const legacyRead = await db.getRecord<LessonCompletion>('completions', 'greetings');
    expect(legacyRead?.languageId).toBe('en');

    // commitCompletion com a mesma lição noutro idioma é aceito; no mesmo idioma é recusado.
    const outcomeOther = await db.commitCompletion(
      { languageId: 'fr', lessonId: 'greetings', completedAt: '2026-11-03T10:00:00.000Z', correctCount: 7, totalExercises: 7, xpAwarded: 25, durationMs: 1, mistakes: [] },
      [],
    );
    expect(outcomeOther).toBe('added');
    const outcomeSame = await db.commitCompletion(
      { languageId: 'es', lessonId: 'cafe', completedAt: '2026-11-04T10:00:00.000Z', correctCount: 7, totalExercises: 7, xpAwarded: 999, durationMs: 1, mistakes: [] },
      [],
    );
    expect(outcomeSame).toBe('exists');
    // XP original do 'es' intacto.
    const esAfter = (await db.getAll<LessonCompletion>('completions')).find((item) => item.languageId === 'es' && item.lessonId === 'cafe');
    expect(esAfter?.xpAwarded).toBe(33);
  });
});
