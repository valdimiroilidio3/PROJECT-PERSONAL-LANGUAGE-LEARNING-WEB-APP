/**
 * Tipos do classificador puro do service worker (public/sw-classifier.js).
 * O ficheiro é JavaScript clássico partilhado entre o SW (importScripts) e
 * os testes Vitest — este .d.ts dá-lhe tipos estáticos sem alterar o ficheiro.
 */
export type SwCacheStrategy = 'cache-first' | 'network-first' | 'network-only' | 'passthrough';

export interface SwClassifyOptions {
  /** Por omissão GET. */
  method?: string;
  /** Por omissão 'cors'; navegação a documentos usa 'navigate'. */
  mode?: string;
  /** Origem da app (self.location.origin no SW; necessária para detetar outra origem). */
  origin?: string;
}

export interface LumioSwClassifier {
  CACHE_VERSION: string;
  PRECACHE: string;
  RUNTIME: string;
  OFFLINE_URL: string;
  PRECACHE_URLS: string[];
  MANDATORY_PRECACHE_URLS: string[];
  OPTIONAL_PRECACHE_URLS: string[];
  classifyRequest(url: string, options?: SwClassifyOptions): SwCacheStrategy;
  staleCacheNames(existingNames?: string[]): string[];
}

declare const classifier: LumioSwClassifier;
export default classifier;
