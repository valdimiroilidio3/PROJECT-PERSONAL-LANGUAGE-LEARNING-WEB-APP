import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { getAuth } from '@/lib/auth';
import { parseSnapshot } from '@/lib/backup';
import type { AppSnapshot } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** Garante a tabela uma vez por processo (idempotente). */
let tableEnsured = false;
async function ensureTable(sql: NeonQueryFunction<false, false>) {
  if (tableEnsured) return;
  await sql`
    CREATE TABLE IF NOT EXISTS lumio_snapshot (
      user_id text PRIMARY KEY,
      snapshot jsonb NOT NULL,
      exported_at timestamptz,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `;
  tableEnsured = true;
}

function getSql(): NeonQueryFunction<false, false> | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return neon(url);
}

async function requireUserId(): Promise<{ userId: string } | Response> {
  const auth = getAuth();
  if (!auth) {
    return Response.json({ error: 'A conta não está disponível neste ambiente (configuração do Neon Auth em falta).' }, { status: 503 });
  }
  let userId: string | null = null;
  try {
    const session = (await auth.getSession()) as { data?: { user?: { id?: string } } | null } | null;
    userId = session?.data?.user?.id ?? null;
  } catch {
    userId = null;
  }
  if (!userId) {
    return Response.json({ error: 'Entra com a tua conta para sincronizar.' }, { status: 401 });
  }
  return { userId };
}

function dbUnavailable() {
  return Response.json({ error: 'A base de dados não está configurada neste ambiente.' }, { status: 503 });
}

function dbError(context: string, error: unknown) {
  console.error(`[snapshot] ${context}:`, error);
  return Response.json({ error: 'Não foi possível aceder à base de dados. Tenta novamente dentro de instantes.' }, { status: 500 });
}

export async function GET() {
  const gate = await requireUserId();
  if (gate instanceof Response) return gate;
  const sql = getSql();
  if (!sql) return dbUnavailable();
  try {
    await ensureTable(sql);
    const rows = (await sql`
      SELECT snapshot, updated_at FROM lumio_snapshot WHERE user_id = ${gate.userId}
    `) as Array<{ snapshot: AppSnapshot | string; updated_at: string | Date }>;
    if (rows.length === 0) {
      return Response.json({ error: 'Ainda não há dados na nuvem para esta conta.' }, { status: 404 });
    }
    const row = rows[0];
    const snapshot = typeof row.snapshot === 'string' ? JSON.parse(row.snapshot) : row.snapshot;
    const updatedAt = row.updated_at instanceof Date ? row.updated_at.toISOString() : new Date(row.updated_at).toISOString();
    return Response.json({ snapshot, updatedAt });
  } catch (error) {
    return dbError('GET', error);
  }
}

export async function PUT(request: Request) {
  const gate = await requireUserId();
  if (gate instanceof Response) return gate;
  const sql = getSql();
  if (!sql) return dbUnavailable();
  let snapshot: AppSnapshot;
  let expectedUpdatedAt: string | null = null;
  try {
    const body = (await request.json()) as { snapshot?: unknown; expectedUpdatedAt?: unknown };
    snapshot = parseSnapshot(JSON.stringify(body.snapshot));
    if (body.expectedUpdatedAt !== undefined && body.expectedUpdatedAt !== null) {
      if (typeof body.expectedUpdatedAt !== 'string' || Number.isNaN(Date.parse(body.expectedUpdatedAt))) {
        return Response.json({ error: 'A versão de sincronização é inválida.' }, { status: 400 });
      }
      expectedUpdatedAt = new Date(body.expectedUpdatedAt).toISOString();
    }
  } catch {
    return Response.json({ error: 'Os dados enviados não são um backup válido.' }, { status: 400 });
  }
  try {
    await ensureTable(sql);
    if (expectedUpdatedAt) {
      // A API devolve milissegundos; comparamos nessa precisão e fazemos cada
      // versão avançar pelo menos 1 ms, mesmo em escritas no mesmo instante.
      // A operação é atómica e não recria uma linha entretanto eliminada.
      const rows = (await sql`
        UPDATE lumio_snapshot
        SET snapshot = ${JSON.stringify(snapshot)}::jsonb, exported_at = ${snapshot.exportedAt},
            updated_at = GREATEST(date_trunc('milliseconds', clock_timestamp()), date_trunc('milliseconds', lumio_snapshot.updated_at) + interval '1 millisecond')
        WHERE user_id = ${gate.userId}
          AND date_trunc('milliseconds', lumio_snapshot.updated_at) = ${expectedUpdatedAt}::timestamptz
        RETURNING updated_at
      `) as Array<{ updated_at: string | Date }>;
      if (rows.length === 0) {
        const current = (await sql`
          SELECT updated_at FROM lumio_snapshot WHERE user_id = ${gate.userId}
        `) as Array<{ updated_at: string | Date }>;
        const currentUpdatedAt = current[0]
          ? (current[0].updated_at instanceof Date ? current[0].updated_at.toISOString() : new Date(current[0].updated_at).toISOString())
          : null;
        return Response.json(
          { error: 'Outro dispositivo sincronizou entretanto.', conflict: true, updatedAt: currentUpdatedAt },
          { status: 409 },
        );
      }
      const updatedAt = rows[0].updated_at instanceof Date ? rows[0].updated_at.toISOString() : new Date(rows[0].updated_at).toISOString();
      return Response.json({ ok: true, updatedAt });
    }
    const rows = (await sql`
      INSERT INTO lumio_snapshot (user_id, snapshot, exported_at, updated_at)
      VALUES (${gate.userId}, ${JSON.stringify(snapshot)}::jsonb, ${snapshot.exportedAt}, now())
      ON CONFLICT (user_id) DO NOTHING
      RETURNING updated_at
    `) as Array<{ updated_at: string | Date }>;
    if (rows.length === 0) {
      return Response.json({ error: 'Outro dispositivo sincronizou entretanto. Tenta novamente para reconciliar os dados.', conflict: true, updatedAt: null }, { status: 409 });
    }
    const updatedAt = rows[0].updated_at instanceof Date ? rows[0].updated_at.toISOString() : new Date(rows[0].updated_at).toISOString();
    return Response.json({ ok: true, updatedAt });
  } catch (error) {
    return dbError('PUT', error);
  }
}

export async function DELETE() {
  const gate = await requireUserId();
  if (gate instanceof Response) return gate;
  const sql = getSql();
  if (!sql) return dbUnavailable();
  try {
    await ensureTable(sql);
    await sql`DELETE FROM lumio_snapshot WHERE user_id = ${gate.userId}`;
    return Response.json({ ok: true });
  } catch (error) {
    return dbError('DELETE', error);
  }
}
