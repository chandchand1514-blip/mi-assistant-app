import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Supabase configuration missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
});

export async function signInWithGoogle() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
  return data;
}

export async function signUpWithEmail(email: string, password: string, displayName: string) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { display_name: displayName.trim() || email.split('@')[0] },
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) throw error;
  return mapSupabaseUser(data.user, data.session?.access_token);
}

export async function loginWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  return mapSupabaseUser(data.user, data.session?.access_token);
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: window.location.origin,
  });
  if (error) throw error;
  return { success: true, message: 'Password reset link email par bhej diya gaya hai.' };
}

export async function logoutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export const onSupabaseAuthStateChange = supabase.auth.onAuthStateChange;


export type SupabaseAppUser = {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  phoneNumber: string | null;
  getIdToken: () => Promise<string>;
};

export function mapSupabaseUser(user: import('@supabase/supabase-js').User | null, accessToken?: string): SupabaseAppUser | null {
  if (!user) return null;
  return {
    uid: user.id,
    email: user.email ?? null,
    displayName: (user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || null) as string | null,
    photoURL: (user.user_metadata?.avatar_url || user.user_metadata?.picture || null) as string | null,
    phoneNumber: user.phone ?? null,
    getIdToken: async () => {
      if (accessToken) return accessToken;
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token || '';
    },
  };
}

export const auth = { currentUser: null as SupabaseAppUser | null };

export function onAuthStateChanged(_auth: typeof auth, callback: (user: SupabaseAppUser | null) => void) {
  supabase.auth.getSession().then(({ data }) => {
    const mapped = mapSupabaseUser(data.session?.user || null, data.session?.access_token);
    auth.currentUser = mapped;
    callback(mapped);
  });
  const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
    const mapped = mapSupabaseUser(session?.user || null, session?.access_token);
    auth.currentUser = mapped;
    callback(mapped);
  });
  return () => listener.subscription.unsubscribe();
}

export async function signInWithGoogleCredential(idToken: string) {
  const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
  if (error) throw error;
  return { user: mapSupabaseUser(data.user, data.session?.access_token) };
}

export async function signInWithGoogleRedirect() {
  return signInWithGoogle();
}

export async function loginWithGoogleRedirect() {
  return signInWithGoogle();
}

export async function handleRedirectResult() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return { user: mapSupabaseUser(data.session?.user || null, data.session?.access_token) };
}

export async function signInWithGoogleTokenFromUrl() {
  return { user: null };
}

export async function getGoogleAuthUrl() {
  return signInWithGoogle();
}

export async function checkIfEmailRegistered(email: string): Promise<boolean> {
  const { data, error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: false } });
  if (error && /not found|user not found/i.test(error.message)) return false;
  return !error && !!data;
}

export async function resetPasswordWithNewPassword(_email: string, newPass: string) {
  if (newPass.length < 6) throw new Error('Password kam se kam 6 characters ka hona chahiye.');
  const { error } = await supabase.auth.updateUser({ password: newPass });
  if (error) throw error;
  return { success: true, message: 'Aapka naya password safaltapoorvak set ho gaya hai!' };
}

export async function retrieveOrGenerateUserPassword(_email: string): Promise<string> {
  throw new Error('Security ke liye password recover nahi kiya ja sakta. Forgot Password email link ka use karein.');
}

export async function sendPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: window.location.origin });
  if (error) throw error;
  return { success: true, message: 'Password reset link email par bhej diya gaya hai.' };
}

export async function logoutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}


// Supabase-backed document store compatibility for the existing app data model.
// Requires the SQL migration in supabase/migrations/202612080001_cloud_records.sql.
export const db = {};
type DocRef = { collection: string; id: string };
type QueryRef = { collection: string; filters: Array<{ field: string; value: unknown }>; id?: string };
export function collection(_db: unknown, name: string): QueryRef { return { collection: name, filters: [] }; }
export function doc(_db: unknown, name: string, id: string): DocRef { return { collection: name, id }; }
export function where(field: string, _op: '==', value: unknown) { return { field, value }; }
export function query(ref: QueryRef, ...filters: Array<{ field: string; value: unknown }>): QueryRef {
  return { ...ref, filters: [...ref.filters, ...filters] };
}
function rowToSnapshot(row: any) {
  return { id: row.record_id, exists: () => !!row, data: () => row.data || {} };
}
async function selectRecords(ref: QueryRef) {
  let q = supabase.from('cloud_records').select('record_id,data,updated_at').eq('collection_name', ref.collection);
  if (ref.id) q = q.eq('record_id', ref.id);
  for (const f of ref.filters) q = q.eq(`data->>${f.field}`, String(f.value));
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}
export async function getDoc(ref: DocRef) {
  const { data, error } = await supabase.from('cloud_records').select('record_id,data').eq('collection_name', ref.collection).eq('record_id', ref.id).maybeSingle();
  if (error) throw error;
  return rowToSnapshot(data);
}
export async function safeSetDoc(ref: DocRef, value: Record<string, any>, options?: { merge?: boolean }) {
  let next = value;
  if (options?.merge) {
    const existing = await getDoc(ref);
    if (existing.exists()) next = { ...existing.data(), ...value };
  }
  const { data: session } = await supabase.auth.getSession();
  const userId = session.session?.user.id;
  if (!userId) throw new Error('Please sign in to save your data.');
  const { error } = await supabase.from('cloud_records').upsert({
    user_id: userId,
    collection_name: ref.collection,
    record_id: ref.id,
    data: next,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,collection_name,record_id' });
  if (error) throw error;
}
export async function deleteDoc(ref: DocRef) {
  const { error } = await supabase.from('cloud_records').delete().eq('collection_name', ref.collection).eq('record_id', ref.id);
  if (error) throw error;
}
export function onSnapshot(ref: QueryRef | DocRef, next: (snapshot: any) => void, error?: (err: any) => void) {
  const qref: QueryRef = 'id' in ref ? { collection: ref.collection, filters: [], id: ref.id } : ref;
  let active = true;
  const refresh = async () => {
    try {
      const rows = await selectRecords(qref);
      if (!active) return;
      if (qref.id) next(rowToSnapshot(rows[0] || null));
      else next({ forEach: (fn: (snap: any) => void) => rows.forEach(row => fn(rowToSnapshot(row))) });
    } catch (e) { if (active) error?.(e); }
  };
  void refresh();
  const channel = supabase.channel(`records:${qref.collection}:${qref.id || 'all'}:${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cloud_records', filter: `collection_name=eq.${qref.collection}` }, refresh)
    .subscribe();
  return () => { active = false; void supabase.removeChannel(channel); };
}
export function sanitizeForFirestore<T>(value: T): T { return value; }
export const isFirestoreQuotaExceeded = false;
export enum OperationType { CREATE='create', UPDATE='update', DELETE='delete', LIST='list', GET='get', WRITE='write' }
export function handleFirestoreError(error: unknown, _operation: OperationType, path: string) {
  console.warn('Supabase data operation failed:', path, error);
}
