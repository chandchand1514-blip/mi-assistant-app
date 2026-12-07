import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Settings,
  Sparkles,
  Volume2,
  Globe,
  Sliders,
  ShieldCheck,
  Cpu,
  X,
  CheckCircle2,
  Play,
  Square,
  Search,
  Image,
  Video,
  FileText,
  ListOrdered,
  ArrowLeft,
  User,
  Key,
  Database,
  Cloud,
  Check,
  ChevronRight,
  RefreshCw,
  Zap,
  Radio,
  SlidersHorizontal,
  Info,
  LogOut,
  Github
} from 'lucide-react';
import { logoutUser } from '../firebase';

export interface FullPageSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: any;
  selectedModel: string;
  setSelectedModel: (m: string) => void;
  availableModels: readonly any[] | any[];
  appLanguage: string;
  setAppLanguage: (lang: string) => void;
  appVoiceStyle: string;
  setAppVoiceStyle: (voice: string) => void;
  geminiStudioVoices: readonly any[] | any[];
  previewVoiceStyle: (v: string) => void;
  speakText: (text: string, voice?: string) => void;
  stopAllSpeech: () => void;
  speakingMessageId: string | null;
  defaultGreeting: string;
  featureVoiceEnabled: boolean;
  setFeatureVoiceEnabled: (v: boolean) => void;
  featureSearchEnabled: boolean;
  setFeatureSearchEnabled: (v: boolean) => void;
  featureImageEnabled: boolean;
  setFeatureImageEnabled: (v: boolean) => void;
  featureVideoEnabled: boolean;
  setFeatureVideoEnabled: (v: boolean) => void;
  featureNotebookEnabled: boolean;
  setFeatureNotebookEnabled: (v: boolean) => void;
  featureStepByStepEnabled: boolean;
  setFeatureStepByStepEnabled: (v: boolean) => void;
  useChromeCustomTabsForAuth: boolean;
  setUseChromeCustomTabsForAuth: (v: boolean) => void;
  voicePitch: number;
  setVoicePitch: (p: number) => void;
  voiceRate: number;
  setVoiceRate: (r: number) => void;
  onOpenProfileModal?: () => void;
  onOpenIntegrationsModal?: () => void;
}

export const FullPageSettingsModal: React.FC<FullPageSettingsModalProps> = ({
  isOpen,
  onClose,
  firebaseUser,
  selectedModel,
  setSelectedModel,
  availableModels,
  appLanguage,
  setAppLanguage,
  appVoiceStyle,
  setAppVoiceStyle,
  geminiStudioVoices,
  previewVoiceStyle,
  speakText,
  stopAllSpeech,
  speakingMessageId,
  defaultGreeting,
  featureVoiceEnabled,
  setFeatureVoiceEnabled,
  featureSearchEnabled,
  setFeatureSearchEnabled,
  featureImageEnabled,
  setFeatureImageEnabled,
  featureVideoEnabled,
  setFeatureVideoEnabled,
  featureNotebookEnabled,
  setFeatureNotebookEnabled,
  featureStepByStepEnabled,
  setFeatureStepByStepEnabled,
  useChromeCustomTabsForAuth,
  setUseChromeCustomTabsForAuth,
  voicePitch,
  setVoicePitch,
  voiceRate,
  setVoiceRate,
  onOpenProfileModal,
  onOpenIntegrationsModal
}) => {
  const [activeTab, setActiveTab] = useState<'models' | 'voice' | 'language' | 'features' | 'account' | 'github' | 'system'>('models');
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceEngineTab, setVoiceEngineTab] = useState<'all' | 'Female' | 'Male'>('all');
  const mainContentRef = useRef<HTMLElement>(null);

  // Auto-scroll to top whenever modal opens or tab switches
  useEffect(() => {
    if (isOpen) {
      mainContentRef.current?.scrollTo({ top: 0, behavior: 'instant' });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const handleApply = () => {
    onClose();
  };

  const navTabs: Array<{
    id: 'models' | 'voice' | 'language' | 'features' | 'account' | 'github' | 'system';
    label: string;
    icon: any;
    badge?: string;
  }> = [
    { id: 'models', label: 'AI Engines & Models', icon: Sparkles, badge: 'Active' },
    { id: 'voice', label: 'M.i Assistant Studio Voices', icon: Volume2, badge: '24kHz' },
    { id: 'language', label: 'Language & Locale', icon: Globe },
    { id: 'features', label: 'Workspace Features', icon: Sliders },
    { id: 'account', label: 'Account & Security', icon: ShieldCheck, badge: firebaseUser ? 'Synced' : 'Guest' },
    { id: 'github', label: 'GitHub Integration', icon: Github, badge: 'Setup' }
  ];

  const languagesList = [
    { code: 'Hindi', label: 'हिंदी (Hindi)', flag: '🇮🇳' },
    { code: 'English', label: 'English (US/UK)', flag: '🌐' },
    { code: 'Hinglish', label: 'Hinglish (Hindi+English)', flag: '🇮🇳' },
    { code: 'Urdu', label: 'اردو (Urdu)', flag: '🇵🇰' },
    { code: 'Kannada', label: 'ಕನ್ನಡ (Kannada)', flag: '🇮🇳' },
    { code: 'Spanish', label: 'Español (Spanish)', flag: '🇪🇸' },
    { code: 'French', label: 'Français (French)', flag: '🇫🇷' },
    { code: 'Arabic', label: 'العربية (Arabic)', flag: '🇸🇦' },
    { code: 'Bengali', label: 'বাংলা (Bengali)', flag: '🇧🇩' },
    { code: 'Tamil', label: 'தமிழ் (Tamil)', flag: '🇮🇳' },
    { code: 'Telugu', label: 'తెలుగు (Telugu)', flag: '🇮🇳' },
    { code: 'German', label: 'Deutsch (German)', flag: '🇩🇪' }
  ];

  return (
    <AnimatePresence>
      <motion.div
        key="fullpage-settings-viewport"
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 top-0 left-0 right-0 bottom-0 w-full max-w-full h-[100dvh] max-h-[100dvh] z-[999999] bg-[#06070a] text-slate-100 flex flex-col overflow-hidden overflow-x-hidden select-none"
      >
        {/* Top Header Bar */}
        <header className="h-14 sm:h-16 px-4 sm:px-6 bg-[#0a0b12]/95 backdrop-blur-xl border-b border-white/10 flex items-center justify-between gap-3 shrink-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 hover:text-white transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer active:scale-95"
              title="Close and Return"
            >
              <ArrowLeft className="w-4 h-4 text-cyan-400" />
              <span className="hidden sm:inline">Back to Chat</span>
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <div className="p-2 bg-gradient-to-tr from-purple-600/20 to-indigo-600/20 text-purple-400 rounded-xl border border-purple-500/30">
                <Settings className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-black text-white tracking-tight truncate">M.i Pro Settings</h1>
                <p className="text-[10px] text-slate-400 hidden sm:block truncate">Comprehensive Workspace & AI Engine Preferences</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleApply}
              className="px-3 py-1.5 bg-transparent hover:bg-white/10 text-white hover:text-cyan-300 font-bold text-xs sm:text-sm rounded-xl active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-cyan-400" />
              <span>Done</span>
            </button>
          </div>
        </header>

        {/* Mobile Horizontal Navigation Tabs */}
        <div className="md:hidden flex items-center gap-1.5 overflow-x-auto px-3 py-2.5 bg-[#090a10] border-b border-white/5 scrollbar-none shrink-0">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const isSelected = activeTab === t.id;
            return (
              <button
                key={`mob-tab-${t.id}`}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white border border-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label.split('&')[0].trim()}</span>
              </button>
            );
          })}
        </div>

        {/* Main Body: Desktop Sidebar + Content Area */}
        <div className="flex-1 flex overflow-hidden">
          {/* Desktop Left Sidebar */}
          <aside className="hidden md:flex w-64 lg:w-72 bg-[#090a12]/70 border-r border-white/10 p-4 flex-col gap-1.5 shrink-0 overflow-y-auto">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1 mb-1">
              Configuration Categories
            </div>
            {navTabs.map((t) => {
              const Icon = t.icon;
              const isSelected = activeTab === t.id;
              return (
                <button
                  key={`desk-tab-${t.id}`}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`w-full px-3.5 py-3 rounded-2xl text-xs font-bold transition-all flex items-center justify-between cursor-pointer group text-left ${
                    isSelected
                      ? 'bg-gradient-to-r from-indigo-600/90 to-purple-600/90 text-white shadow-lg shadow-indigo-600/20 border border-indigo-400/40'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`p-1.5 rounded-xl transition-colors ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-white/5 text-slate-400 group-hover:text-white'
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="truncate">{t.label}</span>
                  </div>
                  {t.badge && (
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-mono font-semibold ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Account Quick Card in Sidebar */}
            <div className="mt-auto pt-4 border-t border-white/10">
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-slate-950 font-black text-xs">
                  {firebaseUser?.displayName?.charAt(0) || firebaseUser?.email?.charAt(0) || 'M'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">
                    {firebaseUser?.displayName || firebaseUser?.email?.split('@')[0] || 'Guest User'}
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium truncate">
                    {firebaseUser?.email || 'M.i Workspace'}
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Main Content Pane */}
          <main ref={mainContentRef} className="flex-1 bg-[#06070a] p-4 sm:p-6 lg:p-8 overflow-y-auto custom-scrollbar">
            <div className="max-w-4xl mx-auto space-y-6">

              {/* TAB 1: AI Engines & Models */}
              {activeTab === 'models' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-white/10">
                    <div>
                      <h2 className="text-lg font-black text-white flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-indigo-400" />
                        <span>Workspace AI Engine Selection</span>
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Choose the primary intelligence model for code generation, live assistant reasoning, and multi-turn chat.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>Continuous Auto-Failover Enabled</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {availableModels.map((m) => {
                      const isSelected = selectedModel === m.id;
                      return (
                        <div
                          key={`settings-model-${m.id}`}
                          onClick={() => {
                            setSelectedModel(m.id);
                            localStorage.setItem('gemini_selected_model', m.id);
                          }}
                          className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between relative group ${
                            isSelected
                              ? 'bg-indigo-950/40 border-indigo-500/80 ring-2 ring-indigo-500/30 shadow-xl shadow-indigo-950/40'
                              : 'bg-[#0b0d16] border-white/10 hover:bg-[#101322] hover:border-white/20'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all ${
                                  isSelected ? 'border-indigo-400 bg-indigo-500' : 'border-slate-600 bg-transparent'
                                }`}>
                                  {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                                </div>
                                <span className="font-bold text-sm text-white">{m.name}</span>
                              </div>
                              <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full ${m.badgeColor}`}>
                                {m.tag}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed pl-6">
                              {m.description}
                            </p>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-500 pl-6">
                            <span>Google DeepMind Architecture</span>
                            {isSelected && <span className="text-indigo-400 font-bold">Selected Engine</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Failover Policy Info Box */}
                  <div className="p-4 rounded-2xl bg-indigo-950/20 border border-indigo-500/30 flex items-start gap-3">
                    <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-slate-300 space-y-1">
                      <div className="font-bold text-indigo-300">Intelligent Cascade Fallback Guarantee</div>
                      <p className="text-slate-400 leading-relaxed text-[11px]">
                        If your chosen engine momentarily hits any RPM or free tier capacity limits, M.i Assistant automatically fails over to the next fastest flash model without losing chat history or interrupting your workflow.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* TAB 2: Studio Voices & Speech */}
              {activeTab === 'voice' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-white/10">
                    <div>
                      <h2 className="text-lg font-black text-white flex items-center gap-2">
                        <Volume2 className="w-5 h-5 text-cyan-400" />
                        <span>M.i Assistant Studio & Neural Voices</span>
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        High-fidelity studio speech powered by both <code className="text-cyan-300 font-mono">Gemini Studio</code> and <code className="text-emerald-300 font-mono">ChatGPT Neural</code> engines.
                      </p>
                    </div>
                  </div>

                  {/* Auto-Voice Output Quick Banner */}
                  <div className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    featureVoiceEnabled
                      ? 'bg-cyan-950/40 border-cyan-500/40'
                      : 'bg-slate-900/60 border-white/10'
                  }`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        featureVoiceEnabled ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800 text-slate-400'
                      }`}>
                        <Volume2 className={`w-5 h-5 ${featureVoiceEnabled ? 'animate-pulse text-cyan-400' : ''}`} />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
                          <span>Auto Voice Output (Type karne par turant bole)</span>
                          <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${
                            featureVoiceEnabled
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-slate-800 text-slate-400 border border-white/10'
                          }`}>
                            {featureVoiceEnabled ? 'ACTIVE' : 'MUTED'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                          Jab bhi aap message type karke bhejenge, M.i Assistant bina kisi rukawat turant selected voice me bolkar jawab dega.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFeatureVoiceEnabled(!featureVoiceEnabled)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                        featureVoiceEnabled
                          ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md shadow-cyan-950/40'
                          : 'bg-white/10 hover:bg-white/20 text-white'
                      }`}
                    >
                      {featureVoiceEnabled ? 'Turn OFF' : 'Turn ON'}
                    </button>
                  </div>

                  {/* Category Filter Pills: All / Female / Male */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setVoiceEngineTab('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        voiceEngineTab === 'all'
                          ? 'bg-white text-slate-950 shadow-md'
                          : 'bg-white/5 hover:bg-white/10 text-slate-300'
                      }`}
                    >
                      All Sarvam Voices ({geminiStudioVoices.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceEngineTab('Female')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        voiceEngineTab === 'Female'
                          ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/30'
                          : 'bg-white/5 hover:bg-white/10 text-pink-300 border border-pink-500/20'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>🌸 Female Voices ({geminiStudioVoices.filter((v: any) => v.gender === 'Female').length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceEngineTab('Male')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        voiceEngineTab === 'Male'
                          ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white shadow-md shadow-cyan-500/30'
                          : 'bg-white/5 hover:bg-white/10 text-cyan-300 border border-cyan-500/20'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>🌟 Male Voices ({geminiStudioVoices.filter((v: any) => v.gender === 'Male').length})</span>
                    </button>
                  </div>

                  {/* Voice Character Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {geminiStudioVoices
                      .filter((v: any) => voiceEngineTab === 'all' || v.gender === voiceEngineTab)
                      .map((v: any) => {
                        const isSelected = appVoiceStyle === v.id;
                        const isSpeakingThis = speakingMessageId === 'preview-voice' && isSelected;
                        return (
                          <div
                            key={`settings-voice-${v.id}`}
                            onClick={() => {
                              setAppVoiceStyle(v.id);
                              localStorage.setItem('app_voice_style', v.id);
                            }}
                            className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between relative group ${
                              isSelected
                                ? 'bg-gradient-to-br from-cyan-950/60 to-indigo-950/60 border-cyan-400 ring-2 ring-cyan-400/30 shadow-xl shadow-cyan-950/40'
                                : 'bg-[#0b0d16] border-white/10 hover:bg-[#101322] hover:border-white/20'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-black text-sm text-white">{v.name}</span>
                                  <span className="text-[8.5px] font-bold px-2 py-0.5 rounded-full border bg-cyan-500/20 text-cyan-300 border-cyan-500/30">
                                    🇮🇳 Sarvam AI Bulbul
                                  </span>
                                  {v.id === 'simran' && (
                                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                      Default
                                    </span>
                                  )}
                                </div>
                                <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded shrink-0 ${
                                  v.gender === 'Female'
                                    ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30'
                                    : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                                }`}>
                                  {v.badge}
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 mt-2 leading-relaxed">{v.desc}</p>
                              {v.rawBase && (
                                <div className="text-[10px] text-slate-500 mt-1 font-mono">
                                  Speaker ID: {v.rawBase}
                                </div>
                              )}
                            </div>

                            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
                              <span className="text-[10px] font-mono text-slate-400">{v.role}</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isSpeakingThis) {
                                    stopAllSpeech();
                                  } else {
                                    setAppVoiceStyle(v.id);
                                    localStorage.setItem('app_voice_style', v.id);
                                    previewVoiceStyle(v.id);
                                  }
                                }}
                                className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                                  isSpeakingThis
                                    ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400 animate-pulse'
                                    : 'bg-white/10 hover:bg-white/20 text-slate-200'
                                }`}
                              >
                                {isSpeakingThis ? (
                                  <>
                                    <Square className="w-3 h-3 text-cyan-300 fill-current" />
                                    <span>Speaking...</span>
                                  </>
                                ) : (
                                  <>
                                    <Play className="w-3 h-3 text-cyan-400 fill-current" />
                                    <span>Preview Voice</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>

                  {/* Greeting Audio Test Box */}
                  <div className="p-4 rounded-2xl bg-[#0d0f1a] border border-cyan-500/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-xs text-cyan-300 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-cyan-400" />
                        <span>Official Spoken Greeting Test</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakText(defaultGreeting, appVoiceStyle)}
                        className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Play Greeting</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 bg-slate-950/80 p-3 rounded-xl border border-white/10 italic leading-relaxed">
                      "{defaultGreeting}"
                    </p>
                  </div>
                </motion.div>
              )}

              {/* TAB 3: Language & Locale */}
              {activeTab === 'language' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="pb-3 border-b border-white/10">
                    <h2 className="text-lg font-black text-white flex items-center gap-2">
                      <Globe className="w-5 h-5 text-indigo-400" />
                      <span>Primary Assistant Language</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Select your preferred output language for voice responses, code explanations, and natural chats.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {languagesList.map((lang) => {
                      const isSelected = appLanguage === lang.code;
                      return (
                        <button
                          key={`lang-card-${lang.code}`}
                          type="button"
                          onClick={() => setAppLanguage(lang.code)}
                          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/30'
                              : 'bg-[#0b0d16] border-white/10 hover:bg-[#101322] text-slate-300 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="text-lg">{lang.flag}</span>
                            <span className="font-bold text-xs">{lang.label}</span>
                          </div>
                          {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-300" />}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* TAB 4: Workspace Features & Tools */}
              {activeTab === 'features' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="pb-3 border-b border-white/10">
                    <h2 className="text-lg font-black text-white flex items-center gap-2">
                      <Sliders className="w-5 h-5 text-indigo-400" />
                      <span>Workspace Capabilities & Toggles</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Enable or disable specific assistant modules to customize your interface.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {[
                      {
                        title: 'Auto Voice Speaker',
                        desc: 'Read AI responses aloud automatically with studio voice',
                        icon: Volume2,
                        value: featureVoiceEnabled,
                        toggle: () => setFeatureVoiceEnabled(!featureVoiceEnabled)
                      },
                      {
                        title: 'Search Past Conversations',
                        desc: 'Search past session titles and code history in the sidebar',
                        icon: Search,
                        value: featureSearchEnabled,
                        toggle: () => setFeatureSearchEnabled(!featureSearchEnabled)
                      },
                      {
                        title: 'Image Attachments & Vision',
                        desc: 'Upload images, screenshots, and visual mockups for code inspection',
                        icon: Image,
                        value: featureImageEnabled,
                        toggle: () => setFeatureImageEnabled(!featureImageEnabled)
                      },
                      {
                        title: 'Video Analysis (MP4)',
                        desc: 'Upload reference videos for screen-recording bug tracking',
                        icon: Video,
                        value: featureVideoEnabled,
                        toggle: () => setFeatureVideoEnabled(!featureVideoEnabled)
                      },
                      {
                        title: 'Notebook Document Grounding',
                        desc: 'Attach PDF/TXT files to ground conversations in reference docs',
                        icon: FileText,
                        value: featureNotebookEnabled,
                        toggle: () => setFeatureNotebookEnabled(!featureNotebookEnabled)
                      },
                      {
                        title: 'Step-by-Step Chain of Thought',
                        desc: 'Show detailed multi-step reasoning before outputting final code',
                        icon: ListOrdered,
                        value: featureStepByStepEnabled,
                        toggle: () => setFeatureStepByStepEnabled(!featureStepByStepEnabled)
                      }
                    ].map((f, fIdx) => {
                      const Icon = f.icon;
                      return (
                        <div
                          key={`feat-row-${fIdx}`}
                          onClick={f.toggle}
                          className="p-4 rounded-2xl bg-[#0b0d16] border border-white/10 hover:border-white/20 transition-all cursor-pointer flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 shrink-0">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-xs sm:text-sm text-white">{f.title}</div>
                              <div className="text-[11px] text-slate-400 mt-0.5">{f.desc}</div>
                            </div>
                          </div>

                          <div className={`w-11 h-6 rounded-full p-1 transition-all flex items-center shrink-0 ${
                            f.value ? 'bg-indigo-600' : 'bg-slate-800 border border-slate-700'
                          }`}>
                            <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform ${
                              f.value ? 'translate-x-5' : 'translate-x-0'
                            }`} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* TAB 5: Account & Security */}
              {activeTab === 'account' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="pb-3 border-b border-white/10">
                    <h2 className="text-lg font-black text-white flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-emerald-400" />
                      <span>Account & Cloud Authentication</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Manage your profile sync, Google account authentication, and cloud persistence.
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-gradient-to-br from-[#0c0e18] to-[#121629] border border-white/10 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-slate-950 font-black text-base shadow-lg shadow-amber-500/20">
                          {firebaseUser?.displayName?.charAt(0) || firebaseUser?.email?.charAt(0) || 'M'}
                        </div>
                        <div>
                          <div className="font-bold text-sm text-white">
                            {firebaseUser?.displayName || firebaseUser?.email || 'Logged In User'}
                          </div>
                          <div className="text-xs text-slate-400">
                            {firebaseUser?.email || 'Authenticated Cloud Session'}
                          </div>
                        </div>
                      </div>

                      <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold">
                        Cloud Sync Active
                      </span>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3 flex-wrap">
                      {onOpenProfileModal && (
                        <button
                          type="button"
                          onClick={onOpenProfileModal}
                          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-all cursor-pointer"
                        >
                          View Profile Details
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await logoutUser();
                          onClose();
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 ml-auto"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>

                  {/* Chrome Custom Tabs Toggle */}
                  <div
                    onClick={() => {
                      const nextVal = !useChromeCustomTabsForAuth;
                      setUseChromeCustomTabsForAuth(nextVal);
                      try { localStorage.setItem('mi_use_chrome_custom_tabs', String(nextVal)); } catch {}
                    }}
                    className="p-4 rounded-2xl bg-[#0b0d16] border border-white/10 hover:border-white/20 transition-all cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 shrink-0">
                        <Globe className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-xs sm:text-sm text-white">Google Sign-In Browser Mode</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {useChromeCustomTabsForAuth ? 'Open in Phone Chrome / Custom Tab' : 'In-App Secure Popup (Recommended)'}
                        </div>
                      </div>
                    </div>

                    <div className={`w-11 h-6 rounded-full p-1 transition-all flex items-center shrink-0 ${
                      useChromeCustomTabsForAuth ? 'bg-blue-600' : 'bg-slate-800 border border-slate-700'
                    }`}>
                      <div className={`w-4 h-4 rounded-full bg-white shadow-md transition-transform ${
                        useChromeCustomTabsForAuth ? 'translate-x-5' : 'translate-x-0'
                      }`} />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* TAB: GitHub Integration */}
              {activeTab === 'github' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="pb-3 border-b border-white/10">
                    <h2 className="text-lg font-black text-white flex items-center gap-2">
                      <Github className="w-5 h-5 text-white" />
                      <span>GitHub Integration</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Connect your GitHub account to publish and update projects created in M.i Assistant.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#101522] via-[#0c111d] to-[#0a0d14] p-5 sm:p-6 space-y-5 shadow-xl shadow-black/20">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center shrink-0">
                        <Github className="w-6 h-6 text-white" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold text-white">GitHub Account</h3>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wide bg-amber-500/10 text-amber-300 border border-amber-500/20">
                            NOT CONNECTED
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          Your account connection will let you create repositories, choose a destination, and securely push app source code.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-black/20 p-3.5 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        Secure OAuth connection
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        No personal access token needs to be pasted into this screen. GitHub authorization will be handled securely by the M.i Assistant server after OAuth setup is completed.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <div className="text-[10px] text-slate-500">
                        Connection setup is not active yet.
                      </div>
                      <button
                        type="button"
                        disabled
                        title="GitHub OAuth setup is required before connecting"
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-700/60 text-slate-400 border border-white/10 text-xs font-bold cursor-not-allowed"
                      >
                        <Github className="w-4 h-4" />
                        Connect GitHub
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-white/10 bg-[#0b0d16] p-4">
                      <div className="text-xs font-bold text-white">Repository management</div>
                      <p className="text-[11px] text-slate-400 mt-1">Create a new repository or select one of your existing repositories.</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0b0d16] p-4">
                      <div className="text-xs font-bold text-white">Publish & update code</div>
                      <p className="text-[11px] text-slate-400 mt-1">Push generated project files and publish future code updates to the same repository.</p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* TAB 6: Cloud & System */}
              {activeTab === 'system' && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="pb-3 border-b border-white/10">
                    <h2 className="text-lg font-black text-white flex items-center gap-2">
                      <Cpu className="w-5 h-5 text-purple-400" />
                      <span>Cloud Infrastructure & Status</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      System diagnostics, database persistence metrics, and deployment pipelines.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-2xl bg-[#0b0d16] border border-white/10 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-300 flex items-center gap-2">
                          <Database className="w-4 h-4 text-emerald-400" />
                          <span>Firestore Cloud Database</span>
                        </span>
                        <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                          Connected
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        User chats, project code versions, and custom profiles are synced in real-time.
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#0b0d16] border border-white/10 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-300 flex items-center gap-2">
                          <Cloud className="w-4 h-4 text-cyan-400" />
                          <span>Google Cloud Run Platform</span>
                        </span>
                        <span className="text-[10px] font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/20">
                          Production Ready
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Full-stack Express + Vite server active on port 3000 with secure API endpoints.
                      </p>
                    </div>
                  </div>

                  {/* Reset / Clear Local State */}
                  <div className="p-4 rounded-2xl bg-rose-950/20 border border-rose-500/30 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="font-bold text-xs text-rose-300">Reset Local Client Cache</div>
                      <p className="text-[11px] text-slate-400">
                        Clears cached local preferences without deleting your Cloud Firestore database records.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localStorage.clear();
                          window.location.reload();
                        } catch {}
                      }}
                      className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-bold transition-all shrink-0 cursor-pointer active:scale-95"
                    >
                      Reset Cache
                    </button>
                  </div>
                </motion.div>
              )}

            </div>
          </main>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
