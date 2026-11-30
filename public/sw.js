/*
 * Lumio — service worker (offline + atualização controlada).
 *
 * Estratégias (decididas pelo classificador puro em /sw-classifier.js):
 *   /_next/static/*  → cache-first (hash no nome — imutável)
 *   navegação HTML   → network-first, fallback para cache e, em último recurso, /offline.html
 *   /api/*           → network-only: NUNCA em cache; offline devolve 503 JSON claro
 *   outra origem     → não interseta
 *
 * O SW não toca em IndexedDB, localStorage nem dados do utilizador — apenas
 * guarda respostas HTTP. Caches são versionados (lumio-*-vN) e os de versões
 * anteriores são apagados na ativação.
 *
 * Atualização: o SW novo fica em 'waiting' até a app receber 'SKIP_WAITING'
 * (botão "Atualizar agora"). Nunca recarrega a página sozinho.
 */
(function (root) {
  'use strict';

  // O classificador é carregado por importScripts dentro do SW; nos testes é
  // importado antes deste ficheiro (fica em self/globalThis.LumioSwClassifier).
  var classifier = root.LumioSwClassifier;
  if (!classifier && typeof root.importScripts === 'function') {
    root.importScripts('/sw-classifier.js');
    classifier = root.LumioSwClassifier;
  }
  if (!classifier) {
    throw new Error('Lumio: /sw-classifier.js não carregou — o service worker não pode continuar.');
  }

  var PRECACHE = classifier.PRECACHE;
  var RUNTIME = classifier.RUNTIME;
  var OFFLINE_URL = classifier.OFFLINE_URL;

  /** Origem atual da app — lida a cada pedido (correto e fácil de testar). */
  function currentOrigin() {
    return (root.location && root.location.origin) || 'http://localhost';
  }

  /** Pré-cache da casca (obrigatório) + ícones e imagens (tolerante a falha). */
  async function precache() {
    var cache = await root.caches.open(PRECACHE);
    await cache.addAll(classifier.MANDATORY_PRECACHE_URLS);
    var optional = classifier.OPTIONAL_PRECACHE_URLS || [];
    await Promise.all(
      optional.map(function (url) {
        return cache.add(url).catch(function () {
          /* recurso opcional em falta não impede a instalação do SW */
        });
      }),
    );
  }

  /** Apaga caches "lumio-*" de versões anteriores. Exportada para testes (mock de caches). */
  async function handleActivate(cachesLike) {
    var cachesApi = cachesLike || root.caches;
    var names = await cachesApi.keys();
    var stale = classifier.staleCacheNames(names);
    await Promise.all(
      stale.map(function (name) {
        return cachesApi.delete(name);
      }),
    );
    if (root.clients && typeof root.clients.claim === 'function') {
      await root.clients.claim();
    }
    return stale;
  }

  function jsonErrorResponse(message) {
    return new Response(JSON.stringify({ error: message, offline: true }), {
      status: 503,
      statusText: 'Offline',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  async function fromNetworkFirst(request) {
    var runtime = await root.caches.open(RUNTIME);
    try {
      var response = await root.fetch(request);
      if (response && response.ok) {
        runtime.put(request, response.clone()).catch(function () {
          /* quota cheia: a rede continua a funcionar */
        });
      }
      return response;
    } catch (error) {
      var cached = await root.caches.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') {
        var offline = await root.caches.match(OFFLINE_URL);
        if (offline) return offline;
      }
      throw error;
    }
  }

  async function fromCacheFirst(request) {
    var cached = await root.caches.match(request);
    if (cached) return cached;
    var runtime = await root.caches.open(RUNTIME);
    try {
      var response = await root.fetch(request);
      if (response && response.ok) {
        runtime.put(request, response.clone()).catch(function () {
          /* quota cheia: a rede continua a funcionar */
        });
      }
      return response;
    } catch (error) {
      return new Response('Recurso não disponível offline.', {
        status: 503,
        statusText: 'Offline',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  }

  async function fromNetworkOnly(request) {
    try {
      return await root.fetch(request);
    } catch (error) {
      var pathname = '';
      try {
        pathname = new URL(request.url, currentOrigin()).pathname;
      } catch (parseError) {
        pathname = '';
      }
      if (pathname.indexOf('/api/') === 0) {
        // Mensagem clara em PT — a app nunca mostra um TypeError cru.
        return jsonErrorResponse('Sem ligação à internet. Este pedido precisa de rede e não foi feito.');
      }
      return new Response('Sem ligação à internet.', {
        status: 503,
        statusText: 'Offline',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  }

  /** Ponto único de decisão — puro face ao ambiente (efeitos injetáveis nos testes). */
  function handleFetch(eventLike) {
    var request = eventLike.request;
    var strategy = classifier.classifyRequest(request.url, {
      method: request.method,
      mode: request.mode,
      origin: currentOrigin(),
    });
    if (strategy === 'passthrough') return;
    var respond;
    if (strategy === 'cache-first') respond = fromCacheFirst(request);
    else if (strategy === 'network-only') respond = fromNetworkOnly(request);
    else respond = fromNetworkFirst(request);
    eventLike.respondWith(respond);
  }

  function isRealServiceWorker() {
    return (
      typeof root.skipWaiting === 'function' &&
      typeof root.addEventListener === 'function' &&
      root.caches &&
      root.clients
    );
  }

  if (isRealServiceWorker()) {
    root.addEventListener('install', function (event) {
      // Sem skipWaiting automático: a nova versão só entra com o botão do utilizador.
      event.waitUntil(precache());
    });
    root.addEventListener('activate', function (event) {
      event.waitUntil(handleActivate());
    });
    root.addEventListener('fetch', function (event) {
      handleFetch(event);
    });
    root.addEventListener('message', function (event) {
      var data = event.data;
      if (data && data.type === 'SKIP_WAITING') {
        root.skipWaiting();
      }
    });
    return;
  }

  // Fora do SW (testes): expõe os handlers para verificação sem browser.
  root.LumioSwTest = {
    precache: precache,
    handleActivate: handleActivate,
    handleFetch: handleFetch,
    jsonErrorResponse: jsonErrorResponse,
  };
})(typeof self !== 'undefined' ? self : globalThis);
