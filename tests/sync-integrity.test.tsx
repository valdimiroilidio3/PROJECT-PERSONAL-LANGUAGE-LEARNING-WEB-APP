// @vitest-environment jsdom
/**
 * Integração do fluxo de sincronização através do AppProvider real:
 *  - cursor nulo NÃO substitui o progresso local (reconcilia, nunca apaga);
 *  - uma eliminação local propaga-se como tombstone no snapshot enviado à nuvem;
 *  - duas chamadas concorrentes a syncNow nunca executam PUTs em simultâneo.
 */
import { cleanup, render, waitFor } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSnapshot } from '../lib/types';

const USER = { id: 'user-1' };
vi.mock('../lib/auth-client', () => ({
  authClient: {
    useSession: () => ({ data: { user: USER } }),
    getSession: vi.fn(async () => ({ data: { user: USER } })),
    signOut: vi.fn(async () => undefined),
  },
}));

import { AppProvider, useApp } from '../components/AppContext';
import { replaceAll, writeKv } from '../lib/db';
import { TOMBSTONE_KEY } from '../lib/tombstones';
import { SYNC_FLAG_KEY } from '../lib/sync';

type AppApi = ReturnType<typeof useApp>;
let latest: AppApi | null = null;

function Probe({ children }: { children?: ReactNode }) {
  const app = useApp();
  useEffect(() => {
    latest = app;
  }, [app]);
  if (!app.ready) return null;
  return <>{children ?? <output data-testid="sync-state">{app.syncState}</output>}</>;
}

const profile = {
  onboarded: true,
  nativeLanguage: 'pt' as const,
  targetLanguage: 'en' as const,
  level: 'beginner' as const,
  goal: 'everyday' as const,
  dailyGoalMinutes: 10 as const,
  createdAt: '2026-10-01T00:00:00.000Z',
};

const cloudCompletion = {
  languageId: 'en' as const,
  lessonId: 'cloud-lesson',
  completedAt: '2026-11-15T10:00:00.000Z',
  correctCount: 7,
  totalExercises: 7,
  xpAwarded: 25,
  durationMs: 60_000,
  mistakes: [],
};
const localCompletion = { ...cloudCompletion, lessonId: 'local-lesson', xpAwarded: 15 };

const cloudWord = {
  id: 'en:cloudword',
  languageId: 'en' as const,
  term: 'cloudword',
  translation: 'palavra-nuvem',
  example: 'example',
  context: 'teste',
  familiarity: 1,
  lastReviewedAt: null,
  nextReviewAt: '2026-11-05T10:00:00.000Z',
  correctCount: 1,
  incorrectCount: 0,
  source: 'lesson' as const,
  lessonId: 'cloud-lesson',
  createdAt: '2026-11-10T10:00:00.000Z',
};

const remoteSnapshot: AppSnapshot = {
  version: 1,
  exportedAt: '2026-11-20T10:00:00.000Z',
  profile,
  completions: [cloudCompletion],
  attempts: [],
  vocabulary: [cloudWord],
  sessions: [],
};

let putBodies: Array<Record<string, unknown>> = [];
let putInFlight = 0;
let maxPutInFlight = 0;

function mockFetch() {
  putBodies = [];
  putInFlight = 0;
  maxPutInFlight = 0;
  global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    if (url.startsWith('/api/snapshot') && method === 'GET') {
      return new Response(JSON.stringify({ snapshot: remoteSnapshot, updatedAt: '2026-11-20T10:00:00.000Z' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.startsWith('/api/snapshot') && method === 'PUT') {
      putInFlight += 1;
      maxPutInFlight = Math.max(maxPutInFlight, putInFlight);
      putBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      await new Promise((resolve) => setTimeout(resolve, 20)); // janela para detetar sobreposição
      putInFlight -= 1;
      return new Response(JSON.stringify({ ok: true, updatedAt: '2026-11-26T12:00:00.000Z' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    throw new Error(`fetch inesperado: ${method} ${url}`);
  }) as unknown as typeof fetch;
}

beforeEach(async () => {
  mockFetch();
  await replaceAll({
    profile,
    completions: [localCompletion],
    attempts: [],
    vocabulary: [],
    sessions: [],
  });
  await writeKv(SYNC_FLAG_KEY, true);
  // NOTA: sem writeKv('sync-last-at') — cursor NULO de propósito.
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('sincronização — integridade através do provider', () => {
  it('cursor nulo: reconcilia sem descartar o progresso local nem o da nuvem', async () => {
    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(latest?.ready).toBe(true));
    await waitFor(() => expect(latest?.syncState).toBe('synced'));

    const lessons = latest!.allCompletions.map((item) => item.lessonId).sort();
    expect(lessons).toEqual(['cloud-lesson', 'local-lesson']);
    expect(latest!.allVocabulary.map((item) => item.id)).toEqual(['en:cloudword']);
    expect(latest!.lastSyncedAt).toBe('2026-11-26T12:00:00.000Z');
    expect(putBodies.length).toBeGreaterThanOrEqual(1);
  }, 20_000);


  it('conflito CAS no PUT: refaz a fusão contra a cópia mais recente e confirma sem perder dados', async () => {
    const T1 = '2026-11-20T10:00:00.000Z';
    const T2 = '2026-11-26T09:00:00.000Z';
    const T3 = '2026-11-26T12:00:00.000Z';
    const otherDeviceCompletion = { ...cloudCompletion, lessonId: 'other-device-lesson', xpAwarded: 15 };
    const remoteSnapshot2 = { ...remoteSnapshot, exportedAt: T2, completions: [cloudCompletion, otherDeviceCompletion] };
    let putCount = 0;
    let getCount = 0;
    putBodies = [];
    global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url.startsWith('/api/snapshot') && method === 'GET') {
        getCount += 1;
        const payload = getCount === 1
          ? { snapshot: remoteSnapshot, updatedAt: T1 }
          : { snapshot: remoteSnapshot2, updatedAt: T2 };
        return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.startsWith('/api/snapshot') && method === 'PUT') {
        putBodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
        putCount += 1;
        if (putCount === 1) {
          return new Response(JSON.stringify({ error: 'Outro dispositivo sincronizou entretanto.', conflict: true, updatedAt: T2 }), { status: 409, headers: { 'content-type': 'application/json' } });
        }
        return new Response(JSON.stringify({ ok: true, updatedAt: T3 }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      throw new Error(`fetch inesperado: ${method} ${url}`);
    }) as unknown as typeof fetch;

    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(latest?.ready).toBe(true));
    await waitFor(() => expect(latest?.syncState).toBe('synced'));

    // Nada se perdeu: local + nuvem v1 + nuvem v2 (o outro dispositivo).
    const lessons = latest!.allCompletions.map((item) => item.lessonId).sort();
    expect(lessons).toEqual(['cloud-lesson', 'local-lesson', 'other-device-lesson']);

    expect(putBodies.length).toBeGreaterThanOrEqual(2);
    expect(putBodies[0].expectedUpdatedAt).toBe(T1);
    expect(putBodies[1].expectedUpdatedAt).toBe(T2);
    const secondSnapshot = putBodies[1].snapshot as AppSnapshot;
    expect(secondSnapshot.completions.map((item) => item.lessonId).sort()).toEqual(['cloud-lesson', 'local-lesson', 'other-device-lesson']);
    expect(latest!.lastSyncedAt).toBe(T3);
  }, 20_000);

  it('primeira criação concorrente informa o conflito sem apagar o progresso e permite nova sincronização', async () => {
    let getCount = 0;
    global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (String(input).startsWith('/api/snapshot') && method === 'GET') {
        getCount += 1;
        if (getCount === 1) return new Response(null, { status: 404 });
        return new Response(JSON.stringify({ snapshot: remoteSnapshot, updatedAt: '2026-11-20T10:00:00.000Z' }), { status: 200 });
      }
      if (method === 'PUT') {
        const body = JSON.parse(String(init?.body));
        if (!body.expectedUpdatedAt) return new Response(JSON.stringify({ conflict: true, error: 'Outro dispositivo sincronizou entretanto. Tenta novamente para reconciliar os dados.' }), { status: 409 });
        putBodies.push(body);
        return new Response(JSON.stringify({ ok: true, updatedAt: '2026-11-26T12:00:00.000Z' }), { status: 200 });
      }
      throw new Error('Pedido inesperado');
    }) as unknown as typeof fetch;
    putBodies = [];
    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(latest?.ready).toBe(true));
    await waitFor(() => expect(latest?.syncState).toBe('idle'));
    getCount = 0;
    await latest!.syncNow();
    await waitFor(() => expect(latest?.syncState).toBe('error'));
    expect(latest!.allCompletions.map((item) => item.lessonId)).toContain('local-lesson');
    expect(latest!.syncError).toContain('Tenta novamente');
    await latest!.syncNow();
    await waitFor(() => expect(latest?.syncState).toBe('synced'));
    expect(latest!.allCompletions.map((item) => item.lessonId).sort()).toEqual(['cloud-lesson', 'local-lesson']);
    expect((putBodies[0].snapshot as AppSnapshot).completions.map((item) => item.lessonId).sort()).toEqual(['cloud-lesson', 'local-lesson']);
  }, 20_000);

  it('eliminação local antes da ativação suprime a palavra da nuvem na primeira sincronização', async () => {
    await writeKv(TOMBSTONE_KEY, [{ entity: 'vocabulary', id: 'en:cloudword', languageId: 'en', deletedAt: '2026-11-22T10:00:00.000Z' }]);
    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(latest?.ready).toBe(true));
    await waitFor(() => expect(latest?.syncState).toBe('synced'));

    expect(latest!.allVocabulary).toHaveLength(0);
    // o snapshot enviado à nuvem transporta o tombstone — a eliminação propaga-se
    const sent = putBodies.map((body) => (body.snapshot as AppSnapshot).deletions ?? []);
    expect(sent.some((deletions) => deletions.some((item) => item.id === 'en:cloudword'))).toBe(true);
  }, 20_000);

  it('eliminação via deleteVocabulary propaga-se como tombstone no próximo sync', async () => {
    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(latest?.ready).toBe(true));
    await waitFor(() => expect(latest?.syncState).toBe('synced'));
    expect(latest!.allVocabulary.map((item) => item.id)).toContain('en:cloudword');

    await latest!.deleteVocabulary('en:cloudword');
    await waitFor(() => expect(latest!.allVocabulary).toHaveLength(0));
    expect(latest!.tombstones.some((item) => item.id === 'en:cloudword')).toBe(true);

    putBodies = [];
    await latest!.syncNow();
    const sentDeletions = putBodies.flatMap((body) => (body.snapshot as AppSnapshot).deletions ?? []);
    expect(sentDeletions.some((item) => item.id === 'en:cloudword')).toBe(true);
  }, 20_000);

  it('falha APÓS persistência local mas ANTES da confirmação da nuvem: cursor não avança, local intacto', async () => {
    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(latest?.ready).toBe(true));
    await waitFor(() => expect(latest?.syncState).toBe('synced'));
    const cursorAfterMount = latest!.lastSyncedAt;

    // PUT passa a falhar — a nuvem não confirma.
    const okFetch = global.fetch;
    global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url.startsWith('/api/snapshot') && method === 'PUT') {
        return new Response(JSON.stringify({ error: 'boom' }), { status: 500, headers: { 'content-type': 'application/json' } });
      }
      return okFetch(input, init);
    }) as unknown as typeof fetch;

    await latest!.syncNow();
    await waitFor(() => expect(latest!.syncState).toBe('error'));
    expect(latest!.lastSyncedAt).toBe(cursorAfterMount); // cursor NÃO avançou
    expect(latest!.allCompletions.map((item) => item.lessonId).sort()).toEqual(['cloud-lesson', 'local-lesson']);

    // Recuperação: PUT volta a funcionar e o sync repete-se em segurança.
    global.fetch = okFetch;
    await latest!.syncNow();
    await waitFor(() => expect(latest!.syncState).toBe('synced'));
    expect(latest!.allCompletions.map((item) => item.lessonId).sort()).toEqual(['cloud-lesson', 'local-lesson']);
  }, 20_000);

  it('falha de leitura na abertura não é confundida com nuvem vazia', async () => {
    global.fetch = vi.fn(async () => new Response(JSON.stringify({ error: 'nuvem indisponível' }), { status: 503, headers: { 'content-type': 'application/json' } })) as unknown as typeof fetch;
    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(latest?.syncState).toBe('error'));
    expect(latest!.syncError).toContain('nuvem indisponível');
    expect(latest!.allCompletions.map((item) => item.lessonId)).toContain('local-lesson');
  }, 20_000);

  it('falha de leitura da nuvem durante o sync: erro visível, dados locais intactos', async () => {
    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(latest?.ready).toBe(true));
    await waitFor(() => expect(latest?.syncState).toBe('synced'));

    const okFetch = global.fetch;
    global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url.startsWith('/api/snapshot') && method === 'GET') {
        return new Response(JSON.stringify({ error: 'network down' }), { status: 503, headers: { 'content-type': 'application/json' } });
      }
      return okFetch(input, init);
    }) as unknown as typeof fetch;

    await latest!.syncNow();
    await waitFor(() => expect(latest!.syncState).toBe('error'));
    expect(latest!.allCompletions.map((item) => item.lessonId).sort()).toEqual(['cloud-lesson', 'local-lesson']);
  }, 20_000);

  it('duas sincronizações concorrentes nunca executam PUTs em simultâneo', async () => {
    render(<AppProvider><Probe /></AppProvider>);
    await waitFor(() => expect(latest?.ready).toBe(true));
    await waitFor(() => expect(latest?.syncState).toBe('synced'));

    await Promise.all([latest!.syncNow(), latest!.syncNow()]);
    expect(maxPutInFlight).toBe(1);
    // os dados locais continuam íntegros depois das duas passagens
    expect(latest!.allCompletions.map((item) => item.lessonId).sort()).toEqual(['cloud-lesson', 'local-lesson']);
  }, 20_000);
});
