/** Postgres boolean columns (SQLite stores 0/1). Used to convert values on upload. */
export const BOOLEAN_COLUMNS: Record<string, string[]> = {
  profiles: ['is_adult_confirmed', 'plus_active'],
  user_settings: ['wifi_only_uploads'],
  trips: ['dates_fixed', 'pass_active'],
  todos: ['done'],
  last_locations: ['moving'],
  sos_alerts: ['is_test'],
  memories: ['keep_location'],
};

/** JSON columns stored as text locally. */
export const JSON_COLUMNS: Record<string, string[]> = {
  user_settings: ['notification_prefs'],
};

export function toServerRecord(table: string, data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...data };
  for (const col of BOOLEAN_COLUMNS[table] ?? []) {
    if (col in out && out[col] !== null && out[col] !== undefined) out[col] = Boolean(Number(out[col]));
  }
  for (const col of JSON_COLUMNS[table] ?? []) {
    if (typeof out[col] === 'string') {
      try {
        out[col] = JSON.parse(out[col] as string);
      } catch {
        /* leave as is; the server will reject invalid JSON */
      }
    }
  }
  return out;
}
