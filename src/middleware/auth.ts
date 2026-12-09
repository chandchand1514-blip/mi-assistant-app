import type { Request, Response, NextFunction } from 'express';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  email_verified: boolean;
  name: string;
  photoURL?: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

/**
 * Verify Supabase access tokens with Supabase Auth.
 * This intentionally has no Firebase fallback: Supabase is the sole identity provider.
 */
export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) return res.status(401).json({ error: 'Unauthorized: Missing token' });

  const supabaseUrl = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(new RegExp('/+;
  const supabaseKey = String(
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  );

  if (!supabaseUrl || !supabaseKey) {
    console.error('Supabase auth is not configured on the server.');
    return res.status(503).json({ error: 'Authentication service is not configured' });
  }

  try {
    const response = await fetch(supabaseUrl + '/auth/v1/user', {
      method: 'GET',
      headers: {
        apikey: supabaseKey,
        Authorization: 'Bearer ' + token,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
    }

    const supabaseUser: any = await response.json();
    const email = String(supabaseUser?.email || '').trim().toLowerCase();
    const verified = Boolean(supabaseUser?.email_confirmed_at || supabaseUser?.confirmed_at);

    if (!supabaseUser?.id || !email || !verified) {
      return res.status(401).json({ error: 'Unauthorized: Verified account required' });
    }

    req.user = {
      uid: String(supabaseUser.id),
      email,
      email_verified: true,
      name: String(
        supabaseUser.user_metadata?.full_name ||
        supabaseUser.user_metadata?.name ||
        supabaseUser.user_metadata?.display_name ||
        email.split('@')[0]
      ),
      photoURL: String(supabaseUser.user_metadata?.avatar_url || supabaseUser.user_metadata?.picture || ''),
    };
    return next();
  } catch (error) {
    console.error('Supabase access-token verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};
), '');
  const supabaseKey = String(
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  );

  if (!supabaseUrl || !supabaseKey) {
    console.error('Supabase auth is not configured on the server.');
    return res.status(503).json({ error: 'Authentication service is not configured' });
  }

  try {
    const response = await fetch(supabaseUrl + '/auth/v1/user', {
      method: 'GET',
      headers: {
        apikey: supabaseKey,
        Authorization: 'Bearer ' + token,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
    }

    const supabaseUser: any = await response.json();
    const email = String(supabaseUser?.email || '').trim().toLowerCase();
    const verified = Boolean(supabaseUser?.email_confirmed_at || supabaseUser?.confirmed_at);

    if (!supabaseUser?.id || !email || !verified) {
      return res.status(401).json({ error: 'Unauthorized: Verified account required' });
    }

    req.user = {
      uid: String(supabaseUser.id),
      email,
      email_verified: true,
      name: String(
        supabaseUser.user_metadata?.full_name ||
        supabaseUser.user_metadata?.name ||
        supabaseUser.user_metadata?.display_name ||
        email.split('@')[0]
      ),
      photoURL: String(supabaseUser.user_metadata?.avatar_url || supabaseUser.user_metadata?.picture || ''),
    };
    return next();
  } catch (error) {
    console.error('Supabase access-token verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};
