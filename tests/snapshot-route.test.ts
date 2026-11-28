import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSnapshot } from '../lib/types';

// ---- mocks: auth e base de dados são substituídos; nada de rede real ----
const getAuthMock = vi.fn();
const sqlMock = vi.fn();
vi.mock('@/lib/auth', () => ({ getAuth: () => getAuthMock() }));
vi.mock('@neondatabase/serverless', () => ({ neon: () => sqlMock }));

import { DELETE, GET, PUT } from '../app/api/snapshot/route';

const snapshot: AppSnapshot = {
  version: 1,
  exportedAt: '2026-11-28T10:00:00.000Z',
  profile: {
    onboarded: true,
    nativeLanguage: 'pt',
    targetLanguage: 'en',
    level: 'beginner',
    goal: 'everyday',
    dailyGoalMinutes: 10,
    createdAt: '2026-11-01T00:00:00.000Z',
  },
  completions: [],
  attempts: [],
  vocabulary: [],
  sessions: [],
};

function signedIn() {
  getAuthMock.mockReturnValue({ getSession: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }) });
}

function signedOut() {
  getAuthMock.mockReturnValue({ getSession: vi.fn().mockResolvedValue({ data: null }) });
}

function sqlResponds(handler: (query: string) => unknown[]) {
  sqlMock.mockImplementation(async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = Array.from(strings).join('?');
    void values;
    return handler(query);
  });
}

describe('/api/snapshot — rotas de sincronização', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATABASE_URL = 'postgres://fake:fake@fake.neon.tech/neondb?sslmode=require';
  });

  it('GET sem Neon Auth configurado → 503 honesto', async () => {
    getAuthMock.mockReturnValue(null);
    const response = await GET();
    expect(response.status).toBe(503);
  });

  it('GET sem sessão → 401', async () => {
    signedOut();
    const response = await GET();
    expect(response.status).toBe(401);
  });

  it('GET sem DATABASE_URL → 503', async () => {
    signedIn();
    delete process.env.DATABASE_URL;
    const response = await GET();
    expect(response.status).toBe(503);
  });

  it('GET sem linhas na nuvem → 404', async () => {
    signedIn();
    sqlResponds(() => []);
    const response = await GET();
    expect(response.status).toBe(404);
  });

  it('GET com linha guardada → 200 com o snapshot', async () => {
    signedIn();
    sqlResponds((query) => {
      if (query.includes('SELECT')) return [{ snapshot, updated_at: '2026-11-28T10:05:00.000Z' }];
      return [];
    });
    const response = await GET();
    expect(response.status).toBe(200);
    const body = (await response.json()) as { snapshot: AppSnapshot; updatedAt: string };
    expect(body.snapshot.exportedAt).toBe(snapshot.exportedAt);
    expect(body.updatedAt).toContain('2026-11-28');
  });

  it('PUT com corpo inválido → 400 sem tocar na base', async () => {
    signedIn();
    const request = new Request('http://localhost/api/snapshot', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ snapshot: { version: 99 } }),
    });
    const response = await PUT(request);
    expect(response.status).toBe(400);
    expect(sqlMock).not.toHaveBeenCalled();
  });

  it('PUT válido → 200 e devolve updatedAt', async () => {
    signedIn();
    sqlResponds((query) => {
      if (query.includes('INSERT')) return [{ updated_at: '2026-11-28T11:00:00.000Z' }];
      return [];
    });
    const request = new Request('http://localhost/api/snapshot', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ snapshot }),
    });
    const response = await PUT(request);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { ok: boolean; updatedAt: string };
    expect(body.ok).toBe(true);
    expect(body.updatedAt).toContain('2026-11-28');
  });

  it('DELETE → 200', async () => {
    signedIn();
    sqlResponds(() => []);
    const response = await DELETE();
    expect(response.status).toBe(200);
  });
});
