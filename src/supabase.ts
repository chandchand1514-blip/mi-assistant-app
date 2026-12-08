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
  return data;
}

export async function loginWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  return data;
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
