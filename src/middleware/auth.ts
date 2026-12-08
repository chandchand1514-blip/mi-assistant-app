import { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';

export interface AuthUser {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}
export interface AuthRequest extends Request {
  user?: AuthUser;
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const supabaseAuth = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing access token' });
  }
  if (!supabaseAuth) {
    return res.status(503).json({ error: 'Supabase server authentication is not configured' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const { data, error } = await supabaseAuth.auth.getUser(token);
    if (error || !data.user) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired access token' });
    }
    const metadata = data.user.user_metadata || {};
    req.user = {
      uid: data.user.id,
      email: data.user.email,
      name: metadata.full_name || metadata.name || data.user.email?.split('@')[0],
      picture: metadata.avatar_url || metadata.picture,
    };
    return next();
  } catch (error) {
    console.error('Supabase access-token verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid access token' });
  }
};
