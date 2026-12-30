import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from '@/components/AppContext';
import { AppShell } from '@/components/AppShell';
import { InstallProvider } from '@/components/pwa/InstallProvider';
import { MotionProvider } from '@/components/MotionProvider';
import { themeInitScript } from '@/lib/theme';

export const metadata: Metadata = {
  metadataBase: new URL('https://lumio-english.vercel.app'),
  title: 'Lumio — Aprende todos os dias',
  description: 'Um espaço pessoal para aprender línguas e programação com lições, vocabulário, conversação e revisão espaçada.',
  applicationName: 'Lumio English',
  icons: {
    icon: [
      { url: '/favicon-lobo.ico', type: 'image/x-icon' },
      { url: '/icon-lobo.svg', type: 'image/svg+xml' },
      { url: '/icon-lobo-32.png', type: 'image/png', sizes: '32x32' },
      { url: '/icon-lobo-192.png', type: 'image/png', sizes: '192x192' },
    ],
    shortcut: [{ url: '/favicon-lobo.ico', type: 'image/x-icon' }],
    apple: [{ url: '/apple-touch-icon-lobo.png', type: 'image/png', sizes: '180x180' }],
  },
  appleWebApp: {
    capable: true,
    title: 'Lumio',
    statusBarStyle: 'default',
  },
  // O Next 15.5 emite apenas `mobile-web-app-capable` a partir de `appleWebApp.capable`;
  // versões mais antigas do Safari iOS apenas reconhecem a variante legada.
  other: { 'apple-mobile-web-app-capable': 'yes' },
  openGraph: {
    title: 'Lumio — Aprende todos os dias',
    description: 'Um espaço pessoal para aprender línguas e programação com lições, vocabulário, conversação e revisão espaçada.',
    type: 'website',
    locale: 'pt_PT',
    images: [{ url: '/images/nori-journey.jpg', width: 1376, height: 768, alt: 'Nori, a mascote do Lumio, a percorrer um caminho de livros e letras' }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F5FA' },
    { media: '(prefers-color-scheme: dark)', color: '#121116' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-PT">
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <MotionProvider>
          <InstallProvider>
            <AppProvider>
              <AppShell>{children}</AppShell>
            </AppProvider>
          </InstallProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
