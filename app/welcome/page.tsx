import type { Metadata } from 'next';
import { WelcomeScreen } from '@/components/WelcomeScreen';

export const metadata: Metadata = {
  title: 'Lumio English — começa hoje',
};

/**
 * Boas-vindas para quem ainda não tem perfil neste browser.
 * Rota de entrada de primeira utilização — nunca mostrada a quem já concluiu o onboarding.
 */
export default function WelcomePage() {
  return <WelcomeScreen />;
}
