import { supabase } from './supabase';

type Ref = { kind: 'doc' | 'collection' | 'query'; table: string; id?: string; filters?: Array<{ field: string; value: unknown }> };
const db = { provider: 'supabase' };

const TABLE_MAP: Record<string, string> = {
  sessions: 'chat_sessions',
  user_profiles: 'user_profiles',
  payment_utrs: 'payment_utrs',
  published_apps: 'published_apps',
  user_files: 'user_files',
  created_android_apps: 'created_android_apps',
};

function tableName(name: string) {
  return TABLE_MAP[name] || name;
}

function toDatabase(table: string, value: Record<string, any>) {
  const row: Record<string, any> = { ...value };
  if (table === 'chat_sessions') {
    if ('userId' in row) { row.user_id = row.userId; delete row.userId; }
    if ('isPinned' in row) { row.is_pinned = row.isPinned; delete row.isPinned; }
    if ('updatedAt' in row) { row.updated_at = row.updatedAt; delete row.updatedAt; }
    if ('createdAt' in row) { row.created_at = row.createdAt; delete row.createdAt; }
    if ('messages' in row) { row.messages = row.messages ?? []; }
  } else if (table === 'user_profiles') {
    if ('uid' in row) { row.id = row.uid; delete row.uid; }
    if ('displayName' in row) { row.display_name = row.displayName; delete row.displayName; }
    if ('photoURL' in row) { row.photo_url = row.photoURL; delete row.photoURL; }
  } else if (table === 'payment_utrs') {
    if ('customerName' in row) { row.customer_name = row.customerName; delete row.customerName; }
    if ('customerPhone' in row) { row.customer_phone = row.customerPhone; delete row.customerPhone; }
    if ('submittedAt' in row) { row.submitted_at = row.submittedAt; delete row.submittedAt; }
    if ('approvedAt' in row) { row.approved_at = row.approvedAt; delete row.approvedAt; }
  } else if (table === 'published_apps') {
    if ('publishedAt' in row) { row.published_at = row.publishedAt; delete row.publishedAt; }
  }
  return row;
}

function fromDatabase(table: string, value: Record<string, any>) {
  const row: Record<string, any> = { ...value };
  if (table === 'chat_sessions') {
    row.userId = row.user_id; delete row.user_id;
    row.isPinned = row.is_pinned; delete row.is_pinned;
    row.updatedAt = row.updated_at; delete row.updated_at;
    row.createdAt = row.created_at; delete row.created_at;
  } else if (table === 'user_profiles') {
    row.uid = row.id; delete row.id;
    row.displayName = row.display_name; delete row.display_name;
    row.photoURL = row.photo_url; delete row.photo_url;
  } else if (table === 'payment_utrs') {
    row.customerName = row.customer_name; delete row.customer_name;
    row.customerPhone = row.customer_phone; delete row.customer_phone;
    row.submittedAt = row.submitted_at; delete row.submitted_at;
    row.approvedAt = row.approved_at; delete row.approved_at;
  } else if (table === 'published_apps') {
    row.publishedAt = row.published_at; delete row.published_at;
  }
  return row;
}

export function doc(_db: unknown, table: string, id: string): Ref {
  return { kind: 'doc', table: tableName(table), id };
}
export function collection(_db: unknown, table: string): Ref {
  return { kind: 'collection', table: tableName(table), filters: [] };
}
export function where(field: string, _operator: string, value: unknown) {
  return { field, value };
}
export function query(ref: Ref, ...filters: Array<{ field: string; value: unknown }>): Ref {
  return { ...ref, kind: 'query', filters };
}

function applyFilters(builder: any, ref: Ref) {
  let result = builder;
  for (const filter of ref.filters || []) {
    const field = filter.field === 'userId' ? 'user_id' : filter.field;
    result = result.eq(field, filter.value);
  }
  return result;
}

export async function getDoc(ref: Ref) {
  let builder = supabase.from(ref.table).select('*');
  if (ref.id) builder = builder.eq('id', ref.id);
  const { data, error } = await builder.maybeSingle();
  if (error) throw error;
  const value = data ? fromDatabase(ref.table, data as Record<string, any>) : null;
  return { id: ref.id, exists: () => Boolean(value), data: () => value };
}

export async function setDoc(ref: Ref, value: Record<string, any>, options?: { merge?: boolean }) {
  const row = toDatabase(ref.table, value);
  if (ref.id) row.id = ref.id;
  if (ref.table === 'user_profiles' && !row.id) {
    const { data } = await supabase.auth.getUser();
    if (data.user) row.id = data.user.id;
  }
  const { error } = await supabase.from(ref.table).upsert(row, { onConflict: 'id' });
  if (error) throw error;
}

export async function deleteDoc(ref: Ref) {
  if (!ref.id) throw new Error('Document ID missing');
  const { error } = await supabase.from(ref.table).delete().eq('id', ref.id);
  if (error) throw error;
}

export function onSnapshot(ref: Ref, next: (snapshot: any) => void, onError?: (error: any) => void) {
  let active = true;
  let channel: ReturnType<typeof supabase.channel> | null = null;
  const load = async () => {
    try {
      if (ref.kind === 'doc') {
        const snapshot = await getDoc(ref);
        if (active) next(snapshot);
        return;
      }
      let builder = supabase.from(ref.table).select('*');
      builder = applyFilters(builder, ref);
      const { data, error } = await builder;
      if (error) throw error;
      if (active) {
        const docs = (data || []).map((row: any) => ({
          id: row.id,
          data: () => fromDatabase(ref.table, row),
          exists: () => true,
        }));
        next({ docs, forEach: (fn: (item: any) => void) => docs.forEach(fn), size: docs.length, empty: docs.length === 0 });
      }
    } catch (error) {
      if (active) onError?.(error);
    }
  };
  load();
  channel = supabase.channel('mi-assistant-' + ref.table + '-' + Math.random().toString(36).slice(2));
  channel.on('postgres_changes', { event: '*', schema: 'public', table: ref.table }, () => { void load(); }).subscribe();
  return () => {
    active = false;
    if (channel) void supabase.removeChannel(channel);
  };
}

export { db };
