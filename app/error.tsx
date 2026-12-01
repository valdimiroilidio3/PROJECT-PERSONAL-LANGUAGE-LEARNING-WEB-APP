'use client';

import { useEffect } from 'react';
import Link from 'next/link';

/**
 * Fronteira de erro de rota — qualquer falha de renderização num ecrã da app
 * mostra este ecrã em vez do erro por omissão do framework (em inglês, sem
 * identidade Lumio e sem caminho de recuperação).
 *
 * Não usa o contexto da app nem componentes com estado: tem de funcionar
 * mesmo quando a falha vem desse contexto.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Falha real, visível nos logs da plataforma — nunca escondida.
    console.error('[lumio] erro na rota:', error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 text-center">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-muted">Algo correu mal</p>
      <h1 className="text-2xl font-black tracking-tight">Este ecrã deu erro</h1>
      <p className="text-sm leading-relaxed text-muted">
        O teu progresso está guardado neste dispositivo e não se perde. Podes tentar recarregar este ecrã ou voltar ao início.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" className="btn-primary" onClick={reset}>
          Tentar novamente
        </button>
        <Link href="/" className="btn-ghost">
          Voltar ao início
        </Link>
      </div>
    </div>
  );
}
