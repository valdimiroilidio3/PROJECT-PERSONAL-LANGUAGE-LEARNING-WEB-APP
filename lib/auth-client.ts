'use client';

import { createAuthClient } from '@neondatabase/auth/next';

/**
 * Cliente Neon Auth no browser — sem argumentos: o better-auth usa
 * `<origem>/api/auth` por defeito, que é onde montamos o handler.
 * Nunca contém segredos.
 */
export const authClient = createAuthClient();
