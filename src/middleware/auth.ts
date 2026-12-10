import { Request, Response, NextFunction } from 'express';

export interface AuthRequest extends Request {
  user?: {
    uid: string;
    id?: string;
    email: string;
    email_verified: boolean;
    name?: string;
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.slice(7).trim();
  try {
    const supabaseUrl = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
    const supabaseKey = String(
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      ''
    );
    if (!supabaseUrl || !supabaseKey) {
      console.error('Supabase token verification is not configured on the server.');
      return res.status(503).json({ error: 'Authentication service is not configured' });
    }

    const response = await fetch(supabaseUrl + '/auth/v1/user', {
      method: 'GET',
      headers: {
        apikey: supabaseKey,
        Authorization: 'Bearer ' + token,
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired Supabase session' });
    }

    const supabaseUser: any = await response.json();
    const email = String(supabaseUser?.email || '').trim().toLowerCase();
    const verified = Boolean(
      supabaseUser?.email_confirmed_at ||
      supabaseUser?.confirmed_at ||
      supabaseUser?.app_metadata?.provider === 'google'
    );
    if (!supabaseUser?.id || !email || !verified) {
      return res.status(401).json({ error: 'Unauthorized: Verified account required' });
    }

    const metadata = supabaseUser.user_metadata || {};
    req.user = {
      uid: String(supabaseUser.id),
      id: String(supabaseUser.id),
      email,
      email_verified: true,
      name: String(metadata.full_name || metadata.name || email.split('@')[0])
    };
    return next();
  } catch (error) {
    console.error('Error verifying Supabase access token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};
