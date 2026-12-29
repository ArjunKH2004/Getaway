/**
 * Local-first writes. Every write goes to the on-device SQLite database first; PowerSync
 * queues it and uploads through the connector. Column names are validated against the
 * schema so values are always bound parameters (no SQL injection through keys).
 */
import { db } from './powersync';
import { AppSchema, type SyncedTable } from './schema';
import { uuidv4 } from '../lib/uuid';

type Value = string | number | null | boolean | undefined;
type Row = Record<string, Value>;

const columns = new Map<string, Set<string>>(
  AppSchema.tables.map((t) => [t.name, new Set(t.columns.map((c) => c.name))]),
);

function clean(table: string, values: Row): [string[], (string | number | null)[]] {
  const allowed = columns.get(table);
  if (!allowed) throw new Error(`Unknown table ${table}`);
  const keys: string[] = [];
  const params: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(values)) {
    if (k === 'id' || v === undefined) continue;
    if (!allowed.has(k)) throw new Error(`Unknown column ${table}.${k}`);
    keys.push(k);
    params.push(typeof v === 'boolean' ? (v ? 1 : 0) : v);
  }
  return [keys, params];
}

const now = () => new Date().toISOString();

/** Insert (or replace) a row. Returns its id (client-generated UUID unless given). */
export async function insert(table: SyncedTable, values: Row & { id?: string }): Promise<string> {
  const id = values.id ?? uuidv4();
  const withTimes: Row = { ...values };
  const cols = columns.get(table)!;
  if (cols.has('created_at') && withTimes.created_at === undefined) withTimes.created_at = now();
  if (cols.has('updated_at') && withTimes.updated_at === undefined) withTimes.updated_at = now();
  const [keys, params] = clean(table, withTimes);
  await db.execute(
    `INSERT OR REPLACE INTO ${table} (id${keys.map((k) => `, ${k}`).join('')}) VALUES (?${keys.map(() => ', ?').join('')})`,
    [id, ...params],
  );
  return id;
}

export async function update(table: SyncedTable, id: string, patch: Row): Promise<void> {
  const cols = columns.get(table)!;
  const withTime: Row = { ...patch };
  if (cols.has('updated_at') && withTime.updated_at === undefined) withTime.updated_at = now();
  const [keys, params] = clean(table, withTime);
  if (keys.length === 0) return;
  await db.execute(`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...params, id]);
}

export async function remove(table: SyncedTable, id: string): Promise<void> {
  await db.execute(`DELETE FROM ${table} WHERE id = ?`, [id]);
}

/** Several writes that must queue together (one upload transaction). */
export interface Tx {
  execute: (sql: string, params?: unknown[]) => Promise<unknown>;
  getAll: <T>(sql: string, params?: unknown[]) => Promise<T[]>;
}

export async function transaction(fn: (tx: Tx) => Promise<void>) {
  await db.writeTransaction(async (tx) => {
    await fn({
      execute: (sql, params) => tx.execute(sql, params as never[]),
      getAll: <T,>(sql: string, params?: unknown[]) => tx.getAll<T>(sql, params as never[]),
    });
  });
}

/** Build INSERT OR REPLACE SQL for use inside transaction(). */
export function insertSql(table: SyncedTable, values: Row & { id: string }): [string, (string | number | null)[]] {
  const cols = columns.get(table)!;
  const withTimes: Row = { ...values };
  if (cols.has('created_at') && withTimes.created_at === undefined) withTimes.created_at = now();
  if (cols.has('updated_at') && withTimes.updated_at === undefined) withTimes.updated_at = now();
  const [keys, params] = clean(table, withTimes);
  return [
    `INSERT OR REPLACE INTO ${table} (id${keys.map((k) => `, ${k}`).join('')}) VALUES (?${keys.map(() => ', ?').join('')})`,
    [values.id, ...params],
  ];
}

export function updateSql(table: SyncedTable, id: string, patch: Row): [string, (string | number | null)[]] {
  const cols = columns.get(table)!;
  const withTime: Row = { ...patch };
  if (cols.has('updated_at') && withTime.updated_at === undefined) withTime.updated_at = now();
  const [keys, params] = clean(table, withTime);
  return [`UPDATE ${table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...params, id]];
}

export async function getKv(key: string): Promise<string | null> {
  const row = await db.getOptional<{ value: string }>('SELECT value FROM local_kv WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setKv(key: string, value: string): Promise<void> {
  await db.writeTransaction(async (tx) => {
    await tx.execute('DELETE FROM local_kv WHERE key = ?', [key]);
    await tx.execute('INSERT INTO local_kv (id, key, value) VALUES (?, ?, ?)', [uuidv4(), key, value]);
  });
}
