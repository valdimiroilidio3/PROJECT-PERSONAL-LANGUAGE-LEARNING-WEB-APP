/**
 * Contrato offline da PWA — verificação estática do que a instalação e o
 * modo offline exigem, sem browser:
 *
 *  1. Cada URL obrigatória/opcional do pré-cache corresponde a uma rota real
 *     da app ou a um ficheiro real em /public (um 404 aqui faz o install do
 *     SW falhar por completo para os obrigatórios);
 *  2. Ícones e ficheiros referenciados pelo manifest existem em /public;
 *  3. /offline.html existe, está em português e é autocontido (sem rede);
 *  4. Versão de cache declarada e coerente (lumio-*-vN); pré-cache ≠ runtime;
 *  5. O SW carrega o classificador por importScripts('/sw-classifier.js').
 *
 * NÃO substitui teste com rede desligada em dispositivo real — não é
 * possível nesta sandbox; fica documentado no VALIDATION_REPORT.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import classifier from '../public/sw-classifier.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const readPublic = (name: string) => readFileSync(path.join(root, 'public', name), 'utf8');
const publicFileExists = (urlPath: string) => existsSync(path.join(root, 'public', urlPath));

/** Uma URL obrigatória é servida se for ficheiro em public/ ou rota App Router real. */
function routeExists(urlPath: string): boolean {
  if (publicFileExists(urlPath)) return true;
  const segments = urlPath.replace(/^\/+/, '').split('/').filter(Boolean);
  if (segments.length === 0) return existsSync(path.join(root, 'app', 'page.tsx'));
  const routeDir = path.join(root, 'app', ...segments);
  return (
    existsSync(path.join(routeDir, 'page.tsx')) ||
    existsSync(path.join(routeDir, 'route.ts')) ||
    (urlPath === '/manifest.webmanifest' && existsSync(path.join(root, 'app', 'manifest.ts')))
  );
}

describe('PWA offline — contrato estático', () => {
  it('todas as URLs obrigatórias do pré-cache mapeiam para rota ou ficheiro real', () => {
    for (const url of classifier.MANDATORY_PRECACHE_URLS) {
      expect(routeExists(url), `URL do pré-cache obrigatório sem contrapartida: ${url}`).toBe(true);
    }
  });

  it('todas as URLs opcionais do pré-cache existem em /public', () => {
    for (const url of classifier.OPTIONAL_PRECACHE_URLS) {
      expect(publicFileExists(url), `URL opcional sem ficheiro: ${url}`).toBe(true);
    }
  });

  it('tenta guardar os recursos da abertura como opcionais', () => {
    expect(classifier.OPTIONAL_PRECACHE_URLS).toContain('/images/splash-atmosphere.jpg');
    expect(classifier.OPTIONAL_PRECACHE_URLS).toContain('/images/nori-transparent.svg');
    expect(readPublic('images/nori-transparent.svg')).not.toContain('<rect width="512" height="512"');
  });

  it('as portas de entrada (/welcome e /entrar) estão no pré-cache obrigatório', () => {
    expect(classifier.MANDATORY_PRECACHE_URLS).toContain('/welcome');
    expect(classifier.MANDATORY_PRECACHE_URLS).toContain('/entrar');
  });

  it('o ficheiro de fallback offline existe, está em pt-PT e é autocontido', () => {
    const html = readPublic('offline.html');
    expect(html).toContain('lang="pt-PT"');
    // Nada de rede: sem scripts externos, estilos/fontes externos ou imagens remotas.
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<link[^>]+href=/i);
    expect(html).not.toMatch(/<img[^>]+src=/i);
    expect(html).not.toMatch(/https?:\/\//i);
  });

  it('a versão de cache é coerente e o pré-cache ≠ runtime', () => {
    expect(classifier.CACHE_VERSION).toMatch(/^v\d+$/);
    expect(classifier.PRECACHE).toContain(classifier.CACHE_VERSION);
    expect(classifier.RUNTIME).toContain(classifier.CACHE_VERSION);
    expect(classifier.PRECACHE).not.toBe(classifier.RUNTIME);
  });

  it('a página de fallback está no pré-cache obrigatório e o start_url "/" também', () => {
    expect(classifier.MANDATORY_PRECACHE_URLS).toContain(classifier.OFFLINE_URL);
    expect(classifier.MANDATORY_PRECACHE_URLS).toContain('/');
  });

  it('o SW carrega o classificador por importScripts a partir da raiz pública', () => {
    const sw = readPublic('sw.js');
    expect(sw).toContain("importScripts('/sw-classifier.js')");
  });

  it('quaisquer ícones referenciados pelo manifest existem em /public', () => {
    const manifest = readFileSync(path.join(root, 'app', 'manifest.ts'), 'utf8');
    const iconSources = [...manifest.matchAll(/src:\s*'([^']+)'/g)].map((match) => match[1]);
    expect(iconSources.length).toBeGreaterThan(0);
    for (const src of iconSources) {
      expect(publicFileExists(src), `ícone do manifest inexistente: ${src}`).toBe(true);
    }
  });
});
