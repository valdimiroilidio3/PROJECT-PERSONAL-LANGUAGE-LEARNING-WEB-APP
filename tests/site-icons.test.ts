import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import path from 'node:path';
import manifest from '../app/manifest';
import classifier from '../public/sw-classifier.js';

const readPublic = (file: string) => readFileSync(path.join(process.cwd(), 'public', file));

function pngInfo(file: string) {
  const png = readPublic(file);
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  expect(png[24]).toBe(8); // oito bits por canal
  expect(png[25]).toBe(6); // RGBA, não apenas RGB
  const idat: Buffer[] = [];
  for (let offset = 8; offset < png.length;) {
    const size = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') idat.push(png.subarray(offset + 8, offset + 8 + size));
    offset += size + 12;
  }
  const rows = inflateSync(Buffer.concat(idat));
  // O primeiro pixel da primeira linha não tem vizinhos anteriores para nenhum filtro PNG.
  return { width, height, cornerAlpha: rows[4] };
}

describe('ícones transparentes do lobo', () => {
  it.each([
    ['icon-lobo-32.png', 32],
    ['icon-lobo-192.png', 192],
    ['icon-lobo-512.png', 512],
    ['apple-touch-icon-lobo.png', 180],
    ['icon-192.png', 192],
    ['icon-512.png', 512],
    ['apple-touch-icon.png', 180],
  ])('%s tem dimensões e canto transparente', (file, size) => {
    expect(pngInfo(file)).toEqual({ width: size, height: size, cornerAlpha: 0 });
  });

  it('o favicon ICO inclui tamanhos de 16 a 256 pixels', () => {
    const ico = readPublic('favicon-lobo.ico');
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    const count = ico.readUInt16LE(4);
    const sizes = Array.from({ length: count }, (_, index) => ico[6 + index * 16] || 256);
    expect(sizes).toEqual(expect.arrayContaining([16, 32, 48, 256]));
    expect(readPublic('favicon.ico')).toEqual(ico);
  });

  it('SVG autocontido e manifesto usam o novo ícone', () => {
    const svg = readPublic('icon-lobo.svg').toString('utf8');
    expect(svg).toContain('data:image/png;base64,');
    expect(svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
    const entries = manifest().icons ?? [];
    expect(entries.map((entry) => entry.src)).toEqual(expect.arrayContaining(['/icon-lobo.svg', '/icon-lobo-192.png', '/icon-lobo-512.png']));
  });

  it('ícones novos são opcionais na pré-cache e tratados como recursos locais', () => {
    for (const url of ['/icon-lobo.svg', '/icon-lobo-32.png', '/icon-lobo-192.png', '/icon-lobo-512.png', '/apple-touch-icon-lobo.png', '/favicon-lobo.ico']) {
      expect(classifier.OPTIONAL_PRECACHE_URLS).toContain(url);
      expect(classifier.classifyRequest(`https://lumio.test${url}`, { origin: 'https://lumio.test' })).toBe('cache-first');
    }
  });
});
