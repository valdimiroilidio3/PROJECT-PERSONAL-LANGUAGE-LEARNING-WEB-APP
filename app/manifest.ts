import type { MetadataRoute } from 'next';

/** Web App Manifest (PWA) — ícones reais servidos a partir de /public. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Lumio English',
    short_name: 'Lumio',
    description:
      'Um espaço pessoal para aprender línguas e programação com lições, vocabulário, conversação e revisão espaçada.',
    // Rota inicial válida do projeto; sem perfil configurado, a app encaminha para /welcome (primeira utilização).
    start_url: '/',
    display: 'standalone',
    // Escuro da identidade Lumio — primeiro ecrã standalone idêntico à splash.
    background_color: '#1E1B23',
    // Violeta Lumio 600 — cor da identidade visual.
    theme_color: '#7C3AED',
    lang: 'pt-PT',
    dir: 'ltr',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
