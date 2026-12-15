import { createClient } from '@supabase/supabase-js';

// Supabase client expects the project root URL. If an environment variable was
// accidentally saved with the REST API suffix, remove it before createClient()
// so Auth requests go to /auth/v1 rather than /rest/v1/auth/v1.
// Always pass the Supabase project root URL to createClient.
// Remove an accidental REST API suffix so Auth endpoints resolve correctly.
const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/rest\/v1$/i, '');
const supabaseAnonKey = String(
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the MI Assistant deployment environment.'
  );
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'missing-publishable-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
    global: {
      headers: {
        'X-Client-Info': 'mi-assistant',
      },
    },
  }
);

export function getSupabaseUserDisplayName(user: {
  email?: string;
  user_metadata?: Record<string, unknown>;
} | null | undefined): string {
  if (!user) return '';
  const metadata = user.user_metadata || {};
  return String(
    metadata.full_name ||
    metadata.name ||
    metadata.display_name ||
    user.email?.split('@')[0] ||
    'MI Assistant User'
  );
}
