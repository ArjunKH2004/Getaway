/**
 * Pending / synced / failed state for every local write.
 * - pending: the row id is in PowerSync's upload queue (ps_crud).
 * - failed: the server rejected it for good (recorded in sync_failures by the connector).
 * - synced: neither.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { db } from './powersync';
import { SYNCED_TABLES, type SyncFailure, type SyncedTable } from './schema';
import { insertSql, updateSql } from './mutations';

export type RowSyncState = 'pending' | 'synced' | 'failed';

interface SyncStateValue {
  pending: Set<string>;
  failures: SyncFailure[];
  failedIds: Set<string>;
  pendingCount: number;
  retry: (failureId: string) => Promise<void>;
  discard: (failureId: string) => Promise<void>;
}

const Ctx = createContext<SyncStateValue>({
  pending: new Set(),
  failures: [],
  failedIds: new Set(),
  pendingCount: 0,
  retry: async () => {},
  discard: async () => {},
});

async function readPending(): Promise<Set<string>> {
  const rows = await db.getAll<{ data: string }>('SELECT data FROM ps_crud');
  const ids = new Set<string>();
  for (const r of rows) {
    try {
      const d = JSON.parse(r.data) as { id?: string };
      if (d.id) ids.add(d.id);
    } catch {
      /* ignore malformed */
    }
  }
  return ids;
}

export function SyncStateProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [failures, setFailures] = useState<SyncFailure[]>([]);

  const refresh = useCallback(() => {
    Promise.all([readPending(), db.getAll<SyncFailure>('SELECT * FROM sync_failures ORDER BY created_at DESC')]).then(
      ([p, f]) => {
        setPending(p);
        setFailures(f);
      },
      () => {
        /* database not ready yet */
      },
    );
  }, []);

  useEffect(() => {
    refresh();
    // Local writes change synced tables; uploads change the sync status.
    const offChange = db.onChange(
      { onChange: refresh },
      { tables: [...SYNCED_TABLES, 'sync_failures'], throttleMs: 250 },
    );
    const offStatus = db.registerListener({ statusChanged: refresh });
    return () => {
      offChange();
      offStatus();
    };
  }, [refresh]);

  const retry = useCallback(async (failureId: string) => {
    const f = await db.getOptional<SyncFailure>('SELECT * FROM sync_failures WHERE id = ?', [failureId]);
    if (!f) return;
    const data = JSON.parse(f.data ?? '{}') as Record<string, string | number | null>;
    const table = f.table_name as SyncedTable;
    await db.writeTransaction(async (tx) => {
      // Re-apply the change locally so it re-enters the upload queue.
      if (f.op === 'PUT') {
        const [sql, params] = insertSql(table, { ...data, id: f.row_id! });
        await tx.execute(sql, params);
      } else if (f.op === 'PATCH') {
        const [sql, params] = updateSql(table, f.row_id!, data);
        await tx.execute(sql, params);
      } else if (f.op === 'DELETE') {
        await tx.execute(`DELETE FROM ${table} WHERE id = ?`, [f.row_id]);
      }
      await tx.execute('DELETE FROM sync_failures WHERE id = ?', [failureId]);
    });
  }, []);

  const discard = useCallback(async (failureId: string) => {
    // The server copy already won (PowerSync replaced the local row once the queue emptied).
    await db.execute('DELETE FROM sync_failures WHERE id = ?', [failureId]);
  }, []);

  const value = useMemo<SyncStateValue>(
    () => ({
      pending,
      failures,
      failedIds: new Set(failures.map((f) => f.row_id!).filter(Boolean)),
      pendingCount: pending.size,
      retry,
      discard,
    }),
    [pending, failures, retry, discard],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSyncState = () => useContext(Ctx);

export function useRowSyncState(id: string | null | undefined): RowSyncState {
  const { pending, failedIds } = useSyncState();
  if (!id) return 'synced';
  if (failedIds.has(id)) return 'failed';
  if (pending.has(id)) return 'pending';
  return 'synced';
}
