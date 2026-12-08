import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { DecodedIdToken } from 'firebase-admin/auth';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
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
    // Existing Firebase sessions continue to work.
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    return next();
  } catch (firebaseError) {
    // The embedded Builder can also receive a Supabase access token.
    // Validate it remotely with Supabase Auth; never trust locally decoded JWT claims.
    try {
      const supabaseUrl = String(process.env.VITE_SUPABASE_URL || '').replace(/\\/+$/, '');
      const supabaseKey = String(process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '');
      if (!supabaseUrl || !supabaseKey) throw new Error('Supabase auth validation is not configured');

      const response = await fetch(supabaseUrl + '/auth/v1/user', {
        method: 'GET',
        headers: {
          apikey: supabaseKey,
          Authorization: 'Bearer ' + token,
          Accept: 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error('Supabase rejected the access token');

      const supabaseUser: any = await response.json();
      const email = String(supabaseUser?.email || '').trim().toLowerCase();
      const verified = Boolean(supabaseUser?.email_confirmed_at || supabaseUser?.confirmed_at);
      if (!supabaseUser?.id || !email || !verified) {
        return res.status(401).json({ error: 'Unauthorized: Verified Google account required' });
      }

      req.user = {
        uid: String(supabaseUser.id),
        email,
        email_verified: true,
        name: String(supabaseUser.user_metadata?.full_name || supabaseUser.user_metadata?.name || email.split('@')[0])
      } as unknown as DecodedIdToken;
      return next();
    } catch (supabaseError) {
      console.error('Error verifying MI Assistant access token:', supabaseError);
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }
  }
};
