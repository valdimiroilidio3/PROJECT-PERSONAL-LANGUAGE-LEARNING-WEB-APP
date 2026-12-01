'use client';

/**
 * Última linha de defesa — falha no próprio <html>/<body>/root layout.
 * Sem providers, sem CSS da app: estilos mínimos inline para ser legível
 * em qualquer circunstância.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // `error` fica disponível para logging futuro; propositadamente não exibimos a mensagem técnica ao utilizador.
  return (
    <html lang="pt-PT">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#121116', color: '#F0EEF8' }}>
        <main style={{ maxWidth: 420, padding: 32, textAlign: 'center' }}>
          <h1 style={{ fontSize: 24, margin: '0 0 12px' }}>Algo correu mal</h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, opacity: 0.85 }}>
            O Lumio deu um erro inesperado. O teu progresso guardado neste dispositivo não se perde. Tenta recarregar.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 20, padding: '12px 24px', fontSize: 14, fontWeight: 800, borderRadius: 999, border: 'none', background: '#8B5CF6', color: '#fff', cursor: 'pointer' }}
          >
            Tentar novamente
          </button>
        </main>
      </body>
    </html>
  );
}
