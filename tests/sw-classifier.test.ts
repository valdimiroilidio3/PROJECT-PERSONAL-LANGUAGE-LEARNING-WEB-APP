/**
 * Testes do service worker — sem browser:
 *  (1) classificador puro de pedidos (estratégia por URL/método/modo);
 *  (2) limpeza de caches antigas na ativação (mock simples de `caches`);
 *  (3) fluxo do handler fetch com mocks de rede e cache (offline/online).
 *
 * O ambiente é node (não jsdom): sem DOM nem caches reais — tudo injetado.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import classifier from '../public/sw-classifier.js';
// Efeito lateral: fora do SW, o ficheiro expõe os handlers em globalThis.LumioSwTest.
import '../public/sw.js';

const ORIGIN = 'http://localhost:3000';

interface SwTestBridge {
  handleActivate(cachesLike?: unknown): Promise<string[]>;
  handleFetch(eventLike: { request: Request; respondWith(response: Promise<Response>): void }): void;
  jsonErrorResponse(message: string): Response;
}
const sw = (globalThis as unknown as { LumioSwTest: SwTestBridge }).LumioSwTest;

// O construtor `Request` do undici não aceita mode:'navigate' (só o browser emite),
// por isso a navegação é simulada com um objeto compatível — o SW só lê url/method/mode.
const navigation = (path: string) =>
  ({ url: new URL(path, ORIGIN).href, method: 'GET', mode: 'navigate' }) as unknown as Request;
const get = (path: string) => new Request(new URL(path, ORIGIN), { method: 'GET' });

/* ---------- mock simples de caches (Map em memória, compatível com a Cache API usada pelo SW) ---------- */
function createMemoryCaches() {
  const store = new Map<string, Map<string, Response>>();
  const innerOf = (name: string, create = true) => {
    if (!store.has(name) && create) store.set(name, new Map());
    return store.get(name);
  };
  const keyOf = (request: Request | string) =>
    typeof request === 'string' ? new URL(request, ORIGIN).href : request.url;
  const api = {
    async open(name: string) {
      const inner = innerOf(name)!;
      return {
        async put(request: Request | string, response: Response) {
          inner.set(keyOf(request), response);
        },
        async match(request: Request | string) {
          const hit = inner.get(keyOf(request));
          return hit?.clone();
        },
        async add(url: string) {
          const response = await (globalThis as unknown as { fetch: typeof fetch }).fetch(new Request(new URL(url, ORIGIN)));
          if (!response.ok) throw new Error(`add falhou: ${url}`);
          inner.set(new URL(url, ORIGIN).href, response.clone());
        },
        async addAll(urls: string[]) {
          for (const url of urls) await this.add(url);
        },
        async delete(request: Request | string) {
          return inner.delete(keyOf(request));
        },
      };
    },
    async match(request: Request | string) {
      const key = keyOf(request);
      for (const inner of store.values()) {
        const hit = inner.get(key);
        if (hit) return hit.clone();
      }
      return undefined;
    },
    async keys() {
      return [...store.keys()];
    },
    async delete(name: string) {
      return store.delete(name);
    },
    async has(name: string) {
      return store.has(name);
    },
    _store: store,
  };
  return api;
}

function createFetchEvent(request: Request) {
  let captured: Promise<Response> | undefined;
  const event = {
    request,
    respondWith(response: Promise<Response>) {
      captured = response;
    },
  };
  return {
    event,
    responded: () => captured !== undefined,
    response: () => {
      if (!captured) throw new Error('respondWith não foi chamado — o SW não intersetou o pedido.');
      return captured;
    },
  };
}

describe('classificador de pedidos (puro)', () => {
  it('/_next/static/* com hash no nome → cache-first', () => {
    expect(classifier.classifyRequest(`${ORIGIN}/_next/static/chunks/app/page-a1b2c3.js`, { origin: ORIGIN })).toBe('cache-first');
    expect(classifier.classifyRequest(`${ORIGIN}/_next/static/css/main.css`, { origin: ORIGIN })).toBe('cache-first');
  });

  it('navegação HTML → network-first', () => {
    expect(classifier.classifyRequest(`${ORIGIN}/learn`, { mode: 'navigate', origin: ORIGIN })).toBe('network-first');
    expect(classifier.classifyRequest(`${ORIGIN}/`, { mode: 'navigate', origin: ORIGIN })).toBe('network-first');
  });

  it('/api/snapshot, /api/auth/* e /api/tutor → nunca em cache (network-only)', () => {
    expect(classifier.classifyRequest(`${ORIGIN}/api/snapshot`, { origin: ORIGIN })).toBe('network-only');
    expect(classifier.classifyRequest(`${ORIGIN}/api/snapshot`, { method: 'DELETE', origin: ORIGIN })).toBe('network-only');
    expect(classifier.classifyRequest(`${ORIGIN}/api/auth/callback/neon`, { origin: ORIGIN })).toBe('network-only');
    expect(classifier.classifyRequest(`${ORIGIN}/api/tutor`, { method: 'POST', origin: ORIGIN })).toBe('network-only');
  });

  it('pedidos de outra origem → passthrough (o SW nem interseta)', () => {
    expect(classifier.classifyRequest('https://cdn.externo.example/fonte.js', { origin: ORIGIN })).toBe('passthrough');
    expect(classifier.classifyRequest('https://fonts.gstatic.com/s/inter/x.woff2', { origin: ORIGIN })).toBe('passthrough');
  });

  it('pedidos não-GET → network-only', () => {
    expect(classifier.classifyRequest(`${ORIGIN}/learn`, { method: 'POST', origin: ORIGIN })).toBe('network-only');
  });

  it('assets públicos (manifest, ícones, imagens) → cache-first', () => {
    expect(classifier.classifyRequest(`${ORIGIN}/manifest.webmanifest`, { origin: ORIGIN })).toBe('cache-first');
    expect(classifier.classifyRequest(`${ORIGIN}/icon-192.png`, { origin: ORIGIN })).toBe('cache-first');
    expect(classifier.classifyRequest(`${ORIGIN}/images/nori-lesson.jpg`, { origin: ORIGIN })).toBe('cache-first');
    expect(classifier.classifyRequest(`${ORIGIN}/favicon.ico`, { origin: ORIGIN })).toBe('cache-first');
  });

  it('restantes GETs same-origin → network-first', () => {
    expect(classifier.classifyRequest(`${ORIGIN}/offline.html`, { origin: ORIGIN })).toBe('network-first');
    expect(classifier.classifyRequest(`${ORIGIN}/lesson/greetings`, { mode: 'navigate', origin: ORIGIN })).toBe('network-first');
  });
});

describe('ativação — limpeza de caches antigas', () => {
  it('staleCacheNames só inclui caches "lumio-*" de versão anterior', () => {
    const current = classifier.CACHE_VERSION;
    const stale = classifier.staleCacheNames([
      'lumio-precache-v0',
      'lumio-runtime-v0',
      'lumio-precache-v1',
      'lumio-runtime-v1',
      `lumio-precache-${current}`,
      `lumio-runtime-${current}`,
      'outra-app-cache',
    ]);
    expect(stale.sort()).toEqual(['lumio-precache-v0', 'lumio-precache-v1', 'lumio-runtime-v0', 'lumio-runtime-v1']);
  });

  it('handleActivate apaga as versões antigas e mantém as atuais (mock de caches)', async () => {
    const mockCaches = createMemoryCaches();
    // Semeia caches de versões anteriores, a atual e uma alheia.
    const current = [`lumio-precache-${classifier.CACHE_VERSION}`, `lumio-runtime-${classifier.CACHE_VERSION}`];
    for (const name of ['lumio-precache-v0', 'lumio-runtime-v0', 'lumio-precache-v1', 'lumio-runtime-v1', ...current, 'workbox-xyz']) {
      const cache = await mockCaches.open(name);
      await cache.put('/dummy', new Response('x'));
    }
    const deleted = await sw.handleActivate(mockCaches);
    expect(deleted.sort()).toEqual(['lumio-precache-v0', 'lumio-precache-v1', 'lumio-runtime-v0', 'lumio-runtime-v1']);
    expect((await mockCaches.keys()).sort()).toEqual([...current, 'workbox-xyz'].sort());
  });
});

describe('handler fetch — sem browser, com mocks de rede e cache', () => {
  const realCaches = (globalThis as unknown as { caches?: unknown }).caches;
  const realFetch = (globalThis as unknown as { fetch?: unknown }).fetch;
  const realLocation = (globalThis as unknown as { location?: unknown }).location;

  beforeEach(() => {
    (globalThis as unknown as { caches: unknown }).caches = createMemoryCaches();
    (globalThis as unknown as { location: unknown }).location = { origin: ORIGIN };
  });

  afterEach(() => {
    (globalThis as unknown as { caches?: unknown }).caches = realCaches;
    (globalThis as unknown as { fetch?: unknown }).fetch = realFetch;
    (globalThis as unknown as { location?: unknown }).location = realLocation;
    vi.restoreAllMocks();
  });

  const setFetch = (impl: () => Promise<Response>) => {
    (globalThis as unknown as { fetch: unknown }).fetch = vi.fn(impl);
  };

  it('navegação offline sem cache da página → devolve /offline.html', async () => {
    // Semeia apenas a casca offline (como no install real).
    const caches = (globalThis as unknown as { caches: ReturnType<typeof createMemoryCaches> }).caches;
    const offline = await caches.open(classifier.PRECACHE);
    await offline.put('/offline.html', new Response('<h1>Ficaste sem ligação</h1>', { status: 200, headers: { 'Content-Type': 'text/html' } }));
    setFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    const { event, responded, response } = createFetchEvent(navigation('/lesson/greetings'));
    sw.handleFetch(event);
    expect(responded()).toBe(true);
    const result = await response();
    expect(result.status).toBe(200);
    expect(await result.text()).toContain('Ficaste sem ligação');
  });

  it('navegação offline com cache da página → devolve a página guardada', async () => {
    const caches = (globalThis as unknown as { caches: ReturnType<typeof createMemoryCaches> }).caches;
    const runtime = await caches.open(classifier.RUNTIME);
    await runtime.put(`${ORIGIN}/learn`, new Response('<html>Aprender</html>', { status: 200 }));
    setFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    const { event, response } = createFetchEvent(navigation('/learn'));
    sw.handleFetch(event);
    const result = await response();
    expect(await result.text()).toContain('Aprender');
  });

  it('/api/tutor offline → 503 JSON com offline:true (mensagem clara, nunca em cache)', async () => {
    setFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    const request = new Request(`${ORIGIN}/api/tutor`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const { event, response } = createFetchEvent(request);
    sw.handleFetch(event);
    const result = await response();
    expect(result.status).toBe(503);
    expect(result.headers.get('Cache-Control')).toBe('no-store');
    const body = (await result.json()) as { offline?: boolean; error?: string };
    expect(body.offline).toBe(true);
    expect(body.error).toMatch(/Sem ligação/);
    // Nada foi escrito na cache.
    const caches = (globalThis as unknown as { caches: ReturnType<typeof createMemoryCaches> }).caches;
    expect(await caches.match(request)).toBeUndefined();
  });

  it('pedido de outra origem → respondWith NÃO é chamado (não interseta)', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(new Response('ok')));
    (globalThis as unknown as { fetch: unknown }).fetch = fetchSpy;
    const { event, responded } = createFetchEvent(new Request('https://externo.example/app.js'));
    sw.handleFetch(event);
    expect(responded()).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('/_next/static com cache → resposta servida sem tocar na rede', async () => {
    const caches = (globalThis as unknown as { caches: ReturnType<typeof createMemoryCaches> }).caches;
    const runtime = await caches.open(classifier.RUNTIME);
    await runtime.put(`${ORIGIN}/_next/static/chunks/main-abc.js`, new Response('chunk-hash', { status: 200 }));
    const fetchSpy = vi.fn(() => Promise.reject(new TypeError('offline')));
    (globalThis as unknown as { fetch: unknown }).fetch = fetchSpy;

    const { event, response } = createFetchEvent(get('/_next/static/chunks/main-abc.js'));
    sw.handleFetch(event);
    const result = await response();
    expect(await result.text()).toBe('chunk-hash');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('/_next/static sem cache → vai à rede e guarda na runtime', async () => {
    setFetch(() => Promise.resolve(new Response('from-network', { status: 200 })));
    const { event, response } = createFetchEvent(get('/_next/static/chunks/novo-def456.js'));
    sw.handleFetch(event);
    const result = await response();
    expect(await result.text()).toBe('from-network');
    const caches = (globalThis as unknown as { caches: ReturnType<typeof createMemoryCaches> }).caches;
    const cached = await caches.match(`${ORIGIN}/_next/static/chunks/novo-def456.js`);
    expect(cached).toBeDefined();
    expect(await cached!.text()).toBe('from-network');
  });

  it('navegação online → resposta da rede é guardada na runtime (para funcionar offline depois)', async () => {
    setFetch(() => Promise.resolve(new Response('<html>Tutor</html>', { status: 200 })));
    const { event, response } = createFetchEvent(navigation('/tutor'));
    sw.handleFetch(event);
    const result = await response();
    expect(await result.text()).toContain('Tutor');
    const caches = (globalThis as unknown as { caches: ReturnType<typeof createMemoryCaches> }).caches;
    expect(await caches.match(`${ORIGIN}/tutor`)).toBeDefined();
  });
});
