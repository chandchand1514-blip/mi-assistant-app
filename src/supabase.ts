export {
  auth,
  onAuthStateChanged,
  signInWithGoogleCredential,
  loginWithGoogle,
  loginWithGoogleRedirect,
  GOOGLE_ACCOUNT_CHOOSER_URL,
  getGoogleAuthUrl,
  signInWithGoogleTokenFromUrl,
  handleRedirectResult,
  signUpWithEmail,
  loginWithEmail,
  logoutUser,
  sendPasswordReset,
  resetPasswordWithNewPassword,
  retrieveOrGenerateUserPassword,
  checkIfEmailRegistered,
  updateUserProfileNameAndPhoto,
  getCachedAccessToken,
} from './lib/supabase-auth-compat';

export { db, doc, collection, query, where, onSnapshot, setDoc, getDoc, deleteDoc } from './lib/supabase-db-compat';
export type { AppUser } from './lib/supabase-auth-compat';

import { setDoc as supabaseSetDoc } from './lib/supabase-db-compat';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: { userId?: string | null; email?: string | null };
}

export function sanitizeForFirestore<T>(data: T): T {
  if (data === undefined) return null as any;
  if (data === null || typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.filter((item) => item !== undefined).map(sanitizeForFirestore) as any;
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(data as Record<string, any>)) {
    if (value !== undefined) result[key] = sanitizeForFirestore(value);
  }
  return result as T;
}

export let isFirestoreQuotaExceeded = false;

export async function safeSetDoc(ref: any, data: any, options?: any) {
  try {
    await supabaseSetDoc(ref, sanitizeForFirestore(data), options);
    isFirestoreQuotaExceeded = false;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ref?.table ? ref.table + '/' + (ref.id || '') : null);
    throw error;
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const message = error instanceof Error ? error.message : String(error);
  console.warn('Supabase database notice:', JSON.stringify({ error: message, operationType, path }));
}
