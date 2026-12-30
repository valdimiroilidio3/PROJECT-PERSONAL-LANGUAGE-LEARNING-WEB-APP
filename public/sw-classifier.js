/*
 * Lumio — classificador puro de pedidos para o service worker.
 *
 * Ficheiro clássico (sem ES modules) para poder ser carregado por
 * `importScripts('/sw-classifier.js')` dentro do SW e importado pelos
 * testes Vitest como CommonJS. As funções são puras (sem tocar em
 * caches, fetch, storage ou DOM) para serem testáveis sem browser.
 */
(function (root, factory) {
  const classifier = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = classifier;
  if (root) root.LumioSwClassifier = classifier;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /** Versão do formato da cache. Ao incrementar, caches antigas são apagadas na ativação. */
  var CACHE_VERSION = 'v11';
  var PRECACHE = 'lumio-precache-' + CACHE_VERSION;
  var RUNTIME = 'lumio-runtime-' + CACHE_VERSION;
  var OFFLINE_URL = '/offline.html';

  /**
   * Casca da app pré-cacheada no install. `MANDATORY` falha a instalação se
   * algo correr mal (melhor manter o SW antigo do que prometer offline a
   * fingir); os restantes recursos são pré-carregados mas tolerantes a falha.
   */
  var MANDATORY_PRECACHE_URLS = [
    '/',
    '/learn',
    '/practice',
    '/tutor',
    '/vocabulary',
    '/review',
    '/progress',
    '/exames',
    '/settings',
    '/onboarding',
    // Portas de entrada: sem elas, a primeira abertura offline cai no offline.html genérico.
    '/welcome',
    '/entrar',
    '/manifest.webmanifest',
    '/offline.html',
  ];
  var OPTIONAL_PRECACHE_URLS = [
    '/icon-lobo.svg',
    '/icon-lobo-32.png',
    '/icon-lobo-192.png',
    '/icon-lobo-512.png',
    '/apple-touch-icon-lobo.png',
    '/favicon-lobo.ico',
    '/icon.svg',
    '/icon-192.png',
    '/icon-512.png',
    '/apple-touch-icon.png',
    '/favicon.ico',
    '/images/exercises/sunny.svg',
    '/images/exercises/rainy.svg',
    '/images/exercises/cloudy.svg',
    '/images/story/ana-ola.webp',
    '/images/story/sam-ola.webp',
    '/images/story/viagem.webp',
    '/images/story/cafe.webp',
    '/images/story/natureza.webp',
    '/images/lumio-abertura.webp',
    '/images/lumio-abertura-piscar.webp',
    '/images/lottie/nori-boas-vindas.webp',
    '/images/lottie/nori-boas-vindas.png',
    '/images/mascote/01-boas-vindas-static.webp',
    '/images/mascote/01-boas-vindas-fallback.png',
    '/images/nori-garden.jpg',
    '/images/nori-journey.jpg',
    '/images/nori-league.jpg',
    '/images/nori-learn.jpg',
    '/images/nori-lesson.jpg',
    '/images/nori-practice.jpg',
    '/images/nori-progress.jpg',
    '/images/nori-review.jpg',
  ];
  var PRECACHE_URLS = MANDATORY_PRECACHE_URLS.concat(OPTIONAL_PRECACHE_URLS);

  function isApiPath(pathname) {
    return pathname.indexOf('/api/') === 0;
  }

  function isStaticBuildAsset(pathname) {
    return pathname.indexOf('/_next/static/') === 0;
  }

  function isPublicAsset(pathname) {
    if (pathname === '/manifest.webmanifest' || pathname === '/favicon.ico' || pathname === '/favicon-lobo.ico') return true;
    if (pathname === '/icon.svg' || pathname.indexOf('/icon-') === 0) return true;
    if (pathname === '/apple-touch-icon.png' || pathname === '/apple-touch-icon-lobo.png') return true;
    if (pathname.indexOf('/images/') === 0) return true;
    return false;
  }

  /**
   * Estratégia para um pedido:
   *  - 'cache-first'   → ficheiros com hash no nome (/_next/static/*) e assets públicos;
   *  - 'network-first' → navegação HTML (e restantes GETs same-origin): rede primeiro,
   *                       cache como fallback, /offline.html em último recurso;
   *  - 'network-only'  → /api/* (inclui /api/snapshot, /api/auth/* e /api/tutor) e qualquer
   *                       pedido não-GET: NUNCA fica em cache;
   *  - 'passthrough'   → outra origem: o SW nem interseta.
   */
  function classifyRequest(url, options) {
    var opts = options || {};
    var method = (opts.method || 'GET').toUpperCase();
    var mode = opts.mode || 'cors';
    var origin = opts.origin;
    if (method !== 'GET') return 'network-only';
    var parsed;
    try {
      parsed = new URL(url, origin || 'http://localhost');
    } catch (error) {
      return 'passthrough';
    }
    if (origin && parsed.origin !== origin) return 'passthrough';
    var pathname = parsed.pathname;
    if (isApiPath(pathname)) return 'network-only';
    if (mode === 'navigate') return 'network-first';
    if (isStaticBuildAsset(pathname) || isPublicAsset(pathname)) return 'cache-first';
    return 'network-first';
  }

  /** Nomes das caches "lumio-*" de versões anteriores (para apagar na ativação). */
  function staleCacheNames(existingNames) {
    var names = existingNames || [];
    return names.filter(function (name) {
      return typeof name === 'string' && name.indexOf('lumio-') === 0 && name.indexOf('-' + CACHE_VERSION) === -1;
    });
  }

  return {
    CACHE_VERSION: CACHE_VERSION,
    PRECACHE: PRECACHE,
    RUNTIME: RUNTIME,
    OFFLINE_URL: OFFLINE_URL,
    PRECACHE_URLS: PRECACHE_URLS,
    MANDATORY_PRECACHE_URLS: MANDATORY_PRECACHE_URLS,
    OPTIONAL_PRECACHE_URLS: OPTIONAL_PRECACHE_URLS,
    classifyRequest: classifyRequest,
    staleCacheNames: staleCacheNames,
  };
});
