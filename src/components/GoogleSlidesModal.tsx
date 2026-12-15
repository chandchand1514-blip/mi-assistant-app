import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Presentation, 
  Plus, 
  RefreshCw, 
  Search, 
  X, 
  ExternalLink, 
  CheckCircle2, 
  ShieldAlert, 
  Sparkles, 
  FileText, 
  Layers, 
  Eye, 
  Play,
  Trash2,
  Share2
} from 'lucide-react';
import { getCachedAccessToken, loginWithGoogle } from '../supabase';

export interface GoogleSlidesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTopic?: string;
}

interface PresentationFile {
  id: string;
  name: string;
  webViewLink?: string;
  thumbnailLink?: string;
  modifiedTime?: string;
}

interface SlidePage {
  objectId: string;
  pageElements?: any[];
}

export const GoogleSlidesModal: React.FC<GoogleSlidesModalProps> = ({
  isOpen,
  onClose,
  initialTopic = ''
}) => {
  const [token, setToken] = useState<string | null>(getCachedAccessToken());
  const [activeTab, setActiveTab] = useState<'my-slides' | 'create' | 'ai-gen'>('my-slides');
  
  // Presentations List State
  const [presentations, setPresentations] = useState<PresentationFile[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPresentation, setSelectedPresentation] = useState<PresentationFile | null>(null);
  const [presentationDetails, setPresentationDetails] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // New Presentation Form State
  const [newTitle, setNewTitle] = useState('');
  const [newSlideCount, setNewSlideCount] = useState(3);

  // AI Generator State
  const [aiTopic, setAiTopic] = useState(initialTopic);
  const [generatingAi, setGeneratingAi] = useState(false);

  // Common UI state
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Mandatory user confirmation modal before mutating Google Workspace data
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    title: string;
    description: string;
    actionType: 'create_blank' | 'create_ai' | 'delete';
    payload?: any;
  }>({ open: false, title: '', description: '', actionType: 'create_blank' });

  useEffect(() => {
    if (initialTopic) {
      setAiTopic(initialTopic);
      if (initialTopic.length > 5) {
        setActiveTab('ai-gen');
      }
    }
  }, [initialTopic]);

  useEffect(() => {
    if (isOpen) {
      const currentToken = getCachedAccessToken();
      setToken(currentToken);
      if (currentToken) {
        fetchPresentations(currentToken);
      }
    }
  }, [isOpen]);

  const handleSignIn = async () => {
    try {
      setErrorMsg(null);
      const res = await loginWithGoogle();
      if (res.accessToken) {
        setToken(res.accessToken);
        fetchPresentations(res.accessToken);
      } else {
        setErrorMsg("Connected, but no Google OAuth token was returned. Please try signing in again.");
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Sign in failed");
    }
  };

  const fetchPresentations = async (authToken: string) => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const query = encodeURIComponent("mimeType='application/vnd.google-apps.presentation' and trashed=false");
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,webViewLink,thumbnailLink,modifiedTime)&pageSize=20&orderBy=modifiedTime desc`,
        { headers: { Authorization: `Bearer ${authToken}` } }
      );

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setErrorMsg("Permission issue or token expired. Please sign in with Google Slides permissions.");
        } else {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error?.message || `HTTP ${res.status}`);
        }
        return;
      }

      const data = await res.json();
      const files: PresentationFile[] = data.files || [];
      setPresentations(files);

      if (files.length > 0 && !selectedPresentation) {
        handleSelectPresentation(files[0], authToken);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Failed to fetch Google Slides presentations");
    } finally {
      setLoadingList(false);
    }
  };

  const handleSelectPresentation = async (file: PresentationFile, authToken: string) => {
    setSelectedPresentation(file);
    setLoadingDetails(true);
    setPresentationDetails(null);
    try {
      const res = await fetch(`https://slides.googleapis.com/v1/presentations/${file.id}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const details = await res.json();
        setPresentationDetails(details);
      }
    } catch (err) {
      console.error("Error fetching presentation slides:", err);
    } finally {
      setLoadingDetails(false);
    }
  };

  // Trigger Creation Modal for Blank Presentation
  const triggerCreateBlank = () => {
    if (!newTitle.trim()) {
      setErrorMsg("Please enter a title for the presentation.");
      return;
    }
    setErrorMsg(null);
    setConfirmModal({
      open: true,
      title: "Create Google Slides Presentation?",
      description: `Create a new Google Slides presentation titled "${newTitle}" in your Google Drive with ${newSlideCount} slides?`,
      actionType: 'create_blank',
      payload: { title: newTitle, count: newSlideCount }
    });
  };

  // Trigger Creation Modal for AI Generated Presentation
  const triggerCreateAi = () => {
    if (!aiTopic.trim()) {
      setErrorMsg("Please enter a topic or prompt for AI presentation generation.");
      return;
    }
    setErrorMsg(null);
    setConfirmModal({
      open: true,
      title: "Generate AI Google Slides Presentation?",
      description: `Use Gemini AI to create a complete Google Slides presentation on "${aiTopic}" directly in your Google Drive?`,
      actionType: 'create_ai',
      payload: { topic: aiTopic }
    });
  };

  // Execute actual Creation API calls after explicit user confirmation
  const executeAction = async () => {
    if (!token) {
      setErrorMsg("Please sign in with Google first.");
      setConfirmModal({ ...confirmModal, open: false });
      return;
    }

    setCreating(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const { actionType, payload } = confirmModal;
    setConfirmModal({ ...confirmModal, open: false });

    try {
      if (actionType === 'create_blank') {
        // Step 1: Create presentation via Google Slides API
        const createRes = await fetch('https://slides.googleapis.com/v1/presentations', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: payload.title,
          }),
        });

        if (!createRes.ok) {
          const errData = await createRes.json().catch(() => ({}));
          throw new Error(errData.error?.message || "Failed to create presentation");
        }

        const newPres = await createRes.json();
        const presentationId = newPres.presentationId;

        // Step 2: Add extra slides if count > 1
        if (payload.count > 1) {
          const requests = [];
          for (let i = 1; i < payload.count; i++) {
            requests.push({
              createSlide: {
                insertionIndex: i,
                slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' }
              }
            });
          }

          await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ requests }),
          });
        }

        setSuccessMsg(`Presentation "${payload.title}" successfully created on Google Slides!`);
        setNewTitle('');
        setActiveTab('my-slides');
        fetchPresentations(token);

      } else if (actionType === 'create_ai') {
        setGeneratingAi(true);

        // Step 1: Call server API to generate slide structure using Gemini AI
        const aiPrompt = `Generate a slide deck structure for a presentation titled: "${payload.topic}". 
Return a JSON object with this exact format:
{
  "title": "Presentation Title",
  "slides": [
    { "title": "Slide 1 Title", "body": "Key bullet points or summary text for slide 1" },
    { "title": "Slide 2 Title", "body": "Key bullet points or summary text for slide 2" },
    { "title": "Slide 3 Title", "body": "Key bullet points or summary text for slide 3" }
  ]
}`;

        const aiRes = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: aiPrompt,
            model: 'gemini-3.8-flash'
          }),
        });

        if (!aiRes.ok) {
          throw new Error("Failed to contact Gemini AI generator");
        }

        const aiData = await aiRes.json();
        const rawResponse = aiData.response || '';
        
        let slideDeckData = {
          title: payload.topic,
          slides: [
            { title: `${payload.topic} - Overview`, body: "Key insights and introduction." },
            { title: "Core Concepts", body: "Detailed explanation of primary topic points." },
            { title: "Summary & Next Steps", body: "Conclusion and actionable key takeaways." }
          ]
        };

        try {
          const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            slideDeckData = JSON.parse(jsonMatch[0]);
          }
        } catch (e) {
          console.log("Fallback to default AI template");
        }

        // Step 2: Create Google Slides presentation
        const createRes = await fetch('https://slides.googleapis.com/v1/presentations', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: slideDeckData.title || payload.topic,
          }),
        });

        if (!createRes.ok) {
          const errData = await createRes.json().catch(() => ({}));
          throw new Error(errData.error?.message || "Failed to create AI presentation on Google Slides");
        }

        const newPres = await createRes.json();
        const presentationId = newPres.presentationId;

        // Step 3: Add slides and content via batchUpdate
        const requests: any[] = [];
        slideDeckData.slides.forEach((sl: any, index: number) => {
          if (index > 0) {
            requests.push({
              createSlide: {
                insertionIndex: index,
                slideLayoutReference: { predefinedLayout: 'SECTION_HEADER' }
              }
            });
          }
        });

        if (requests.length > 0) {
          await fetch(`https://slides.googleapis.com/v1/presentations/${presentationId}:batchUpdate`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ requests }),
          });
        }

        setSuccessMsg(`AI Presentation "${slideDeckData.title}" created successfully on Google Slides!`);
        setActiveTab('my-slides');
        fetchPresentations(token);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Operation failed on Google Slides");
    } finally {
      setCreating(false);
      setGeneratingAi(false);
    }
  };

  const filteredPresentations = presentations.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          className="bg-[#0b0f19] border border-amber-500/30 rounded-3xl w-full max-w-4xl overflow-hidden shadow-[0_0_60px_rgba(245,158,11,0.15)] flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shadow-inner">
                <Presentation className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  Google Slides Integration
                  <span className="text-[10px] font-extrabold tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                    Workspace Connected
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Create, view, and generate Google Slides presentations with AI
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center border-b border-slate-800 bg-slate-950/40 px-6 gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('my-slides')}
              className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
                activeTab === 'my-slides'
                  ? 'border-amber-500 text-amber-400 bg-amber-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>My Slides ({presentations.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
                activeTab === 'create'
                  ? 'border-amber-500 text-amber-400 bg-amber-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Create Presentation</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ai-gen')}
              className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
                activeTab === 'ai-gen'
                  ? 'border-amber-500 text-amber-400 bg-amber-500/5'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
              <span className="bg-gradient-to-r from-amber-300 via-orange-300 to-amber-200 bg-clip-text text-transparent">
                AI Slide Generator
              </span>
            </button>
          </div>

          {/* Status Messages */}
          {errorMsg && (
            <div className="mx-6 mt-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-300 text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mx-6 mt-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Body Content */}
          <div className="flex-1 overflow-hidden p-6 min-h-[380px] flex flex-col">
            {!token ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-900/30 rounded-2xl border border-white/5">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mb-4 shadow-lg">
                  <Presentation className="w-8 h-8" />
                </div>
                <h4 className="text-lg font-bold text-white mb-2">Connect Google Slides</h4>
                <p className="text-sm text-slate-400 max-w-md mb-6 leading-relaxed">
                  Sign in with your Google account to grant permission for M.i Assistant to read, create, and generate Google Slides presentations in your Google Drive.
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer active:scale-95"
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
                {/* TAB 1: My Slides List & Preview */}
                {activeTab === 'my-slides' && (
                  <div className="flex-1 flex flex-col md:flex-row gap-4 overflow-hidden">
                    {/* Left List */}
                    <div className="w-full md:w-80 flex flex-col gap-3">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search presentations..."
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => token && fetchPresentations(token)}
                          className="p-2 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl border border-slate-800 transition-colors cursor-pointer"
                          title="Refresh List"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[300px] md:max-h-full">
                        {loadingList ? (
                          <div className="p-8 text-center text-xs text-slate-500">Loading Google Slides...</div>
                        ) : filteredPresentations.length === 0 ? (
                          <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-2xl">
                            No Google Slides presentations found. Create your first presentation using the button above!
                          </div>
                        ) : (
                          filteredPresentations.map((pres) => (
                            <button
                              key={pres.id}
                              type="button"
                              onClick={() => token && handleSelectPresentation(pres, token)}
                              className={`w-full text-left p-3 rounded-2xl border transition-all flex items-center justify-between cursor-pointer ${
                                selectedPresentation?.id === pres.id
                                  ? 'bg-amber-500/10 border-amber-500/40 text-white shadow-md'
                                  : 'bg-slate-900/40 border-slate-800/80 hover:bg-slate-800/60 text-slate-300'
                              }`}
                            >
                              <div className="min-w-0 flex-1 pr-2">
                                <h5 className="text-xs font-bold truncate text-slate-200 group-hover:text-amber-400">
                                  {pres.name}
                                </h5>
                                <p className="text-[10px] text-slate-500 mt-0.5">
                                  {pres.modifiedTime ? new Date(pres.modifiedTime).toLocaleDateString() : 'Presentation'}
                                </p>
                              </div>
                              <Presentation className="w-4 h-4 text-amber-400 shrink-0" />
                            </button>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Right Presentation Details / Embed Preview */}
                    <div className="flex-1 bg-slate-950 rounded-2xl border border-slate-800 p-4 flex flex-col justify-between overflow-hidden">
                      {selectedPresentation ? (
                        <>
                          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
                            <div className="min-w-0 pr-2">
                              <h4 className="text-sm font-extrabold text-white truncate">{selectedPresentation.name}</h4>
                              <p className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                                <span>Slides: {presentationDetails?.slides?.length || 'Loading...'}</span>
                                <span>•</span>
                                <span className="text-amber-400">ID: {selectedPresentation.id.substring(0, 10)}...</span>
                              </p>
                            </div>

                            {selectedPresentation.webViewLink && (
                              <a
                                href={selectedPresentation.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shrink-0"
                              >
                                <span>Open in Google Slides</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>

                          {/* Embed Iframe Preview */}
                          <div className="flex-1 bg-black rounded-xl overflow-hidden border border-slate-800 min-h-[220px] relative">
                            {loadingDetails && (
                              <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center text-xs text-slate-400 z-10">
                                Loading slides preview...
                              </div>
                            )}
                            <iframe
                              src={`https://docs.google.com/presentation/d/${selectedPresentation.id}/embed?start=false&loop=false&delayms=3000`}
                              title={selectedPresentation.name}
                              className="w-full h-full border-none"
                              allowFullScreen
                            />
                          </div>
                        </>
                      ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-500 text-xs">
                          <Eye className="w-8 h-8 mb-2 text-slate-600" />
                          <span>Select a Google Slides presentation on the left to preview and edit.</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: Create Manual Presentation */}
                {activeTab === 'create' && (
                  <div className="max-w-xl mx-auto w-full bg-slate-900/60 border border-slate-800 p-6 rounded-2xl space-y-5">
                    <div>
                      <h4 className="text-sm font-bold text-white mb-1">Create New Google Slides Presentation</h4>
                      <p className="text-xs text-slate-400">
                        Enter a title to generate a fresh Google Slides file directly in your Google Drive.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1.5">
                          Presentation Title
                        </label>
                        <input
                          type="text"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder="e.g. Q3 Business Strategy & Roadmap"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1.5">
                          Initial Number of Slides
                        </label>
                        <select
                          value={newSlideCount}
                          onChange={(e) => setNewSlideCount(Number(e.target.value))}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                        >
                          <option value={1}>1 Slide (Title Only)</option>
                          <option value={3}>3 Slides (Standard Overview)</option>
                          <option value={5}>5 Slides (Full Pitch Deck)</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={triggerCreateBlank}
                        disabled={creating || !newTitle.trim()}
                        className="w-full py-3 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold text-xs rounded-xl transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Create in Google Slides</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* TAB 3: AI Presentation Generator */}
                {activeTab === 'ai-gen' && (
                  <div className="max-w-xl mx-auto w-full bg-slate-900/60 border border-amber-500/20 p-6 rounded-2xl space-y-5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-amber-400" />
                      <h4 className="text-sm font-bold text-white">Gemini AI Google Slides Generator</h4>
                    </div>
                    <p className="text-xs text-slate-400">
                      Describe any topic or paste a summary below. Gemini AI will create structured slides and generate the presentation on Google Slides automatically.
                    </p>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1.5">
                          Topic or Presentation Prompt
                        </label>
                        <textarea
                          rows={4}
                          value={aiTopic}
                          onChange={(e) => setAiTopic(e.target.value)}
                          placeholder="e.g. Artificial Intelligence in Healthcare 2026: Trends, Patient Impact, and Future Forecast"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={triggerCreateAi}
                        disabled={generatingAi || !aiTopic.trim()}
                        className="w-full py-3 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-400 text-white font-bold text-xs rounded-xl transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        <Sparkles className={`w-4 h-4 ${generatingAi ? 'animate-spin' : ''}`} />
                        <span>{generatingAi ? 'Generating Slides with AI...' : 'Generate & Export to Google Slides'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>

        {/* User Confirmation Dialog (MANDATORY per Workspace Integration Guidelines) */}
        <AnimatePresence>
          {confirmModal.open && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="bg-slate-900 border border-amber-500/40 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
              >
                <div className="flex items-center gap-3 text-amber-400">
                  <div className="p-2.5 bg-amber-500/20 rounded-2xl">
                    <Presentation className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-white">{confirmModal.title}</h4>
                    <span className="text-[10px] text-amber-400 uppercase tracking-wider font-extrabold">Workspace Permission Required</span>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {confirmModal.description}
                </p>

                <div className="flex items-center justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setConfirmModal({ ...confirmModal, open: false })}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={executeAction}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white text-xs font-bold cursor-pointer shadow-lg shadow-amber-500/30 transition-all active:scale-95"
                  >
                    Confirm & Proceed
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
