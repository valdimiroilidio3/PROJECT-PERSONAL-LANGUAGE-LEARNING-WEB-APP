import Link from 'next/link';

/**
 * 404 com a identidade Lumio e caminhos reais de saída (o ecrã por omissão
 * do framework não tem contexto nem navegação).
 */
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 text-center">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-muted">Página não encontrada</p>
      <h1 className="text-3xl font-black tracking-tight">Este caminho não existe</h1>
      <p className="text-sm leading-relaxed text-muted">
        O endereço pode ter mudado ou nunca ter existido. O teu progresso está guardado — podes voltar ao início e continuar.
      </p>
      <Link href="/" className="btn-primary">
        Voltar ao início
      </Link>
    </div>
  );
}
