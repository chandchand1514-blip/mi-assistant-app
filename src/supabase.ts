import { createClient } from '@supabase/supabase-js';

const configuredSupabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
// The Supabase project URL must be the project root, not its REST API path.
// Normalize accidental /rest/v1 suffixes so Auth routes resolve to /auth/v1.
const supabaseUrl = configuredSupabaseUrl?.replace(/\/+$/, '').replace(/\/rest\/v1$/i, '');
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Supabase configuration missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
}

let cachedGoogleAccessToken: string | null = null;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  // Explicitly preserve the Supabase publishable/anon key on every API request.
  // This is a defensive fallback for environments where a fetch wrapper drops
  // the apikey header before the request reaches Supabase.
  global: {
    fetch: (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(input instanceof Request ? input.headers : undefined);
      new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
      if (!headers.has('apikey')) headers.set('apikey', supabaseAnonKey);
      return fetch(input, { ...init, headers });
    },
  },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
});

export async function signInWithGoogle() {
  if (typeof window === 'undefined') throw new Error('Google sign-in browser context unavailable.');
  const redirectTo = window.location.origin + window.location.pathname;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: { prompt: 'select_account' },
      skipBrowserRedirect: true,
    },
  });
  if (error) throw error;
  if (!data.url) throw new Error('Supabase Google sign-in URL generate nahi hua.');
  // Navigate in the current tab; this avoids popup blockers and preserves PKCE state.
  window.location.assign(data.url);
  return { ...data, redirecting: true };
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

supabase.auth.onAuthStateChange((_event, session) => {
  if (session?.provider_token) cachedGoogleAccessToken = session.provider_token;
});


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
  // First allow supabase-js to finish its built-in PKCE URL processing.
  let { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  // Some hosted/webview returns leave ?code= in the URL before a session is ready.
  // Exchange it explicitly as a fallback, then re-read the persisted session.
  if (!data.session && typeof window !== 'undefined') {
    const code = new URLSearchParams(window.location.search).get('code');
    if (code) {
      const exchange = await supabase.auth.exchangeCodeForSession(code);
      if (exchange.error) {
        const retry = await supabase.auth.getSession();
        if (!retry.error && retry.data.session) {
          data = retry.data;
        } else {
          throw exchange.error;
        }
      } else {
        data = { session: exchange.data.session, user: exchange.data.user };
      }
      if (data.session) {
        const cleanUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    }
  }

  const session = data.session;
  if (session?.provider_token) cachedGoogleAccessToken = session.provider_token;
  return { user: mapSupabaseUser(session?.user || null, session?.access_token) };
}

export async function signInWithGoogleTokenFromUrl() {
  return { user: null };
}

export async function getGoogleAuthUrl(): Promise<string> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: { prompt: 'select_account' },
      skipBrowserRedirect: true,
    },
  });
  if (error) throw error;
  if (!data.url) throw new Error('Google sign-in URL generate nahi hua.');
  return data.url;
}

export async function checkIfEmailRegistered(_email: string): Promise<boolean> {
  // Supabase intentionally prevents public account enumeration. Continue with the
  // password-reset flow; Supabase will send a reset email only for eligible accounts.
  return true;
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




// Supabase-backed data layer replacing the former Firestore collections.
export const db = {};
type DocRef = { collection: string; id: string };
type QueryRef = { collection: string; filters: Array<{ field: string; value: unknown }>; id?: string };
export function collection(_db: unknown, name: string): QueryRef { return { collection: name, filters: [] }; }
export function doc(_db: unknown, name: string, id: string): DocRef { return { collection: name, id }; }
export function where(field: string, _op: '==', value: unknown) { return { field, value }; }
export function query(ref: QueryRef, ...filters: Array<{ field: string; value: unknown }>): QueryRef {
  return { ...ref, filters: [...ref.filters, ...filters] };
}
function snapshot(row: any) {
  return { id: row?.record_id || '', exists: () => !!row, data: () => row?.data || {} };
}
async function readRecords(ref: QueryRef) {
  let request = supabase.from('cloud_records').select('record_id,data').eq('collection_name', ref.collection);
  if (ref.id) request = request.eq('record_id', ref.id);
  for (const filter of ref.filters) request = request.eq(`data->>${filter.field}`, String(filter.value));
  const { data, error } = await request;
  if (error) throw error;
  return data || [];
}
export async function getDoc(ref: DocRef) {
  const { data, error } = await supabase.from('cloud_records').select('record_id,data')
    .eq('collection_name', ref.collection).eq('record_id', ref.id).maybeSingle();
  if (error) throw error;
  return snapshot(data);
}
export async function safeSetDoc(ref: DocRef, value: Record<string, any>, options?: { merge?: boolean }) {
  let payload = value;
  if (options?.merge) {
    const current = await getDoc(ref);
    if (current.exists()) payload = { ...current.data(), ...value };
  }
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Please sign in to save your data.');
  const { error } = await supabase.from('cloud_records').upsert({
    user_id: userId, collection_name: ref.collection, record_id: ref.id,
    data: payload, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,collection_name,record_id' });
  if (error) throw error;
}
export async function deleteDoc(ref: DocRef) {
  const { error } = await supabase.from('cloud_records').delete()
    .eq('collection_name', ref.collection).eq('record_id', ref.id);
  if (error) throw error;
}
export function onSnapshot(ref: QueryRef | DocRef, onNext: (value: any) => void, onError?: (error: any) => void) {
  const queryRef: QueryRef = 'id' in ref ? { collection: ref.collection, filters: [], id: ref.id } : ref;
  let alive = true;
  const refresh = async () => {
    try {
      const rows = await readRecords(queryRef);
      if (!alive) return;
      if (queryRef.id) onNext(snapshot(rows[0] || null));
      else onNext({ forEach: (callback: (item: any) => void) => rows.forEach(row => callback(snapshot(row))) });
    } catch (error) { if (alive) onError?.(error); }
  };
  void refresh();
  const channel = supabase.channel(`cloud-records-${queryRef.collection}-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cloud_records', filter: `collection_name=eq.${queryRef.collection}` }, refresh)
    .subscribe();
  return () => { alive = false; void supabase.removeChannel(channel); };
}
export function sanitizeForFirestore<T>(value: T): T { return value; }
export const isFirestoreQuotaExceeded = false;
export enum OperationType { CREATE='create', UPDATE='update', DELETE='delete', LIST='list', GET='get', WRITE='write' }
export function handleFirestoreError(error: unknown, _operation: OperationType, path: string) {
  console.warn('Supabase data operation failed:', path, error);
}

 
// Optional Google Workspace OAuth used by the Chat and Slides integrations.
export function getCachedAccessToken(): string | null {
  return cachedGoogleAccessToken;
}

export async function loginWithGoogle() {
  const { data: current } = await supabase.auth.getSession();
  const existingToken = current.session?.provider_token || cachedGoogleAccessToken;
  if (existingToken) {
    cachedGoogleAccessToken = existingToken;
    return {
      user: mapSupabaseUser(current.session?.user || null, current.session?.access_token),
      accessToken: existingToken,
    };
  }

  const scopes = [
    'https://www.googleapis.com/auth/chat.spaces.readonly',
    'https://www.googleapis.com/auth/chat.messages.readonly',
    'https://www.googleapis.com/auth/chat.messages',
    'https://www.googleapis.com/auth/chat.messages.create',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/presentations',
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.compose',
    'https://www.googleapis.com/auth/gmail.modify',
  ].join(' ');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      scopes,
      queryParams: { prompt: 'consent select_account', access_type: 'offline' },
    },
  });
  if (error) throw error;
  return { user: null, accessToken: null, redirecting: true, url: data.url };
}

export async function updateUserProfileNameAndPhoto(name: string, photoURL?: string) {
  const updates: Record<string, any> = { display_name: name };
  if (photoURL !== undefined) updates.avatar_url = photoURL;
  const { data, error } = await supabase.auth.updateUser({ data: updates });
  if (error) throw error;
  const user = data.user;
  if (user) {
    await safeSetDoc(doc(db, 'user_profiles', user.id), {
      uid: user.id,
      displayName: name,
      email: user.email || '',
      ...(photoURL !== undefined ? { photoURL } : {}),
      updatedAt: new Date().toISOString(),
    }, { merge: true });
  }
  return mapSupabaseUser(user);
}
