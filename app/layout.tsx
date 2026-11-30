import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from '@/components/AppContext';
import { AppShell } from '@/components/AppShell';
import { MotionProvider } from '@/components/MotionProvider';
import { themeInitScript } from '@/lib/theme';

export const metadata: Metadata = {
  metadataBase: new URL('https://lumio-english.vercel.app'),
  title: 'Lumio — Aprende todos os dias',
  description: 'Um espaço pessoal para aprender línguas e programação com lições, vocabulário, conversação e revisão espaçada.',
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
          <AppProvider>
            <AppShell>{children}</AppShell>
          </AppProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
