import { getAuth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ path: string[] }> };

function unavailable() {
  return Response.json(
    { error: 'A conta não está disponível neste ambiente (configuração do Neon Auth em falta).' },
    { status: 503 },
  );
}

async function dispatch(method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH', request: Request, ctx: Ctx) {
  const auth = getAuth();
  if (!auth) return unavailable();
  const handler = auth.handler();
  const fn = handler[method];
  if (!fn) return Response.json({ error: 'Método não suportado.' }, { status: 405 });
  return fn(request, ctx);
}

export const GET = (request: Request, ctx: Ctx) => dispatch('GET', request, ctx);
export const POST = (request: Request, ctx: Ctx) => dispatch('POST', request, ctx);
export const PUT = (request: Request, ctx: Ctx) => dispatch('PUT', request, ctx);
export const DELETE = (request: Request, ctx: Ctx) => dispatch('DELETE', request, ctx);
export const PATCH = (request: Request, ctx: Ctx) => dispatch('PATCH', request, ctx);
