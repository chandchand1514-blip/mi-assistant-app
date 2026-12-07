import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, RefreshCw, Send, X, ExternalLink, CheckCircle2, ShieldAlert, Users, PlusCircle } from 'lucide-react';
import { getCachedAccessToken, loginWithGoogle, auth } from '../firebase';

interface Space {
  name: string;
  displayName?: string;
  type?: string;
  spaceType?: string;
}

interface ChatMessage {
  name: string;
  text?: string;
  sender?: {
    displayName?: string;
  };
  createTime?: string;
}

interface GoogleChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMessageToSend?: string;
}

export const GoogleChatModal: React.FC<GoogleChatModalProps> = ({
  isOpen,
  onClose,
  initialMessageToSend = '',
}) => {
  const [token, setToken] = useState<string | null>(getCachedAccessToken());
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [selectedSpace, setSelectedSpace] = useState<Space | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessageText, setNewMessageText] = useState(initialMessageToSend);
  const [loadingSpaces, setLoadingSpaces] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Confirmation dialog state for sending messages (mandatory per Workspace skill)
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);

  useEffect(() => {
    if (initialMessageToSend) {
      setNewMessageText(initialMessageToSend);
    }
  }, [initialMessageToSend]);

  useEffect(() => {
    if (isOpen) {
      const currentToken = getCachedAccessToken();
      setToken(currentToken);
      if (currentToken) {
        fetchSpaces(currentToken);
      }
    }
  }, [isOpen]);

  const handleSignIn = async () => {
    try {
      setErrorMsg(null);
      const res = await loginWithGoogle();
      if (res.accessToken) {
        setToken(res.accessToken);
        fetchSpaces(res.accessToken);
      } else {
        setErrorMsg("Connected, but no Google OAuth token was returned. Please try signing in again.");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Sign in failed");
    }
  };

  const fetchSpaces = async (authToken: string) => {
    setLoadingSpaces(true);
    setErrorMsg(null);
    try {
      const res = await fetch('https://chat.googleapis.com/v1/spaces', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setErrorMsg("Permission issue or token expired. Please re-authenticate with Google Chat permissions.");
        } else {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error?.message || `HTTP ${res.status}`);
        }
        return;
      }
      const data = await res.json();
      const fetchedSpaces: Space[] = data.spaces || [];
      setSpaces(fetchedSpaces);
      if (fetchedSpaces.length > 0 && !selectedSpace) {
        setSelectedSpace(fetchedSpaces[0]);
        fetchMessages(fetchedSpaces[0].name, authToken);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Failed to load Google Chat spaces.");
    } finally {
      setLoadingSpaces(false);
    }
  };

  const fetchMessages = async (spaceName: string, authToken: string) => {
    setLoadingMessages(true);
    try {
      const res = await fetch(`https://chat.googleapis.com/v1/${spaceName}/messages?pageSize=25`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleSelectSpace = (sp: Space) => {
    setSelectedSpace(sp);
    if (token) {
      fetchMessages(sp.name, token);
    }
  };

  const triggerSendMessage = () => {
    if (!newMessageText.trim() || !selectedSpace) return;
    // Mandatory user confirmation step before mutating data via Workspace API
    setConfirmSendOpen(true);
  };

  const executeSendMessage = async () => {
    if (!selectedSpace || !token || !newMessageText.trim()) return;
    setSendingMessage(true);
    setConfirmSendOpen(false);
    try {
      const res = await fetch(`https://chat.googleapis.com/v1/${selectedSpace.name}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: newMessageText,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `Failed to send (HTTP ${res.status})`);
      }

      setNewMessageText('');
      fetchMessages(selectedSpace.name, token);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Error sending message to Google Chat");
    } finally {
      setSendingMessage(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 10 }}
          className="bg-slate-900 border border-indigo-500/30 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/60">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  Google Chat Integration
                  <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase">
                    Workspace Connected
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Read and send messages directly to your Google Chat Spaces
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Main Body */}
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-[350px]">
            {!token ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-900/50">
                <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4">
                  <Users className="w-8 h-8" />
                </div>
                <h4 className="text-lg font-medium text-white mb-2">Connect Google Chat</h4>
                <p className="text-sm text-slate-400 max-w-md mb-6">
                  Sign in with your Google account to grant permission for M.i Assistant to access your Google Chat spaces and post answers or messages.
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition-all cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 48 48">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  Sign in with Google
                </button>
              </div>
            ) : (
              <>
                {/* Spaces List Sidebar */}
                <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-800 bg-slate-950/40 p-3 flex flex-col">
                  <div className="flex items-center justify-between mb-3 px-2">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Chat Spaces ({spaces.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => token && fetchSpaces(token)}
                      className="p-1 text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
                      title="Refresh Spaces"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingSpaces ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-1 pr-1">
                    {loadingSpaces ? (
                      <div className="p-4 text-center text-xs text-slate-500">Loading spaces...</div>
                    ) : spaces.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        No Google Chat spaces found. Create or join a space in Google Chat to start!
                      </div>
                    ) : (
                      spaces.map((sp, spIdx) => (
                        <button
                          key={`gchat-space-${sp.name || spIdx}-${spIdx}`}
                          type="button"
                          onClick={() => handleSelectSpace(sp)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-medium transition-all flex items-center justify-between cursor-pointer ${
                            selectedSpace?.name === sp.name
                              ? 'bg-indigo-600/30 border border-indigo-500/40 text-indigo-100 shadow-sm'
                              : 'hover:bg-slate-800/60 text-slate-300'
                          }`}
                        >
                          <span className="truncate">{sp.displayName || sp.name.replace('spaces/', 'Space ')}</span>
                          {selectedSpace?.name === sp.name && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Selected Space Messages & Composer */}
                <div className="flex-1 flex flex-col bg-slate-900">
                  {selectedSpace ? (
                    <>
                      <div className="px-4 py-2.5 bg-slate-950/30 border-b border-slate-800 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200">
                          {selectedSpace.displayName || selectedSpace.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => token && fetchMessages(selectedSpace.name, token)}
                          className="text-[11px] text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${loadingMessages ? 'animate-spin' : ''}`} />
                          Reload Messages
                        </button>
                      </div>

                      {/* Messages Stream */}
                      <div className="flex-1 p-4 overflow-y-auto space-y-3 min-h-[200px]">
                        {loadingMessages ? (
                          <div className="text-center py-8 text-xs text-slate-500">Fetching space messages...</div>
                        ) : messages.length === 0 ? (
                          <div className="text-center py-8 text-xs text-slate-500">
                            No recent messages in this space. Send one below!
                          </div>
                        ) : (
                          messages.map((m, idx) => (
                            <div key={`gchat-msg-${m.name || idx}-${idx}`} className="bg-slate-800/50 border border-slate-700/40 rounded-xl p-3 text-xs">
                              <div className="flex items-center justify-between text-slate-400 mb-1">
                                <span className="font-semibold text-indigo-300">
                                  {m.sender?.displayName || 'User'}
                                </span>
                                {m.createTime && (
                                  <span className="text-[10px]">{new Date(m.createTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                )}
                              </div>
                              <p className="text-slate-200 whitespace-pre-wrap">{m.text}</p>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Composer */}
                      <div className="p-3 border-t border-slate-800 bg-slate-950/50">
                        {errorMsg && (
                          <div className="mb-2 p-2 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-300 text-xs flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                            <span>{errorMsg}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={newMessageText}
                            onChange={(e) => setNewMessageText(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && triggerSendMessage()}
                            placeholder="Type a message or share AI answer to Google Chat..."
                            className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                          />
                          <button
                            type="button"
                            onClick={triggerSendMessage}
                            disabled={sendingMessage || !newMessageText.trim()}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md cursor-pointer shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Post
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
                      Select a Google Chat space on the left to view and post messages.
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </motion.div>

        {/* User Confirmation Modal for Mutating Action (Posting Message) */}
        <AnimatePresence>
          {confirmSendOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-slate-900 border border-indigo-500/40 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-center gap-3 text-indigo-400">
                  <div className="p-2 bg-indigo-500/20 rounded-xl">
                    <Send className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-white">Confirm Google Chat Message</h4>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  Are you sure you want to send this message to the Google Chat space <strong className="text-white">"{selectedSpace?.displayName || selectedSpace?.name}"</strong> on behalf of your Google account?
                </p>

                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs text-slate-300 font-mono max-h-32 overflow-y-auto whitespace-pre-wrap">
                  {newMessageText}
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmSendOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={executeSendMessage}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shadow-lg shadow-emerald-600/30 transition-all"
                  >
                    Confirm & Send
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
};
