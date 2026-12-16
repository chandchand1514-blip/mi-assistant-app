import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { supabase, getSupabaseUserDisplayName } from './supabase';

export interface AppUser {
  uid: string;
  id: string;
  email: string | null;
  displayName: string;
  photoURL: string;
  phoneNumber: string | null;
  emailVerified: boolean;
  isAnonymous: false;
  getIdToken: () => Promise<string>;
  getIdTokenResult: () => Promise<{ token: string }>;
  providerData: Array<{ providerId: string; email: string | null }>;
}

type SupabaseUserLike = {
  id: string;
  email?: string;
  phone?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
  email_confirmed_at?: string | null;
};

let currentUser: AppUser | null = null;
let cachedGoogleAccessToken: string | null = null;

function isNativeAndroidRuntime() {
  if (typeof window === 'undefined') return false;
  const capacitor = (window as any).Capacitor;
  const ua = navigator.userAgent || '';
  return Boolean(
    capacitor?.isNativePlatform?.() ||
    capacitor?.getPlatform?.() === 'android' ||
    (/Android/i.test(ua) && /\bwv\b/i.test(ua))
  );
}

function getAuthRedirectUrl() {
  if (typeof window === 'undefined') return undefined;
  if (isNativeAndroidRuntime()) return 'miassistant://auth/callback';
  return String(import.meta.env.VITE_SUPABASE_AUTH_REDIRECT_URL || window.location.origin);
}

// Supabase's web callback remains unchanged. In an Android APK, Google returns
// through the registered miassistant:// deep link and the PKCE code is exchanged
// inside the same Supabase client/session used by the website.
let nativeCallbackListenerStarted = false;
let nativeCallbackInProgress = false;
async function handleNativeOAuthCallback(url: string) {
  if (nativeCallbackInProgress || typeof window === 'undefined') return;
  try {
    const callback = new URL(url);
    if (callback.protocol !== 'miassistant:' || callback.hostname !== 'auth' || callback.pathname !== '/callback') return;
    const code = callback.searchParams.get('code');
    if (!code) throw new Error('Google callback did not contain an authorization code.');
    nativeCallbackInProgress = true;
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    currentUser = mapUser((await supabase.auth.getUser()).data.user as SupabaseUserLike);
    try { await Browser.close(); } catch {}
    window.history.replaceState({}, document.title, '/');
  } catch (error) {
    console.warn('MI Assistant Android Google callback failed:', error);
  } finally {
    nativeCallbackInProgress = false;
  }
}
function installNativeOAuthCallback() {
  if (nativeCallbackListenerStarted || typeof window === 'undefined') return;
  if (!isNativeAndroidRuntime()) return;
  nativeCallbackListenerStarted = true;
  App.addListener('appUrlOpen', ({ url }) => handleNativeOAuthCallback(url)).catch((error) => {
    nativeCallbackListenerStarted = false;
    console.warn('MI Assistant Android callback listener unavailable:', error);
  });
  App.getLaunchUrl().then((launch) => {
    if (launch?.url) return handleNativeOAuthCallback(launch.url);
  }).catch((error) => console.warn('MI Assistant Android launch callback unavailable:', error));
}
installNativeOAuthCallback();

function mapUser(user: SupabaseUserLike | null | undefined, accessToken?: string | null): AppUser | null {
  if (!user) return null;
  const metadata = user.user_metadata || {};
  // Always read the latest Supabase session token. A token captured when the
  // user object was first created can expire while the app remains open.
  const tokenGetter = async () => {
    let { data, error } = await supabase.auth.getSession();
    if (error) throw new Error(error.message || 'Could not read the sign-in session.');
    // Android WebView may pause while backgrounded; its cached access token can expire
    // before Supabase's auto-refresh timer runs. Refresh proactively before API calls.
    const expiresSoon = !data.session?.expires_at || data.session.expires_at * 1000 <= Date.now() + 90_000;
    if (!data.session?.access_token || expiresSoon) {
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error) throw new Error(refreshed.error.message || 'Session expired. Please sign in again.');
      data = { ...data, session: refreshed.data.session };
    }
    if (!data.session?.access_token) throw new Error('Session expired. Please sign in again.');
    return data.session.access_token;
  };
  return {
    uid: user.id,
    id: user.id,
    email: user.email || null,
    displayName: getSupabaseUserDisplayName(user),
    photoURL: String(metadata.avatar_url || metadata.picture || metadata.photo_url || ''),
    phoneNumber: user.phone || null,
    emailVerified: Boolean(user.email_confirmed_at),
    isAnonymous: false,
    getIdToken: tokenGetter,
    getIdTokenResult: async () => ({ token: await tokenGetter() }),
    providerData: [{ providerId: String(user.app_metadata?.provider || 'email'), email: user.email || null }],
  };
}

export const auth = Object.defineProperty({}, 'currentUser', {
  enumerable: true,
  get: () => currentUser,
}) as { readonly currentUser: AppUser | null };

export function onAuthStateChanged(_auth: unknown, callback: (user: AppUser | null) => void) {
  let active = true;
  supabase.auth.getSession().then(({ data }) => {
    if (!active) return;
    currentUser = mapUser(data.session?.user as SupabaseUserLike, data.session?.access_token);
    callback(currentUser);
  }).catch((error) => console.warn('Supabase session restore failed:', error));

  const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
    cachedGoogleAccessToken = session?.provider_token || cachedGoogleAccessToken;
    currentUser = mapUser(session?.user as SupabaseUserLike, session?.access_token);
    if (active) callback(currentUser);
  });
  return () => {
    active = false;
    listener.subscription.unsubscribe();
  };
}

export async function signInWithGoogleCredential(idToken: string) {
  if (!idToken) throw new Error('Google credential missing. Please try again.');
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: idToken,
  });
  if (error) throw new Error(error.message || 'Google sign in failed.');
  currentUser = mapUser(data.user as SupabaseUserLike, data.session?.access_token);
  try {
    localStorage.setItem('user_profile_name', currentUser?.displayName || '');
    localStorage.setItem('user_profile_email', currentUser?.email || '');
    if (currentUser?.photoURL) localStorage.setItem('user_profile_photo', currentUser.photoURL);
  } catch {}
  return { user: currentUser };
}

export async function loginWithGoogle() {
  const { data: existing } = await supabase.auth.getSession();
  if (existing.session?.provider_token) {
    cachedGoogleAccessToken = existing.session.provider_token;
    return { user: mapUser(existing.session.user as SupabaseUserLike), accessToken: cachedGoogleAccessToken };
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      scopes: 'https://www.googleapis.com/auth/chat.spaces.readonly https://www.googleapis.com/auth/chat.messages https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/presentations https://www.googleapis.com/auth/spreadsheets',
      redirectTo: getAuthRedirectUrl(),
    },
  });
  if (error) throw error;
  if (data.url && typeof window !== 'undefined') window.location.assign(data.url);
  return { user: currentUser, accessToken: cachedGoogleAccessToken, redirecting: true };
}

export async function loginWithGoogleRedirect() {
  const nativeAndroid = isNativeAndroidRuntime();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: getAuthRedirectUrl(),
      ...(nativeAndroid ? { skipBrowserRedirect: true } : {}),
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
  if (data.url && typeof window !== 'undefined') {
    if (nativeAndroid) {
      // Open OAuth in an Android Custom Tab. Supabase returns to the
      // miassistant:// deep link, which the App plugin exchanges for a session.
      await Browser.open({ url: data.url });
    } else {
      window.location.assign(data.url);
    }
  }
  return { user: null, redirecting: true };
}

export async function getGoogleAuthUrl(): Promise<string> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { skipBrowserRedirect: true, redirectTo: getAuthRedirectUrl(), queryParams: { prompt: 'select_account' } },
  });
  if (error || !data.url) throw error || new Error('Google sign-in URL could not be created.');
  return data.url;
}

export const GOOGLE_ACCOUNT_CHOOSER_URL = '';

export async function signInWithGoogleTokenFromUrl() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const idToken = params.get('id_token') || new URLSearchParams(window.location.search).get('id_token');
  if (!idToken) return null;
  const result = await signInWithGoogleCredential(idToken);
  window.history.replaceState({}, document.title, window.location.pathname);
  return result;
}

export async function handleRedirectResult() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session) return null;
  cachedGoogleAccessToken = data.session.provider_token || null;
  currentUser = mapUser(data.session.user as SupabaseUserLike, data.session.access_token);
  return { user: currentUser, accessToken: cachedGoogleAccessToken };
}

export async function signUpWithEmail(arg1: string, arg2: string, arg3?: string) {
  let email = '';
  let password = '';
  let displayName = 'MI Assistant User';
  if (arg1.includes('@')) {
    email = arg1.trim().toLowerCase();
    password = arg2;
    displayName = arg3?.trim() || email.split('@')[0];
  } else {
    displayName = arg1.trim() || displayName;
    email = arg2.trim().toLowerCase();
    password = arg3 || '';
  }
  if (!email || !email.includes('@')) throw new Error('Kripya sahi Email ID dalein.');
  if (password.length < 6) throw new Error('Password kam se kam 6 characters ka hona chahiye.');
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: displayName, name: displayName } },
  });
  if (error) {
    if (/already registered|already been registered|user already registered/i.test(error.message)) {
      throw new Error('Ye Email ID pehle se registered hai. Kripya Sign In karein.');
    }
    throw new Error(error.message);
  }
  currentUser = mapUser(data.user as SupabaseUserLike, data.session?.access_token);
  if (!data.session) {
    throw new Error('Account ban gaya hai. Apne email inbox mein confirmation link verify karke phir Sign In karein.');
  }
  return currentUser;
}

export async function loginWithEmail(email: string, password: string) {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) throw new Error('Kripya Email ID aur Password dono bharein.');
  const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
  if (error) {
    if (/invalid login credentials/i.test(error.message)) throw new Error('Galat Email ID ya Password. Kripya check karein.');
    throw new Error(error.message);
  }
  currentUser = mapUser(data.user as SupabaseUserLike, data.session?.access_token);
  try {
    localStorage.setItem('user_profile_name', currentUser?.displayName || '');
    localStorage.setItem('user_profile_email', cleanEmail);
  } catch {}
  return currentUser;
}

export async function sendPasswordReset(email: string) {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) throw new Error('Kripya registered Email ID dalein.');
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
  });
  if (error) throw new Error(error.message);
  return { success: true, message: `Password reset link ${cleanEmail} par bhej diya gaya hai! Apni Email inbox/spam folder check karein.` };
}

export async function resetPasswordWithNewPassword(email: string, newPassword: string, resetToken?: string) {
  if (newPassword.length < 6) throw new Error('Password kam se kam 6 characters ka hona chahiye.');
  if (!resetToken) throw new Error('Pehle Forgot Password mein email OTP verify karein.');
  const response = await fetch('/api/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resetToken, newPassword }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Password reset nahi ho saka.');
  const user = await loginWithEmail(email, newPassword);
  return { success: true, user, message: 'Aapka naya password safaltapoorvak set ho gaya hai!' };
}

export async function retrieveOrGenerateUserPassword(_email: string): Promise<string> {
  throw new Error('Password ko suraksha ke liye retrieve ya generate karke dikhaya nahi ja sakta. Forgot Password ka istemal karein.');
}

export async function checkIfEmailRegistered(email: string): Promise<boolean> {
  // Do not enumerate accounts. Allow the OTP flow for any syntactically valid address;
  // the server verifies the account only after the email owner proves control.
  const cleanEmail = email.trim().toLowerCase();
  return Boolean(cleanEmail && cleanEmail.includes('@'));
}

export async function updateUserProfileNameAndPhoto(name: string, photoURL?: string) {
  const attributes: Record<string, unknown> = { data: { full_name: name, name, ...(photoURL !== undefined ? { avatar_url: photoURL } : {}) } };
  const { data, error } = await supabase.auth.updateUser(attributes as any);
  if (error) throw error;
  const user = data.user as SupabaseUserLike;
  // The auth.users trigger mirrors profile metadata into user_profiles securely.
  // Avoid a client-side upsert that would require a broad INSERT RLS policy.
  currentUser = mapUser(user);
  try {
    localStorage.setItem('user_profile_name', name);
    if (photoURL !== undefined) localStorage.setItem('user_profile_photo', photoURL);
  } catch {}
  return currentUser;
}

export function getCachedAccessToken(): string | null {
  return cachedGoogleAccessToken;
}

export async function logoutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) console.warn('Supabase sign out note:', error);
  currentUser = null;
  cachedGoogleAccessToken = null;
  try {
    ['user_profile_name', 'user_profile_email', 'user_profile_photo', 'auth_token', 'google_id_token', 'gsi_oauth_token', 'local_custom_auth_user'].forEach((key) => localStorage.removeItem(key));
    window.dispatchEvent(new CustomEvent('local_auth_changed', { detail: null }));
  } catch {}
}
