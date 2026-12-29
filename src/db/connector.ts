/**
 * PowerSync <-> Supabase connector.
 * - fetchCredentials: the Supabase session JWT (PowerSync verifies it directly).
 * - uploadData: replays queued local writes against Supabase (RLS applies).
 *   Fatal errors (bad data, constraint or permission failures) are recorded in the local
 *   `sync_failures` table and the transaction is completed so it NEVER retries forever.
 *   Network / 5xx errors throw, so PowerSync retries with backoff.
 */
import type { CommonPowerSyncDatabase, CrudEntry, PowerSyncBackendConnector } from '@powersync/common';
import { UpdateType } from '@powersync/common';
import { env } from '../lib/env';
import { supabase } from '../lib/supabase';
import { toServerRecord } from './booleans';
import { uuidv4 } from '../lib/uuid';

/** Postgres error classes that will never succeed on retry. */
const FATAL = [/^22...$/, /^23...$/, /^42501$/, /^42P01$/, /^42703$/, /^P0001$/, /^PGRST\d+$/];

export function isFatal(code: string | undefined | null): boolean {
  return !!code && FATAL.some((re) => re.test(code));
}

async function applyOp(op: CrudEntry): Promise<{ code?: string; message?: string } | null> {
  const table = supabase.from(op.table);
  switch (op.op) {
    case UpdateType.PUT: {
      const record = toServerRecord(op.table, { ...op.opData, id: op.id });
      const { error } = await table.upsert(record);
      return error;
    }
    case UpdateType.PATCH: {
      const { error } = await table.update(toServerRecord(op.table, op.opData ?? {})).eq('id', op.id);
      return error;
    }
    case UpdateType.DELETE: {
      const { error } = await table.delete().eq('id', op.id);
      return error;
    }
  }
  return null;
}

export class SupabaseConnector implements PowerSyncBackendConnector {
  async fetchCredentials() {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) return null;
    return {
      endpoint: env.powersyncUrl,
      token: data.session.access_token,
      expiresAt: data.session.expires_at ? new Date(data.session.expires_at * 1000) : undefined,
    };
  }

  async uploadData(database: CommonPowerSyncDatabase): Promise<void> {
    const tx = await database.getNextCrudTransaction();
    if (!tx) return;

    for (const op of tx.crud) {
      let error: { code?: string; message?: string } | null;
      try {
        error = await applyOp(op);
      } catch (e) {
        // fetch failed: offline or server unreachable. Retry later.
        throw e;
      }
      if (!error) continue;
      if (!isFatal(error.code)) {
        // Transient (e.g. 5xx, timeouts): throw so PowerSync retries this transaction later.
        throw new Error(`Upload failed (${error.code ?? 'unknown'}): ${error.message ?? ''}`);
      }
      // Rejected for good: remember it so the UI can show "failed" with retry / discard.
      await database.execute(
        `INSERT INTO sync_failures (id, table_name, row_id, op, data, error, code, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuidv4(),
          op.table,
          op.id,
          op.op,
          JSON.stringify(op.opData ?? {}),
          error.message ?? 'Rejected by the server',
          error.code ?? '',
          new Date().toISOString(),
        ],
      );
    }
    await tx.complete();
  }
}
