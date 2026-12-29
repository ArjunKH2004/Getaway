/**
 * Local SQLite schema (PowerSync). Mirrors the synced Postgres tables; `id` is implicit.
 * SQLite has no booleans (0/1 integers) and no dates (ISO text). Money is integer paise.
 */
import { column, Schema, Table } from '@powersync/common';

const profiles = new Table({
  display_name: column.text,
  avatar_url: column.text,
  is_adult_confirmed: column.integer,
  plus_active: column.integer,
  plus_expires_at: column.text,
  created_at: column.text,
  updated_at: column.text,
});

const profile_contacts = new Table({ upi_vpa: column.text, phone: column.text, updated_at: column.text });

const user_settings = new Table({
  notification_prefs: column.text, // JSON
  wifi_only_uploads: column.integer,
  updated_at: column.text,
});

const groups = new Table({ name: column.text, created_by: column.text, created_at: column.text, updated_at: column.text });

const group_members = new Table(
  { group_id: column.text, user_id: column.text, role: column.text, joined_at: column.text },
  { indexes: { group: ['group_id'], user: ['user_id'] } },
);

const trips = new Table(
  {
    group_id: column.text,
    name: column.text,
    destination_place_id: column.text,
    destination_name: column.text,
    destination_lat: column.real,
    destination_lng: column.real,
    cover_photo_url: column.text,
    start_date: column.text,
    end_date: column.text,
    dates_fixed: column.integer,
    stage_override: column.text,
    timezone: column.text,
    travel_mode: column.text,
    pass_active: column.integer,
    archived_at: column.text,
    created_by: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { group: ['group_id'] } },
);

const trip_members = new Table(
  { trip_id: column.text, user_id: column.text, role: column.text, joined_at: column.text, invited_by: column.text },
  { indexes: { trip: ['trip_id'], user: ['user_id'] } },
);

const invites = new Table({
  code: column.text,
  group_id: column.text,
  trip_id: column.text,
  created_by: column.text,
  expires_at: column.text,
  max_uses: column.integer,
  uses: column.integer,
  revoked_at: column.text,
  created_at: column.text,
});

const ideas = new Table(
  {
    trip_id: column.text,
    type: column.text,
    title: column.text,
    place_id: column.text,
    place_name: column.text,
    lat: column.real,
    lng: column.real,
    url: column.text,
    notes: column.text,
    status: column.text,
    approved_by: column.text,
    vote_deadline: column.text,
    created_by: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { trip: ['trip_id'] } },
);

const votes = new Table(
  { idea_id: column.text, trip_id: column.text, user_id: column.text, value: column.integer, updated_at: column.text },
  { indexes: { idea: ['idea_id'], trip: ['trip_id'] } },
);

const plan_items = new Table(
  {
    trip_id: column.text,
    day: column.text,
    sort_key: column.text,
    title: column.text,
    time: column.text,
    place_id: column.text,
    place_name: column.text,
    lat: column.real,
    lng: column.real,
    notes: column.text,
    idea_id: column.text,
    created_by: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { trip_day: ['trip_id', 'day', 'sort_key'] } },
);

const todos = new Table(
  {
    trip_id: column.text,
    title: column.text,
    assignee_id: column.text,
    due_date: column.text,
    done: column.integer,
    done_by: column.text,
    sort_key: column.text,
    created_by: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { trip: ['trip_id', 'sort_key'] } },
);

const expenses = new Table(
  {
    trip_id: column.text,
    description: column.text,
    amount_paise: column.integer,
    currency: column.text,
    paid_by: column.text,
    split_type: column.text,
    spent_on: column.text,
    receipt_path: column.text,
    created_by: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { trip: ['trip_id'] } },
);

const expense_shares = new Table(
  { expense_id: column.text, trip_id: column.text, user_id: column.text, amount_paise: column.integer, shares: column.integer },
  { indexes: { expense: ['expense_id'], trip: ['trip_id'] } },
);

const settlements = new Table(
  {
    trip_id: column.text,
    from_user: column.text,
    to_user: column.text,
    amount_paise: column.integer,
    currency: column.text,
    status: column.text,
    method: column.text,
    created_by: column.text,
    paid_at: column.text,
    confirmed_at: column.text,
    created_at: column.text,
    updated_at: column.text,
  },
  { indexes: { trip: ['trip_id'] } },
);

const location_shares = new Table(
  { trip_id: column.text, user_id: column.text, started_at: column.text, ends_at: column.text, stopped_at: column.text },
  { indexes: { trip: ['trip_id'] } },
);

const last_locations = new Table(
  {
    trip_id: column.text,
    user_id: column.text,
    lat: column.real,
    lng: column.real,
    accuracy: column.real,
    battery: column.real,
    moving: column.integer,
    updated_at: column.text,
  },
  { indexes: { trip: ['trip_id'] } },
);

const sos_alerts = new Table(
  {
    trip_id: column.text,
    user_id: column.text,
    lat: column.real,
    lng: column.real,
    accuracy: column.real,
    battery: column.real,
    message: column.text,
    is_test: column.integer,
    client_created_at: column.text,
    created_at: column.text,
    dispatched_at: column.text,
    resolved_at: column.text,
    resolved_by: column.text,
  },
  { indexes: { trip: ['trip_id'] } },
);

const sos_receipts = new Table(
  {
    alert_id: column.text,
    trip_id: column.text,
    user_id: column.text,
    delivered_at: column.text,
    seen_at: column.text,
    responding_at: column.text,
  },
  { indexes: { alert: ['alert_id'] } },
);

const memories = new Table(
  {
    trip_id: column.text,
    user_id: column.text,
    photo_path: column.text,
    caption: column.text,
    day: column.text,
    place_name: column.text,
    keep_location: column.integer,
    created_at: column.text,
  },
  { indexes: { trip: ['trip_id'] } },
);

const purchases = new Table({
  trip_id: column.text,
  user_id: column.text,
  product: column.text,
  store: column.text,
  status: column.text,
  created_at: column.text,
});

const push_tokens = new Table({ user_id: column.text, token: column.text, platform: column.text, updated_at: column.text });

const consents = new Table({
  user_id: column.text,
  purpose: column.text,
  notice_version: column.text,
  granted_at: column.text,
  withdrawn_at: column.text,
});

// ---- Local-only tables (never uploaded) ----

/** Writes the server rejected. Kept so the user can retry or discard (spec: rejected uploads never retry forever). */
const sync_failures = new Table(
  {
    table_name: column.text,
    row_id: column.text,
    op: column.text, // PUT | PATCH | DELETE
    data: column.text, // JSON of the attempted values
    error: column.text,
    code: column.text,
    created_at: column.text,
  },
  { localOnly: true, indexes: { row: ['row_id'] } },
);

/** Photo upload queue (files live on device until uploaded). */
const upload_queue = new Table(
  {
    bucket: column.text,
    path: column.text,
    local_uri: column.text,
    content_type: column.text,
    target_table: column.text, // row to update once uploaded
    target_id: column.text,
    target_column: column.text,
    wifi_only: column.integer,
    attempts: column.integer,
    last_error: column.text,
    created_at: column.text,
  },
  { localOnly: true },
);

/** Device-local cache of travel times between stops (so the plan shows them offline). */
const travel_cache = new Table(
  { cache_key: column.text, seconds: column.integer, estimated: column.integer, created_at: column.text },
  { localOnly: true, indexes: { key: ['cache_key'] } },
);

/** Small device-local key/value store (e.g. "seen SOS explainer"). */
const local_kv = new Table({ key: column.text, value: column.text }, { localOnly: true, indexes: { key: ['key'] } });

export const AppSchema = new Schema({
  profiles,
  profile_contacts,
  user_settings,
  groups,
  group_members,
  trips,
  trip_members,
  invites,
  ideas,
  votes,
  plan_items,
  todos,
  expenses,
  expense_shares,
  settlements,
  location_shares,
  last_locations,
  sos_alerts,
  sos_receipts,
  memories,
  purchases,
  consents,
  push_tokens,
  sync_failures,
  upload_queue,
  travel_cache,
  local_kv,
});

export type Database = (typeof AppSchema)['types'];
export type SyncedTable = Exclude<keyof Database, 'sync_failures' | 'upload_queue' | 'local_kv' | 'travel_cache'>;
export const SYNCED_TABLES: SyncedTable[] = [
  'profiles', 'profile_contacts', 'user_settings', 'groups', 'group_members', 'trips', 'trip_members', 'invites',
  'ideas', 'votes', 'plan_items', 'todos', 'expenses', 'expense_shares', 'settlements', 'location_shares',
  'last_locations', 'sos_alerts', 'sos_receipts', 'memories', 'purchases', 'consents', 'push_tokens',
];
type Row<T extends keyof Database> = Database[T] & { id: string };
export type Profile = Row<'profiles'>;
export type Group = Row<'groups'>;
export type GroupMember = Row<'group_members'>;
export type Trip = Row<'trips'>;
export type TripMember = Row<'trip_members'>;
export type Invite = Row<'invites'>;
export type Idea = Row<'ideas'>;
export type Vote = Row<'votes'>;
export type PlanItem = Row<'plan_items'>;
export type Todo = Row<'todos'>;
export type Expense = Row<'expenses'>;
export type ExpenseShare = Row<'expense_shares'>;
export type Settlement = Row<'settlements'>;
export type LocationShare = Row<'location_shares'>;
export type LastLocation = Row<'last_locations'>;
export type SosAlert = Row<'sos_alerts'>;
export type SosReceipt = Row<'sos_receipts'>;
export type Memory = Row<'memories'>;
export type SyncFailure = Row<'sync_failures'>;
export type UploadJob = Row<'upload_queue'>;
