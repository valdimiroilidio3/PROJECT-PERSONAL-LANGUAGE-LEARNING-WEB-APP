import { createNeonAuth, type NeonAuth } from '@neondatabase/auth/next/server';

/**
 * Singleton lazy do Neon Auth no servidor.
 *
 * Devolve `null` quando a configuração está incompleta — a app nunca rebenta
 * no build nem em CI por falta de variáveis; as rotas respondem 503 honesto.
 *
 * Variáveis necessárias (configuradas no projeto Vercel, nunca commitadas):
 * - NEON_AUTH_BASE_URL   — URL da instância Neon Auth (painel Neon)
 * - NEON_AUTH_COOKIE_SECRET — segredo próprio desta app (≥ 32 chars), para assinar os cookies de sessão
 * - DATABASE_URL         — connection string Neon (pooler) usada para persistir o progresso
 */
let cached: NeonAuth | null = null;

export function getAuth(): NeonAuth | null {
  if (cached) return cached;
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!baseUrl || !secret || secret.length < 32) return null;
  try {
    cached = createNeonAuth({ baseUrl, cookies: { secret } });
    return cached;
  } catch {
    return null;
  }
}
