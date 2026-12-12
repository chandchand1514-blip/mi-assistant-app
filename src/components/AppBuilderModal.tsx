import React, { useEffect, useRef, useState } from 'react';
import { Loader2, X, Smartphone } from 'lucide-react';
import { supabase } from '../supabase';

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
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const sendSessionToBuilder = (accessToken: string) => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'MI_ASSISTANT_SESSION', accessToken },
      window.location.origin
    );
  };

  useEffect(() => {
    let cancelled = false;
    if (!isOpen) {
      setFrameSrc('');
      setError('');
      return;
    }

    // Keep the embedded Builder in sync whenever Supabase refreshes or changes
    // the signed-in session. The URL fragment is only the initial hand-off.
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) sendSessionToBuilder(session.access_token);
    });

    const prepare = async () => {
      try {
        // getSession() returns the current session and refreshes an expired
        // access token before it is handed to the embedded Builder.
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        const session = data.session;
        if (!session?.access_token || !session.user?.id) {
          setError('My App Builder kholne ke liye pehle MI Assistant mein Google sign in karein.');
          return;
        }
        if (!cancelled) {
          setFrameSrc('/builder/index.html#mi_token=' + encodeURIComponent(session.access_token));
          setError('');
        }
      } catch {
        if (!cancelled) setError('Supabase login session verify nahi ho saka. Dobara sign in karein.');
      }
    };
    void prepare();

    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
    };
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
          ref={iframeRef}
          title="My App Builder"
          src={frameSrc}
          onLoad={async () => {
            try {
              const { data, error: sessionError } = await supabase.auth.getSession();
              if (!sessionError && data.session?.access_token) {
                sendSessionToBuilder(data.session.access_token);
              }
            } catch {
              // The initial URL-fragment token remains available as a fallback.
            }
          }}
          className="min-h-0 w-full flex-1 border-0 bg-[#070b12]"
          allow="clipboard-read; clipboard-write"
          referrerPolicy="same-origin"
        />
      )}
    </div>
  );
};
