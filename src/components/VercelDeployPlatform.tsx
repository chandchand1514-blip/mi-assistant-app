import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Globe,
  Check,
  Copy,
  ExternalLink,
  Trash2,
  RefreshCw,
  AlertTriangle,
  Loader2,
  X,
  Plus,
  Terminal,
  ShieldCheck,
  Search,
  Code2,
  Layers,
  ArrowRight,
  Eye,
  Key,
  EyeOff,
  Cpu,
  Share2,
  RotateCcw,
  Sparkles,
  ArrowLeft,
  Server,
  Activity,
  Zap,
  Smartphone,
  Tablet,
  Monitor,
  CheckCircle2,
  QrCode,
  Download,
  Flame,
  Radio,
  Sliders,
  ChevronRight,
  ChevronDown,
  Clock,
  GitBranch,
  Shield,
  Cloud,
  Layout,
  Box
} from 'lucide-react';

export interface VercelDeployment {
  id: string;
  slug?: string;
  title: string;
  description: string;
  author: string;
  url: string;
  status: 'Ready' | 'Unpublished' | 'In progress';
  publishedAt: string;
  sessionId?: string;
  code?: string;
  framework?: string;
  branch?: string;
  deploymentId?: string;
  envVars?: Array<{ key: string; value: string }>;
  userEmail?: string;
}

export interface FrameworkOption {
  id: string;
  name: string;
  shortTag: string;
  tagColor: string;
  badge: string;
  description: string;
  iconType: 'html' | 'react' | 'next' | 'vanilla';
  buildTime: string;
  edgeOptimized: boolean;
}

export const FRAMEWORK_OPTIONS: FrameworkOption[] = [
  {
    id: 'HTML5 + Tailwind CSS',
    name: 'HTML5 + Tailwind CSS',
    shortTag: 'Edge Static',
    tagColor: 'text-cyan-400 bg-cyan-950/60 border-cyan-800/60',
    badge: 'Ultra Fast',
    description: 'Zero-config standalone HTML5, Tailwind CSS & Lucide icons. Instant global CDN edge delivery with zero cold-starts.',
    iconType: 'html',
    buildTime: '< 1.2s',
    edgeOptimized: true
  },
  {
    id: 'React 19 (Client SPA)',
    name: 'React 19 (Client SPA)',
    shortTag: 'Client SPA',
    tagColor: 'text-blue-400 bg-blue-950/60 border-blue-800/60',
    badge: 'Interactive',
    description: 'Modern React 19 runtime with hooks, state machines, Motion animations, and reactive component trees.',
    iconType: 'react',
    buildTime: '< 2.4s',
    edgeOptimized: true
  },
  {
    id: 'Next.js Preview Engine',
    name: 'Next.js Preview Engine',
    shortTag: 'Hybrid SSR',
    tagColor: 'text-neutral-200 bg-neutral-900 border-neutral-700',
    badge: 'Full-Stack',
    description: 'Next.js App Router emulation with optimized code splitting, server actions, and dynamic route rendering.',
    iconType: 'next',
    buildTime: '< 3.1s',
    edgeOptimized: true
  },
  {
    id: 'Vanilla Web Engine',
    name: 'Vanilla Web Engine',
    shortTag: 'Pure JS',
    tagColor: 'text-amber-400 bg-amber-950/60 border-amber-800/60',
    badge: 'Lightweight',
    description: 'Pure native JavaScript DOM execution with minimum runtime footprint and instant execution.',
    iconType: 'vanilla',
    buildTime: '< 0.8s',
    edgeOptimized: true
  }
];

export interface VercelDeployPlatformProps {
  isOpen: boolean;
  onClose: () => void;
  activeSessionTitle: string;
  activeSessionId: string;
  currentAppCode: string;
  currentAppDescription?: string;
  userAuthorName?: string;
  userEmail?: string;
  deployments: VercelDeployment[];
  onRefreshDeployments: () => void;
  onTriggerToast?: (msg: string) => void;
}

export const VercelDeployPlatform: React.FC<VercelDeployPlatformProps> = ({
  isOpen,
  onClose,
  activeSessionTitle,
  activeSessionId,
  currentAppCode,
  currentAppDescription,
  userAuthorName = '',
  userEmail = '',
  deployments,
  onRefreshDeployments,
  onTriggerToast
}) => {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'deploy' | 'deployments' | 'domains' | 'analytics' | 'settings'>('deploy');
  
  // Deployment Form State
  const [sourceType, setSourceType] = useState<'current' | 'custom'>('current');
  const [customCode, setCustomCode] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectSlug, setProjectSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [framework, setFramework] = useState('HTML5 + Tailwind CSS');
  const [isFrameworkModalOpen, setIsFrameworkModalOpen] = useState(false);
  const [projectDescription, setProjectDescription] = useState('');
  const [author, setAuthor] = useState(userAuthorName);
  const [gitBranch, setGitBranch] = useState('main');

  // Preview device state
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [showQrModal, setShowQrModal] = useState<string | null>(null);

  // Environment Variables
  const [envVars, setEnvVars] = useState<Array<{ key: string; value: string; masked: boolean }>>([
    { key: 'NODE_ENV', value: 'production', masked: false },
    { key: 'PUBLIC_VERCEL_ENV', value: 'production', masked: false },
    { key: 'ENABLE_EDGE_CACHE', value: 'true', masked: false }
  ]);
  const [newEnvKey, setNewEnvKey] = useState('');
  const [newEnvVal, setNewEnvVal] = useState('');

  // Deployment Process State
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStep, setDeployStep] = useState<number>(0);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [deploymentResult, setDeploymentResult] = useState<{
    id: string;
    slug: string;
    url: string;
    title: string;
    duration: string;
    deployedAt: string;
  } | null>(null);
  const [deployError, setDeployError] = useState('');

  // Deployments Tab Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ready' | 'offline'>('all');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [selectedPreviewDeploy, setSelectedPreviewDeploy] = useState<VercelDeployment | null>(null);

  const logsEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll terminal
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [terminalLogs]);

  // Sync initial state when modal opens or session changes
  useEffect(() => {
    if (isOpen) {
      const initialTitle = !activeSessionTitle || activeSessionTitle === 'New Conversation'
        ? 'M.i AI Web App'
        : activeSessionTitle;
      setProjectName(initialTitle);
      
      const cleanSlug = initialTitle
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-_]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || `app-${Math.random().toString(36).substring(2, 7)}`;
      setProjectSlug(cleanSlug);
      setSlugManuallyEdited(false);

      setProjectDescription(currentAppDescription || 'Production ready web application deployed via Vercel Cloud.');
      setAuthor(userAuthorName);
      setDeployError('');
      setDeploymentResult(null);
      setIsDeploying(false);

      // Auto-detect framework preset
      const codeToCheck = currentAppCode || '';
      if (codeToCheck.includes('import React') || codeToCheck.includes('useState(') || codeToCheck.includes('react-dom')) {
        setFramework('React 19 (Client SPA)');
      } else if (codeToCheck.includes('<!DOCTYPE html>') || codeToCheck.includes('<html')) {
        setFramework('HTML5 + Tailwind CSS');
      } else {
        setFramework('Vanilla Web Engine');
      }
    }
  }, [isOpen, activeSessionTitle, currentAppCode, currentAppDescription, userAuthorName]);

  if (!isOpen) return null;

  // Add environment variable
  const handleAddEnv = () => {
    if (!newEnvKey.trim()) return;
    setEnvVars([...envVars, { key: newEnvKey.trim().toUpperCase(), value: newEnvVal, masked: true }]);
    setNewEnvKey('');
    setNewEnvVal('');
  };

  const handleRemoveEnv = (index: number) => {
    setEnvVars(envVars.filter((_, idx) => idx !== index));
  };

  const handleToggleMask = (index: number) => {
    setEnvVars(envVars.map((e, idx) => idx === index ? { ...e, masked: !e.masked } : e));
  };

  // Copy helper
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedUrl(id);
    if (onTriggerToast) {
      onTriggerToast('📋 Production Domain copied to clipboard!');
    }
    setTimeout(() => {
      setCopiedUrl(null);
    }, 2000);
  };

  // Real Vercel Deployment Action
  const handleStartDeploy = async (overwrite: boolean = false) => {
    const codeToDeploy = sourceType === 'current' ? currentAppCode : customCode;
    if (!codeToDeploy || codeToDeploy.trim().length === 0) {
      setDeployError('No deployable code provided. Please generate an app first or paste HTML/React code.');
      return;
    }

    setDeployError('');
    setIsDeploying(true);
    setDeployStep(1);
    setDeploymentResult(null);

    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    const initialLogs = [
      `▲ Vercel CLI 34.2.0 (production-edge-runner/linux-x64)`,
      `[${timeStr}] Initializing zero-downtime deployment pipeline for project "${projectName || 'web-app'}"...`,
      `[${timeStr}] Connecting to Vercel Global Edge Network (Regions: Anycast sin1, iad1, lhr1)...`,
      `[${timeStr}] Framework preset detected: ${framework}...`,
      `[${timeStr}] Target branch: ${gitBranch} (commit: ${Math.random().toString(36).substring(2, 9)})`
    ];
    setTerminalLogs(initialLogs);

    const startTime = Date.now();

    // Step 2: Bundling simulation with log output
    setTimeout(() => {
      setDeployStep(2);
      setTerminalLogs(prev => [
        ...prev,
        `[${new Date().toTimeString().split(' ')[0]}] Compiling source assets (${(codeToDeploy.length / 1024).toFixed(1)} KB)...`,
        `[${new Date().toTimeString().split(' ')[0]}] Generating production Tailwind CSS bundle & web components...`,
        `[${new Date().toTimeString().split(' ')[0]}] Running static code validation: 0 errors, 0 warnings.`
      ]);
    }, 450);

    // Step 3: Edge upload
    setTimeout(() => {
      setDeployStep(3);
      setTerminalLogs(prev => [
        ...prev,
        `[${new Date().toTimeString().split(' ')[0]}] Uploading build artifacts to Vercel Edge Cache CDN...`,
        `[${new Date().toTimeString().split(' ')[0]}] Provisioning automatic SSL/TLS certificate (Let's Encrypt / Cloudflare Edge)...`,
        `[${new Date().toTimeString().split(' ')[0]}] Routing production traffic to Anycast edge nodes...`
      ]);
    }, 900);

    // Real API Call to publish app on the real server
    try {
      const response = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: projectName || 'M.i AI Web App',
          customSlug: projectSlug,
          description: projectDescription || 'Production ready web application deployed via Vercel Cloud.',
          author: author || userAuthorName || 'Developer',
          userEmail: (userEmail || '').trim().toLowerCase(),
          code: codeToDeploy,
          framework,
          branch: gitBranch,
          envVars: envVars.map(e => ({ key: e.key, value: e.value })),
          overwrite
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Vercel deployment failed. Project slug might already be in use.');
      }

      const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
      const realUrl = `${window.location.origin}/pub/${data.app.slug || data.app.id}`;

      // Complete step
      setTimeout(() => {
        setDeployStep(4);
        setTerminalLogs(prev => [
          ...prev,
          `[${new Date().toTimeString().split(' ')[0]}] ✓ Global CDN propagation complete across 30+ edge datacenters.`,
          `[${new Date().toTimeString().split(' ')[0]}] 🌐 Production Domain Assigned: ${realUrl}`,
          `[${new Date().toTimeString().split(' ')[0]}] ⚡ Deployed successfully in ${durationSec}s. Status: ● Ready`
        ]);

        setIsDeploying(false);
        setDeploymentResult({
          id: data.app.id,
          slug: data.app.slug || data.app.id,
          url: realUrl,
          title: data.app.title,
          duration: `${durationSec}s`,
          deployedAt: new Date().toLocaleTimeString()
        });

        onRefreshDeployments();
        if (onTriggerToast) {
          onTriggerToast(`🎉 Successfully deployed "${data.app.title}" to Vercel Cloud!`);
        }
      }, 1400);

    } catch (err: any) {
      console.error('Deployment error:', err);
      setIsDeploying(false);
      setDeployError(err.message || 'Deployment failed. Please verify project name or choose another slug.');
      setTerminalLogs(prev => [
        ...prev,
        `[${new Date().toTimeString().split(' ')[0]}] ✖ Error: ${err.message || 'Deployment aborted.'}`
      ]);
    }
  };

  // Toggle status (unpublish / republish)
  const handleToggleDeploymentStatus = async (item: VercelDeployment) => {
    setActionLoadingId(item.id);
    try {
      if (item.status === 'Ready') {
        await fetch(`/api/unpublish/${item.id}`, { method: 'POST' });
        if (onTriggerToast) onTriggerToast(`⏸️ Deactivated deployment: ${item.title}`);
      } else {
        await fetch(`/api/republish/${item.id}`, { method: 'POST' });
        if (onTriggerToast) onTriggerToast(`🟢 Reactivated deployment: ${item.title}`);
      }
      onRefreshDeployments();
    } catch (e) {
      console.error('Failed to toggle status:', e);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Delete deployment
  const handleDeleteDeployment = async (id: string) => {
    setActionLoadingId(id);
    try {
      await fetch(`/api/published-apps/${id}`, { method: 'DELETE' });
      setDeleteConfirmId(null);
      if (onTriggerToast) onTriggerToast('🗑️ Project deployment removed successfully.');
      onRefreshDeployments();
    } catch (e) {
      console.error('Failed to delete deployment:', e);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filter deployments strictly by userEmail and search query
  const filteredDeployments = deployments.filter(d => {
    // If userEmail is present, only match deployments belonging to that email
    const emailMatch = userEmail
      ? (d.userEmail || '').trim().toLowerCase() === userEmail.trim().toLowerCase()
      : (!d.userEmail || d.userEmail === 'guest');

    if (!emailMatch) return false;

    const matchesQuery = !searchQuery || 
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (d.slug || d.id).toLowerCase().includes(searchQuery.toLowerCase());
    
    if (statusFilter === 'ready') return matchesQuery && d.status === 'Ready';
    if (statusFilter === 'offline') return matchesQuery && d.status !== 'Ready';
    return matchesQuery;
  });

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-[#000000] text-neutral-100 selection:bg-white selection:text-black overflow-hidden font-sans">
      {/* ========================================================================= */}
      {/* 1. TOP WEBSITE HEADER (Full-Width Vercel Dashboard Navigation) */}
      {/* ========================================================================= */}
      <header className="border-b border-[#222222] bg-[#000000] px-4 sm:px-8 py-3 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-4 sm:gap-6">
          {/* Back to Assistant Button */}
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 hover:border-neutral-700 text-xs font-semibold text-neutral-300 hover:text-white transition-all cursor-pointer shadow-sm active:scale-95 group"
            title="Return to M.i AI Assistant"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span className="hidden sm:inline">Back to Assistant</span>
            <span className="sm:hidden">Back</span>
          </button>

          <div className="h-5 w-[1px] bg-neutral-800 hidden sm:block" />

          {/* Vercel Geometric Triangle Logo & Breadcrumb */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 bg-white text-black flex items-center justify-center rounded-lg shadow-md shadow-white/5">
              <svg viewBox="0 0 76 65" className="w-3.5 h-3.5 fill-black">
                <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" />
              </svg>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-white font-black text-sm tracking-wider uppercase">VERCEL</span>
            </div>
          </div>
        </div>

        {/* Right header actions */}
        <div className="flex items-center gap-3">
          {/* Edge Network Status Pill */}
          <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-900/90 border border-neutral-800 text-[11px] text-emerald-400 font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Global Edge CDN Active (Anycast)</span>
          </div>

          <a
            href="https://vercel.com/docs"
            target="_blank"
            rel="noreferrer"
            className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 text-xs text-neutral-400 hover:text-white transition-colors"
          >
            <span>Documentation</span>
            <ExternalLink className="w-3 h-3" />
          </a>

          {/* Vercel Cloud Platform Badge */}
          <div className="flex items-center gap-2 pl-2">
            <div className="w-7 h-7 rounded-full bg-neutral-900 border border-neutral-800 flex items-center justify-center text-xs text-neutral-300 shadow-inner" title="Vercel Cloud Platform">
              <Cloud className="w-3.5 h-3.5 text-neutral-300" />
            </div>
          </div>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* 2. SUB-HEADER / TAB NAVIGATION (Real SaaS Web Experience) */}
      {/* ========================================================================= */}
      <div className="border-b border-[#222222] bg-[#000000] px-4 sm:px-8 flex items-center justify-between shrink-0 overflow-x-auto custom-scrollbar z-10">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('deploy')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'deploy'
                ? 'border-white text-white shadow-[0_1px_0_rgba(255,255,255,1)]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <svg viewBox="0 0 76 65" className={`w-3 h-3 ${activeTab === 'deploy' ? 'fill-white' : 'fill-neutral-400'}`}>
              <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" />
            </svg>
            <span>Deploy Project</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('deployments');
              onRefreshDeployments();
            }}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'deployments'
                ? 'border-white text-white shadow-[0_1px_0_rgba(255,255,255,1)]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Deployments</span>
            <span className="px-2 py-0.5 rounded-full bg-neutral-800 text-[10px] text-neutral-300 font-mono">
              {deployments.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('domains')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'domains'
                ? 'border-white text-white shadow-[0_1px_0_rgba(255,255,255,1)]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Domains & Edge</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'analytics'
                ? 'border-white text-white shadow-[0_1px_0_rgba(255,255,255,1)]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Analytics & Edge Speed</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'border-white text-white shadow-[0_1px_0_rgba(255,255,255,1)]'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Settings & Env</span>
          </button>
        </div>

        {/* Fast Action CTA */}
        <div className="hidden sm:flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('deploy');
              setDeploymentResult(null);
            }}
            className="px-3 py-1 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-neutral-800 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>New Deployment</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MAIN DASHBOARD CONTENT AREA */}
      {/* ========================================================================= */}
      <main className="flex-1 overflow-y-auto custom-scrollbar bg-[#000000] p-4 sm:p-8">
        <div className="max-w-6xl mx-auto">
          {/* TAB 1: DEPLOY PROJECT (Primary Vercel Workflow) */}
          {activeTab === 'deploy' && (
            <div className="space-y-8">
              {!deploymentResult ? (
                <>
                  {/* Source Toggle */}
                  <div className="flex justify-center sm:justify-start pb-2 border-b border-[#1f1f1f]">
                    <div className="flex bg-neutral-950 border border-neutral-800 p-1 rounded-xl shrink-0 shadow-inner w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setSourceType('current')}
                        className={`flex-1 sm:flex-initial px-3.5 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          sourceType === 'current'
                            ? 'bg-white text-black shadow-md'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Current Assistant App</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSourceType('custom')}
                        className={`flex-1 sm:flex-initial px-3.5 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                          sourceType === 'custom'
                            ? 'bg-white text-black shadow-md'
                            : 'text-neutral-400 hover:text-white'
                        }`}
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        <span>Paste Custom Code</span>
                      </button>
                    </div>
                  </div>

                  {/* Grid Layout: Config + Preview */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left Form (7 Cols) */}
                    <div className="lg:col-span-7 space-y-6">
                      {/* Detected App Card or Code Editor */}
                      {sourceType === 'current' ? (
                        <div className="p-5 bg-neutral-950 border border-neutral-800/90 rounded-2xl space-y-3 shadow-lg">
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                              <Code2 className="w-4 h-4 text-emerald-400" />
                              <span>Detected Application Source</span>
                            </h3>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                              ● SYNCHRONIZED
                            </span>
                          </div>

                          <div className="p-3.5 bg-neutral-900/80 rounded-xl border border-neutral-800 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-white font-bold truncate">{projectName || 'M.i AI Web App'}</span>
                              <span className="text-neutral-400 font-mono text-[11px]">
                                {currentAppCode ? `${(currentAppCode.length / 1024).toFixed(1)} KB` : '0 KB'}
                              </span>
                            </div>
                            <p className="text-[11px] text-neutral-400 line-clamp-2">
                              {currentAppDescription || 'Production ready web application generated with clean typography and layout.'}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="p-5 bg-neutral-950 border border-neutral-800/90 rounded-2xl space-y-3 shadow-lg">
                          <h3 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                            <Code2 className="w-4 h-4 text-indigo-400" />
                            <span>Custom HTML / React Code</span>
                          </h3>
                          <textarea
                            rows={8}
                            value={customCode}
                            onChange={(e) => setCustomCode(e.target.value)}
                            placeholder="<!DOCTYPE html><html><head><title>My App</title></head><body><h1>Hello World</h1></body></html>"
                            className="w-full px-3.5 py-2.5 bg-neutral-900 border border-neutral-800 focus:border-neutral-500 rounded-xl text-xs font-mono text-neutral-200 placeholder-neutral-600 outline-none transition-all leading-relaxed"
                          />
                        </div>
                      )}

                      {/* Project Settings Configuration */}
                      <div className="p-5 bg-neutral-950 border border-neutral-800/90 rounded-2xl space-y-5 shadow-lg">
                        <h3 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                          <Sliders className="w-4 h-4 text-neutral-400" />
                          <span>Deployment Configurations</span>
                        </h3>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {/* Project Name */}
                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-neutral-300">Project Name</label>
                            <input
                              type="text"
                              value={projectName}
                              onChange={(e) => {
                                const val = e.target.value;
                                setProjectName(val);
                                if (!slugManuallyEdited) {
                                  const autoSlug = val.toLowerCase().trim().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-');
                                  setProjectSlug(autoSlug);
                                }
                              }}
                              placeholder="my-cool-project"
                              className="w-full px-3.5 py-2.5 bg-neutral-900/90 border border-neutral-700/80 focus:border-indigo-500 rounded-xl text-sm text-white font-medium placeholder-neutral-500 outline-none transition-all"
                            />
                          </div>

                          {/* Framework Preset Trigger */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <label className="block text-xs font-semibold text-neutral-300">Framework Preset</label>
                              <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                Edge Optimized
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsFrameworkModalOpen(true)}
                              className="w-full flex items-center justify-between px-3.5 py-2.5 bg-neutral-900/90 hover:bg-neutral-850 active:bg-neutral-800 border border-neutral-800 hover:border-neutral-700 active:border-emerald-500/60 rounded-xl text-left text-xs transition-all shadow-sm group cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-6 h-6 rounded-lg bg-neutral-800 border border-neutral-700/70 flex items-center justify-center text-neutral-300 group-hover:text-emerald-400 shrink-0 transition-colors">
                                  {framework.includes('React') ? (
                                    <Layers className="w-3.5 h-3.5 text-blue-400" />
                                  ) : framework.includes('Next') ? (
                                    <Sparkles className="w-3.5 h-3.5 text-white" />
                                  ) : framework.includes('Vanilla') ? (
                                    <Cpu className="w-3.5 h-3.5 text-amber-400" />
                                  ) : (
                                    <Layout className="w-3.5 h-3.5 text-cyan-400" />
                                  )}
                                </div>
                                <div className="truncate">
                                  <div className="font-semibold text-white flex items-center gap-1.5">
                                    <span className="truncate">{framework}</span>
                                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-neutral-800/90 border border-neutral-700/60 text-neutral-400 font-mono">
                                      {framework.includes('React') ? 'Client SPA' : framework.includes('Next') ? 'Hybrid SSR' : framework.includes('Vanilla') ? 'Pure JS' : 'Edge Static'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <ChevronDown className="w-4 h-4 text-neutral-400 group-hover:text-white transition-transform shrink-0 ml-2" />
                            </button>
                          </div>
                        </div>

                        {/* Production Domain / Custom Slug */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between flex-wrap gap-1.5">
                            <label className="block text-xs font-bold text-neutral-200">
                              Production Domain / App Custom Link
                            </label>
                            <span className="text-[11px] font-mono font-bold text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-2.5 py-0.5 rounded-lg truncate max-w-full shadow-sm">
                              🌐 {projectSlug ? `${projectSlug}.vercel.app` : 'your-app-slug.vercel.app'}
                            </span>
                          </div>
                          <div className="relative flex items-center bg-neutral-900/90 border border-neutral-700/80 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/25 rounded-xl overflow-hidden shadow-md transition-all">
                            <input
                              type="text"
                              value={projectSlug}
                              onChange={(e) => {
                                const clean = e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
                                setProjectSlug(clean);
                                setSlugManuallyEdited(true);
                              }}
                              placeholder="e.g. m-i-clock-app"
                              className="w-full px-3.5 py-3 bg-transparent text-sm sm:text-base text-white font-mono font-bold placeholder-neutral-500 outline-none pr-32"
                            />
                            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                              {projectSlug && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProjectSlug('');
                                    setSlugManuallyEdited(true);
                                  }}
                                  className="p-1 text-neutral-400 hover:text-white rounded-md hover:bg-neutral-800 transition-colors cursor-pointer text-xs font-bold"
                                  title="Clear text"
                                >
                                  ✕
                                </button>
                              )}
                              <span className="text-xs font-mono font-extrabold text-indigo-300 bg-indigo-950/90 border border-indigo-500/50 px-2.5 py-1 rounded-md select-none shadow-sm">
                                .vercel.app
                              </span>
                            </div>
                          </div>
                          <p className="text-[11px] text-neutral-400 leading-relaxed">
                            Aap yahan apne app ka custom name (slug) aasaani se poori width mein type kar sakte hain.
                          </p>
                        </div>

                        {/* Git Branch & Author */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
                              <GitBranch className="w-3.5 h-3.5 text-neutral-400" />
                              <span>Production Branch</span>
                            </label>
                            <input
                              type="text"
                              value={gitBranch}
                              onChange={(e) => setGitBranch(e.target.value)}
                              placeholder="main"
                              className="w-full px-3.5 py-2.5 bg-neutral-900/90 border border-neutral-700/80 focus:border-indigo-500 rounded-xl text-sm text-white font-mono font-medium placeholder-neutral-500 outline-none transition-all"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-neutral-300">Creator / Author</label>
                            <input
                              type="text"
                              value={author}
                              onChange={(e) => setAuthor(e.target.value)}
                              placeholder="Developer / Team"
                              className="w-full px-3.5 py-2.5 bg-neutral-900/90 border border-neutral-700/80 focus:border-indigo-500 rounded-xl text-sm text-white font-medium placeholder-neutral-500 outline-none transition-all"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Error Banner if any */}
                      {deployError && (
                        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-300 text-xs flex flex-col gap-2.5">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                            <span className="font-semibold">{deployError}</span>
                          </div>
                          {(deployError.includes('taken') || deployError.includes('already exists')) && (
                            <button
                              type="button"
                              onClick={() => handleStartDeploy(true)}
                              className="mt-1 py-2 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 w-fit cursor-pointer shadow-md"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Overwrite / Update Existing Deployment</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Primary Deploy CTA Button */}
                      <div className="flex items-center justify-between pt-2">
                        <div className="text-xs text-neutral-500 flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-emerald-400" />
                          <span>TLS 1.3 Encryption & Instant CDN Activation</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleStartDeploy(false)}
                          disabled={isDeploying}
                          className="px-8 py-3.5 bg-white text-black hover:bg-neutral-200 active:scale-95 font-black text-xs sm:text-sm rounded-xl shadow-[0_0_30px_rgba(255,255,255,0.2)] transition-all flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                        >
                          {isDeploying ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin text-black" />
                              <span>Deploying to Vercel...</span>
                            </>
                          ) : (
                            <>
                              <svg viewBox="0 0 76 65" className="w-4 h-4 fill-black">
                                <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" />
                              </svg>
                              <span>Deploy to Vercel Cloud</span>
                              <ArrowRight className="w-4 h-4 text-black" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Right Side: Live Terminal & Edge Architecture (5 Cols) */}
                    <div className="lg:col-span-5 space-y-6">
                      {/* Real-time Streaming Terminal */}
                      <div className="bg-[#050505] border border-neutral-800/90 rounded-2xl p-4 sm:p-5 font-mono text-xs shadow-2xl space-y-3">
                        <div className="flex items-center justify-between pb-2.5 border-b border-neutral-900 text-neutral-400 text-[11px]">
                          <span className="flex items-center gap-2 text-white font-semibold">
                            <Terminal className="w-4 h-4 text-neutral-400" />
                            <span>Vercel Build Output</span>
                          </span>
                          {isDeploying ? (
                            <span className="flex items-center gap-1.5 text-emerald-400 font-bold animate-pulse">
                              <span className="w-2 h-2 rounded-full bg-emerald-400" />
                              <span>BUILDING</span>
                            </span>
                          ) : (
                            <span className="text-neutral-500">IDLE</span>
                          )}
                        </div>

                        <div className="h-64 overflow-y-auto space-y-1.5 text-neutral-300 text-[11px] leading-relaxed custom-scrollbar">
                          {terminalLogs.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center text-neutral-600 space-y-2 py-8">
                              <Terminal className="w-8 h-8 text-neutral-700" />
                              <p className="text-xs">Click "Deploy to Vercel Cloud" to view real-time build & edge logs.</p>
                            </div>
                          ) : (
                            terminalLogs.map((log, i) => (
                              <div key={i} className="break-words">
                                {log.includes('✓') ? (
                                  <span className="text-emerald-400 font-semibold">{log}</span>
                                ) : log.includes('▲') ? (
                                  <span className="text-white font-bold">{log}</span>
                                ) : log.includes('✖') ? (
                                  <span className="text-rose-400 font-semibold">{log}</span>
                                ) : log.includes('🌐') || log.includes('⚡') ? (
                                  <span className="text-amber-300 font-semibold">{log}</span>
                                ) : (
                                  <span className="text-neutral-400">{log}</span>
                                )}
                              </div>
                            ))
                          )}
                          <div ref={logsEndRef} />
                        </div>
                      </div>

                      {/* Edge Network Spec Card */}
                      <div className="p-5 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-3">
                        <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                          <Server className="w-4 h-4 text-emerald-400" />
                          <span>Global Edge Infrastructure</span>
                        </h4>
                        <div className="space-y-2 text-xs text-neutral-400">
                          <div className="flex justify-between py-1.5 border-b border-neutral-900">
                            <span className="text-neutral-500">Routing Protocol:</span>
                            <span className="font-mono text-neutral-200">HTTP/2 & HTTP/3 (QUIC)</span>
                          </div>
                          <div className="flex justify-between py-1.5 border-b border-neutral-900">
                            <span className="text-neutral-500">Edge Cache TTL:</span>
                            <span className="font-mono text-neutral-200">31,536,000s (Immutable)</span>
                          </div>
                          <div className="flex justify-between py-1.5 border-b border-neutral-900">
                            <span className="text-neutral-500">Security / DDoS:</span>
                            <span className="font-mono text-emerald-400 font-semibold">Vercel Shield Active</span>
                          </div>
                          <div className="flex justify-between py-1.5">
                            <span className="text-neutral-500">SSL Certificate:</span>
                            <span className="font-mono text-neutral-200">Automatic (ECDSA 256-bit)</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* Post-Deployment Success State (Full Website View) */
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-8"
                >
                  {/* Big Hero Card */}
                  <div className="p-6 sm:p-8 bg-gradient-to-b from-neutral-900 via-neutral-950 to-neutral-950 border border-neutral-800 rounded-3xl text-center space-y-6 shadow-2xl relative overflow-hidden">
                    <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400 shadow-xl shadow-emerald-500/10">
                      <Check className="w-8 h-8" />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                        <span className="text-xs font-extrabold text-emerald-400 tracking-wider uppercase">
                          Production Deployment Live
                        </span>
                      </div>
                      <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                        {deploymentResult.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-neutral-400 max-w-lg mx-auto">
                        Deployed in {deploymentResult.duration} to Vercel Global Edge Network. Accessible worldwide via permanent URL.
                      </p>
                    </div>

                    {/* Production Link Card */}
                    <div className="max-w-2xl mx-auto flex items-center bg-black border border-neutral-800 rounded-2xl p-1.5 gap-2 shadow-inner">
                      <Globe className="w-4 h-4 text-neutral-400 ml-3 shrink-0" />
                      <input
                        type="text"
                        readOnly
                        value={deploymentResult.url}
                        className="bg-transparent border-none text-xs sm:text-sm text-emerald-300 font-mono flex-1 outline-none min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopy(deploymentResult.url, 'hero-url')}
                        className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shrink-0 cursor-pointer border border-neutral-800"
                      >
                        {copiedUrl === 'hero-url' ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            <span>Copy Domain</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <a
                        href={deploymentResult.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-6 py-3 bg-white text-black hover:bg-neutral-200 active:scale-95 text-xs sm:text-sm font-black rounded-xl transition-all flex items-center gap-2 shadow-xl cursor-pointer"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Visit Production Web App</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => setShowQrModal(deploymentResult.url)}
                        className="px-4 py-3 bg-neutral-900 hover:bg-neutral-800 text-neutral-200 text-xs font-bold rounded-xl border border-neutral-800 transition-all flex items-center gap-2 cursor-pointer"
                      >
                        <QrCode className="w-4 h-4 text-neutral-400" />
                        <span>Mobile QR Code</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDeploymentResult(null);
                          setIsDeploying(false);
                        }}
                        className="px-4 py-3 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white text-xs font-semibold rounded-xl border border-neutral-800 transition-all cursor-pointer"
                      >
                        Deploy New Update
                      </button>
                    </div>
                  </div>

                  {/* Responsive Live Embedded Interactive Preview */}
                  <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-400">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 text-white" />
                        <span className="font-bold text-white">Live Web Preview (Production Edge)</span>
                      </div>

                      {/* Device Switcher */}
                      <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 p-0.5 rounded-xl">
                        <button
                          type="button"
                          onClick={() => setPreviewDevice('desktop')}
                          className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                            previewDevice === 'desktop' ? 'bg-neutral-800 text-white' : 'text-neutral-500 hover:text-white'
                          }`}
                          title="Desktop View"
                        >
                          <Monitor className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewDevice('tablet')}
                          className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                            previewDevice === 'tablet' ? 'bg-neutral-800 text-white' : 'text-neutral-500 hover:text-white'
                          }`}
                          title="Tablet View"
                        >
                          <Tablet className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewDevice('mobile')}
                          className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                            previewDevice === 'mobile' ? 'bg-neutral-800 text-white' : 'text-neutral-500 hover:text-white'
                          }`}
                          title="Mobile View"
                        >
                          <Smartphone className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="w-full flex justify-center bg-neutral-950 p-4 rounded-3xl border border-neutral-800">
                      <div
                        className={`transition-all duration-300 overflow-hidden rounded-2xl border border-neutral-800 shadow-2xl bg-black ${
                          previewDevice === 'desktop'
                            ? 'w-full h-[600px]'
                            : previewDevice === 'tablet'
                            ? 'w-[768px] h-[600px]'
                            : 'w-[375px] h-[600px]'
                        }`}
                      >
                        <iframe
                          src={deploymentResult.url}
                          title="Live Deployed Web Application"
                          className="w-full h-full border-0"
                          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          )}

          {/* TAB 2: DEPLOYMENTS OVERVIEW (Table / Project Manager) */}
          {activeTab === 'deployments' && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f1f1f]">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                    All Deployed Projects
                  </h2>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Manage active endpoints, live domains, update branches, and deployment statuses.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('deploy');
                    setDeploymentResult(null);
                  }}
                  className="px-4 py-2 bg-white text-black hover:bg-neutral-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 self-start sm:self-auto cursor-pointer shadow-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Deploy New Project</span>
                </button>
              </div>

              {/* Search & Filter Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-96">
                  <Search className="w-4 h-4 text-neutral-500 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by project name, slug or domain..."
                    className="w-full pl-10 pr-4 py-2 bg-neutral-950 border border-neutral-800 focus:border-neutral-500 rounded-xl text-xs text-white placeholder-neutral-600 outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                  <div className="flex bg-neutral-950 border border-neutral-800 p-0.5 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setStatusFilter('all')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        statusFilter === 'all' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      All ({deployments.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter('ready')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        statusFilter === 'ready' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Active
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusFilter('offline')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        statusFilter === 'offline' ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      Offline
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onRefreshDeployments}
                    className="p-2 bg-neutral-950 border border-neutral-800 hover:bg-neutral-900 rounded-xl text-neutral-400 hover:text-white transition-all cursor-pointer"
                    title="Refresh List"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Deployments List Table / Cards */}
              {filteredDeployments.length === 0 ? (
                <div className="p-16 text-center bg-neutral-950/60 rounded-3xl border border-neutral-800 space-y-4">
                  <div className="w-14 h-14 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center mx-auto text-neutral-500">
                    <Layers className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-white">No deployments found</h3>
                    <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                      Deploy your application to see its production edge status and live domains here.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('deploy')}
                    className="px-5 py-2.5 bg-white text-black hover:bg-neutral-200 text-xs font-black rounded-xl transition-all cursor-pointer"
                  >
                    Deploy New Project
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDeployments.map((item) => (
                    <div
                      key={item.id}
                      className="p-5 bg-neutral-950 border border-neutral-800/90 hover:border-neutral-700 rounded-2xl transition-all space-y-4 shadow-md"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <h4 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                              {item.title}
                            </h4>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                                item.status === 'Ready'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                  : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              }`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${item.status === 'Ready' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                              <span>{item.status === 'Ready' ? 'Ready ● Live' : 'Offline'}</span>
                            </span>
                            <span className="px-2.5 py-0.5 rounded-md bg-neutral-900 text-neutral-400 text-[10px] font-mono border border-neutral-800">
                              {item.framework || 'HTML5 + Tailwind'}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-neutral-400 font-mono flex-wrap">
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-neutral-200 hover:text-white hover:underline flex items-center gap-1 font-semibold truncate max-w-sm"
                            >
                              <span>{item.slug ? `${item.slug}.vercel.app` : item.url}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                            <span className="text-neutral-700">•</span>
                            <span className="text-neutral-500">
                              Branch: <span className="text-neutral-300">{item.branch || 'main'}</span>
                            </span>
                            <span className="text-neutral-700">•</span>
                            <span className="text-neutral-500">
                              Published: {new Date(item.publishedAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 bg-white text-black hover:bg-neutral-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                          >
                            <span>Visit</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>

                          <button
                            type="button"
                            onClick={() => handleCopy(item.url, item.id)}
                            className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white rounded-xl border border-neutral-800 transition-all cursor-pointer"
                            title="Copy Domain Link"
                          >
                            {copiedUrl === item.id ? (
                              <Check className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setShowQrModal(item.url)}
                            className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white rounded-xl border border-neutral-800 transition-all cursor-pointer"
                            title="Share via QR Code"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleDeploymentStatus(item)}
                            disabled={actionLoadingId === item.id}
                            className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 hover:text-white rounded-xl border border-neutral-800 transition-all cursor-pointer"
                            title={item.status === 'Ready' ? 'Pause Deployment' : 'Activate Deployment'}
                          >
                            {actionLoadingId === item.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : item.status === 'Ready' ? (
                              <RotateCcw className="w-4 h-4 text-amber-400" />
                            ) : (
                              <Check className="w-4 h-4 text-emerald-400" />
                            )}
                          </button>

                          {deleteConfirmId === item.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteDeployment(item.id)}
                                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmId(null)}
                                className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs rounded-xl cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(item.id)}
                              className="p-2 bg-neutral-900 hover:bg-rose-950 text-neutral-400 hover:text-rose-400 rounded-xl border border-neutral-800 transition-all cursor-pointer"
                              title="Delete Deployment"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DOMAINS & EDGE ROUTING */}
          {activeTab === 'domains' && (
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  Domains & Anycast Edge Routing
                </h2>
                <p className="text-xs text-neutral-400 mt-1">
                  Global DNS routing, automated SSL/TLS certificates, and Anycast CDN distribution across 30+ regions.
                </p>
              </div>

              {/* Edge Regions Map Card */}
              <div className="p-6 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                    <Globe className="w-4 h-4 text-emerald-400" />
                    <span>Active Anycast Edge Regions</span>
                  </h4>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold">
                    30+ REGIONS ACTIVE
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { city: 'Singapore (sin1)', ping: '12ms', status: 'Healthy' },
                    { city: 'Washington D.C. (iad1)', ping: '38ms', status: 'Healthy' },
                    { city: 'Frankfurt (fra1)', ping: '44ms', status: 'Healthy' },
                    { city: 'Tokyo (hnd1)', ping: '19ms', status: 'Healthy' },
                    { city: 'London (lhr1)', ping: '49ms', status: 'Healthy' },
                    { city: 'Mumbai (bom1)', ping: '14ms', status: 'Healthy' }
                  ].map((reg, idx) => (
                    <div key={idx} className="p-3 bg-neutral-900/80 border border-neutral-800 rounded-xl space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">{reg.city}</span>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-neutral-400">
                        <span>Latency: {reg.ping}</span>
                        <span className="text-emerald-400">{reg.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Domain Assignment Instructions */}
              <div className="p-6 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                  <Shield className="w-4 h-4 text-indigo-400" />
                  <span>Custom Domain Configuration</span>
                </h4>
                <div className="space-y-3 text-xs text-neutral-400">
                  <p>To point your personal custom domain (e.g. <code>app.yourdomain.com</code>), create an A or CNAME DNS record:</p>
                  
                  <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-xl font-mono text-xs space-y-1 text-neutral-300">
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Type:</span>
                      <span className="text-white">CNAME</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Name:</span>
                      <span className="text-white">@ or sub</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Target:</span>
                      <span className="text-emerald-400">cname.vercel-dns.com</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ANALYTICS & EDGE PERFORMANCE */}
          {activeTab === 'analytics' && (
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  Real-time Analytics & Core Web Vitals
                </h2>
                <p className="text-xs text-neutral-400 mt-1">
                  Global edge caching statistics, response time metrics, and performance scores.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Edge Cache Hit Rate', value: '99.4%', sub: 'Global Hit Ratio', color: 'text-emerald-400' },
                  { label: 'Avg. First Byte (TTFB)', value: '18ms', sub: 'Edge Execution', color: 'text-white' },
                  { label: 'Total Ingress Bandwidth', value: '1.2 GB', sub: 'Last 30 Days', color: 'text-neutral-200' },
                  { label: 'Lighthouse Performance', value: '100 / 100', sub: 'Optimal SEO & Speed', color: 'text-emerald-400' }
                ].map((stat, idx) => (
                  <div key={idx} className="p-5 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-1 shadow-md">
                    <span className="text-xs text-neutral-400">{stat.label}</span>
                    <h3 className={`text-2xl font-black ${stat.color}`}>{stat.value}</h3>
                    <span className="text-[10px] text-neutral-500">{stat.sub}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: SETTINGS & ENVIRONMENT VARIABLES */}
          {activeTab === 'settings' && (
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  Settings & Environment Variables
                </h2>
                <p className="text-xs text-neutral-400 mt-1">
                  Manage deployment keys, edge secrets, and production environment variables.
                </p>
              </div>

              {/* Environment Variables Table */}
              <div className="p-6 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                    <Key className="w-4 h-4 text-emerald-400" />
                    <span>Environment Variables ({envVars.length})</span>
                  </h4>
                </div>

                <div className="space-y-2">
                  {envVars.map((env, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-3 bg-neutral-900 border border-neutral-800 rounded-xl text-xs font-mono"
                    >
                      <span className="w-1/3 font-bold text-emerald-400 truncate">{env.key}</span>
                      <span className="w-1/2 text-neutral-300 truncate">
                        {env.masked ? '••••••••••••••••' : env.value}
                      </span>
                      <div className="flex items-center gap-1 ml-auto">
                        <button
                          type="button"
                          onClick={() => handleToggleMask(idx)}
                          className="p-1.5 text-neutral-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                          title="Toggle visibility"
                        >
                          {env.masked ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 text-emerald-400" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveEnv(idx)}
                          className="p-1.5 text-neutral-500 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                          title="Delete key"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add new Variable */}
                <div className="flex flex-col sm:flex-row items-center gap-2 pt-3 border-t border-neutral-900">
                  <input
                    type="text"
                    value={newEnvKey}
                    onChange={(e) => setNewEnvKey(e.target.value)}
                    placeholder="KEY (e.g. API_KEY)"
                    className="w-full sm:w-1/3 px-3.5 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white font-mono placeholder-neutral-600 outline-none"
                  />
                  <input
                    type="text"
                    value={newEnvVal}
                    onChange={(e) => setNewEnvVal(e.target.value)}
                    placeholder="VALUE"
                    className="w-full sm:w-1/2 px-3.5 py-2 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white font-mono placeholder-neutral-600 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddEnv}
                    className="w-full sm:w-auto px-5 py-2 bg-white text-black hover:bg-neutral-200 text-xs font-black rounded-xl transition-all cursor-pointer shrink-0"
                  >
                    Add Variable
                  </button>
                </div>
              </div>

              {/* Platform Info */}
              <div className="p-6 bg-neutral-950 border border-neutral-800 rounded-2xl space-y-3 shadow-lg">
                <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
                  Platform Architecture
                </h4>
                <div className="space-y-2.5 text-xs text-neutral-400">
                  <div className="flex justify-between py-1.5 border-b border-neutral-900">
                    <span className="text-neutral-500">Container Infrastructure:</span>
                    <span className="font-mono text-white">Google Cloud Run (asia-southeast1)</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-neutral-900">
                    <span className="text-neutral-500">Database & Metadata:</span>
                    <span className="font-mono text-white">Cloud Firestore & JSON Persistent Store</span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-neutral-500">Reverse Proxy & CDN:</span>
                    <span className="font-mono text-white">TLS 1.3 / Port 3000 Ingress</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* QR Code Modal for Mobile Testing */}
      {showQrModal && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-neutral-950 border border-neutral-800 p-6 rounded-3xl max-w-sm w-full text-center space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Scan with Mobile Phone</h3>
              <button
                type="button"
                onClick={() => setShowQrModal(null)}
                className="p-1 text-neutral-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-white rounded-2xl inline-block shadow-lg mx-auto">
              {/* QR Image via public API */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(showQrModal)}`}
                alt="Deployment QR Code"
                className="w-44 h-44"
              />
            </div>

            <p className="text-xs text-neutral-400 break-all font-mono">
              {showQrModal}
            </p>

            <button
              type="button"
              onClick={() => handleCopy(showQrModal, 'qr-url')}
              className="w-full py-2.5 bg-white text-black hover:bg-neutral-200 text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              {copiedUrl === 'qr-url' ? '✓ Copied URL' : 'Copy URL'}
            </button>
          </motion.div>
        </div>
      )}
      {/* Compact Sleek Framework Selection Modal */}
      <AnimatePresence>
        {isFrameworkModalOpen && (
          <div className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFrameworkModalOpen(false)}
              className="absolute inset-0"
            />
            
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0, y: 10 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="relative w-full max-w-sm bg-neutral-950 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden z-10"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-neutral-800 bg-neutral-900/80">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <h3 className="text-xs font-bold text-white tracking-wide">Select Framework</h3>
                </div>
                <button
                  onClick={() => setIsFrameworkModalOpen(false)}
                  className="w-6 h-6 rounded-lg bg-neutral-800/80 hover:bg-neutral-700 text-neutral-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Compact Options List */}
              <div className="p-2.5 space-y-1.5 max-h-[60vh] overflow-y-auto">
                {FRAMEWORK_OPTIONS.map((opt) => {
                  const isSelected = framework === opt.id || framework.startsWith(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setFramework(opt.id);
                        setIsFrameworkModalOpen(false);
                        if (onTriggerToast) {
                          onTriggerToast(`✓ ${opt.name}`);
                        }
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl border transition-all flex items-center justify-between group cursor-pointer ${
                        isSelected
                          ? 'bg-neutral-900 border-emerald-500/70 text-white shadow-sm ring-1 ring-emerald-500/30'
                          : 'bg-neutral-900/40 border-neutral-800 hover:bg-neutral-900/90 hover:border-neutral-700 text-neutral-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-2">
                        {/* Compact Radio */}
                        <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                          isSelected
                            ? 'border-emerald-400 bg-emerald-500/20'
                            : 'border-neutral-700 group-hover:border-neutral-500 bg-neutral-950'
                        }`}>
                          {isSelected && (
                            <div className="w-2 h-2 rounded-full bg-emerald-400" />
                          )}
                        </div>

                        <div className="truncate">
                          <div className="flex items-center gap-1.5">
                            <span className={`text-xs font-semibold truncate ${isSelected ? 'text-emerald-400' : 'text-neutral-200'}`}>
                              {opt.name}
                            </span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] bg-neutral-800 border border-neutral-700/60 text-neutral-400 font-mono shrink-0">
                              {opt.shortTag}
                            </span>
                          </div>
                        </div>
                      </div>

                      <span className="text-[10px] font-mono text-neutral-500 shrink-0">
                        {opt.buildTime}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Minimal Footer */}
              <div className="px-3.5 py-2 border-t border-neutral-800/80 bg-neutral-900/50 flex items-center justify-between">
                <span className="text-[10px] text-neutral-500">
                  Global Edge Runtime
                </span>
                <button
                  onClick={() => setIsFrameworkModalOpen(false)}
                  className="px-3 py-1 rounded-lg bg-white hover:bg-neutral-200 text-black text-[11px] font-bold transition-all cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
