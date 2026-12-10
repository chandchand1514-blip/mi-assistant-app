import React, { useEffect, useState } from 'react';
import { Loader2, X, Smartphone } from 'lucide-react';
import { auth } from '../supabase';

interface AppBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'builder' | 'my-apps' | 'bin' | 'integrations';
  userEmail?: string;
  isStandalone?: boolean;
}

/**
 * The original My App Builder UI is hosted as a same-origin page inside MI Assistant.
 * The Supabase access token is passed in the URL fragment (never sent to the server),
 * then consumed by the embedded Builder page into sessionStorage for authenticated API calls.
 */
export const AppBuilderModal: React.FC<AppBuilderModalProps> = ({ isOpen, onClose }) => {
  const [frameSrc, setFrameSrc] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!isOpen) {
      setFrameSrc('');
      setError('');
      return;
    }
    const prepare = async () => {
      try {
        const user = auth?.currentUser;
        if (!user) {
          setError('My App Builder kholne ke liye pehle MI Assistant mein Google sign in karein.');
          return;
        }
        const token = await user.getIdToken();
        if (!cancelled) {
          setFrameSrc('/builder/index.html#mi_token=' + encodeURIComponent(token));
          setError('');
        }
      } catch {
        if (!cancelled) setError('Google session verify nahi ho saka. Dobara sign in karein.');
      }
    };
    prepare();
    return () => { cancelled = true; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100000] flex flex-col bg-[#070b12]">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-[#0b1220] px-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Smartphone size={17} className="text-emerald-400" />
          <span>My App Builder</span>
        </div>
        <button onClick={onClose} aria-label="Close My App Builder" className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white">
          <X size={19} />
        </button>
      </div>
      {error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-slate-200">
          <p className="text-sm">{error}</p>
          <button onClick={onClose} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">Close</button>
        </div>
      ) : !frameSrc ? (
        <div className="flex flex-1 items-center justify-center gap-3 text-sm text-slate-300">
          <Loader2 size={18} className="animate-spin" /> My App Builder load ho raha hai…
        </div>
      ) : (
        <iframe
          title="My App Builder"
          src={frameSrc}
          className="min-h-0 w-full flex-1 border-0 bg-[#070b12]"
          allow="clipboard-read; clipboard-write"
          referrerPolicy="same-origin"
        />
      )}
    </div>
  );
};
