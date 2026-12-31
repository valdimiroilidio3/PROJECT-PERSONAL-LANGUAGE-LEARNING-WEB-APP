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


  it('PUT com expectedUpdatedAt coincidente → escrita condicional aplicada (200)', async () => {
    signedIn();
    let seen = '';
    sqlResponds((query) => {
      seen += query;
      if (query.includes('UPDATE')) return [{ updated_at: '2026-12-01T09:00:00.000Z' }];
      return [];
    });
    const request = new Request('http://localhost/api/snapshot', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ snapshot, expectedUpdatedAt: '2026-11-28T10:05:00.000Z' }),
    });
    const response = await PUT(request);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { ok: boolean; updatedAt: string };
    expect(body.ok).toBe(true);
    expect(body.updatedAt).toBe('2026-12-01T09:00:00.000Z');
    // o UPDATE condicional tem a cláusula de comparação (CAS)
    expect(seen).toContain('lumio_snapshot.updated_at');
  });

  it('PUT com expectedUpdatedAt desatualizado → 409 com a versão atual, sem escrever', async () => {
    signedIn();
    sqlResponds((query) => {
      if (query.includes('UPDATE')) return []; // a cláusula WHERE não satisfaz → 0 linhas
      if (query.includes('SELECT') && query.includes('updated_at')) return [{ updated_at: '2026-11-28T12:00:00.000Z' }];
      return [];
    });
    const request = new Request('http://localhost/api/snapshot', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ snapshot, expectedUpdatedAt: '2026-11-28T10:05:00.000Z' }),
    });
    const response = await PUT(request);
    expect(response.status).toBe(409);
    const body = (await response.json()) as { conflict: boolean; updatedAt: string | null };
    expect(body.conflict).toBe(true);
    expect(body.updatedAt).toBe('2026-11-28T12:00:00.000Z');
  });

  it('PUT sem expectedUpdatedAt cria apenas se ainda não existir (200)', async () => {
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
  });

  it('criação concorrente não substitui snapshot existente: 409', async () => {
    signedIn();
    let query = '';
    sqlResponds((sql) => { query += sql; return []; });
    const response = await PUT(new Request('http://localhost/api/snapshot', {
      method: 'PUT', body: JSON.stringify({ snapshot }),
    }));
    expect(response.status).toBe(409);
    expect((await response.json()).conflict).toBe(true);
    expect(query).toContain('ON CONFLICT (user_id) DO NOTHING');
    expect(query).not.toContain('DO UPDATE');
  });

  it('cursor inválido é rejeitado antes de aceder à base de dados', async () => {
    signedIn();
    const response = await PUT(new Request('http://localhost/api/snapshot', {
      method: 'PUT', body: JSON.stringify({ snapshot, expectedUpdatedAt: 'não é data' }),
    }));
    expect(response.status).toBe(400);
    expect(sqlMock).not.toHaveBeenCalled();
  });

  it('snapshot eliminado após a leitura não é recriado por uma escrita antiga', async () => {
    signedIn();
    let query = '';
    sqlResponds((sql) => { query += sql; return []; });
    const response = await PUT(new Request('http://localhost/api/snapshot', {
      method: 'PUT', body: JSON.stringify({ snapshot, expectedUpdatedAt: '2026-11-28T10:05:00.000Z' }),
    }));
    expect(response.status).toBe(409);
    expect(query).toContain('UPDATE lumio_snapshot');
    expect(query).not.toContain('INSERT INTO');
  });

  it('DELETE → 200', async () => {
    signedIn();
    sqlResponds(() => []);
    const response = await DELETE();
    expect(response.status).toBe(200);
  });
});
