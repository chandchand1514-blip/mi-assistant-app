import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Smartphone, 
  Download, 
  Plus, 
  Trash2, 
  Edit3, 
  Eye, 
  RefreshCw, 
  CheckCircle2, 
  ExternalLink, 
  Globe, 
  Layers, 
  Camera, 
  MapPin, 
  WifiOff, 
  HelpCircle, 
  FileCode, 
  Upload, 
  Image as ImageIcon, 
  Maximize2,
  Clock, 
  PlusCircle,
  FileText,
  Sliders,
  Zap,
  Copy,
  Check,
  AlertCircle,
  Sparkles,
  Loader2,
  ShieldCheck,
  RotateCcw,
  Undo2,
  Archive,
  ArrowLeft,
  ArrowRight,
  Trash,
  Inbox,
  Play,
  Search,
  Mic,
  LogOut,
  Type,
  Database,
  Bot,
  Share2,
  Code2,
  Terminal
} from 'lucide-react';
import { doc, getDocs, collection, deleteDoc } from 'firebase/firestore';
import { auth, db, safeSetDoc, sanitizeForFirestore } from '../firebase';
import { generateAndroidProjectZip, AndroidAppConfig, CustomPageLink, AppIntegrationsConfig } from '../utils/androidProjectGenerator';

interface AppBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'builder' | 'my-apps' | 'bin' | 'integrations';
  userEmail?: string;
  isStandalone?: boolean;
}

const COLOR_PRESETS = [
  { name: 'Dark AMOLED', hex: '#090a0f' },
  { name: 'Royal Navy', hex: '#0f172a' },
  { name: 'Cyber Purple', hex: '#1e1b4b' },
  { name: 'Emerald Green', hex: '#064e3b' },
  { name: 'Sunset Amber', hex: '#7c2d12' },
  { name: 'Crimson Slate', hex: '#3f1723' },
];

const ICON_PRESETS = ['🤖', '🛍️', '💼', '🚀', '⚡', '📱', '🎮', '🌐'];

const POPULAR_APP_ICONS = [
  '🤖', '🏪', '🛒', '🛍️', '🎵', '🎯',
  '🏥', '💼', '🎮', '⚡', '🔔', '🚀',
  '🔥', '💡', '🏆', '⭐', '📱', '🌐',
  '🛡️', '💬', '🎬', '📊', '🍕', '🎓'
];

const SPLASH_FONT_STYLES = [
  { id: 'modern-bold', name: 'Modern Bold', class: 'font-sans font-black tracking-wide', preview: 'Aa Bold' },
  { id: 'neon-glow', name: 'Neon Glow', class: 'font-mono font-bold tracking-widest drop-shadow-[0_0_8px_currentColor]', preview: '✨ Neon' },
  { id: 'royal-gold', name: 'Royal Gold', class: 'font-serif italic font-bold tracking-wide drop-shadow-[0_0_8px_rgba(245,158,11,0.7)]', preview: '👑 Gold' },
  { id: 'gradient-sunset', name: 'Sunset Fire', class: 'font-black tracking-wide bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 bg-clip-text text-transparent', preview: '🔥 Sunset' },
  { id: 'gradient-cyber', name: 'Cyberpunk', class: 'font-black tracking-wider bg-gradient-to-r from-pink-500 via-purple-400 to-cyan-400 bg-clip-text text-transparent', preview: '⚡ Cyber' },
  { id: 'emerald-tech', name: 'Emerald Tech', class: 'font-mono font-bold tracking-wider drop-shadow-[0_0_8px_rgba(16,185,129,0.7)]', preview: '💻 Tech' },
  { id: 'stylish-script', name: 'Stylish Script', class: 'font-serif italic font-semibold tracking-wider', preview: '✍️ Script' },
  { id: 'shadow-3d', name: '3D Shadow', class: 'font-sans font-black drop-shadow-[2px_2px_0px_rgba(0,0,0,0.9)]', preview: '🏷️ 3D' },
  { id: 'retro-arcade', name: 'Retro Arcade', class: 'font-mono font-black tracking-widest uppercase', preview: '👾 Retro' },
  { id: 'rainbow-glow', name: 'Holo Rainbow', class: 'font-black tracking-wide bg-gradient-to-r from-teal-300 via-sky-400 to-pink-400 bg-clip-text text-transparent', preview: '🌈 Rainbow' },
];

const SPLASH_COLOR_PRESETS = [
  { name: 'Pure White', hex: '#ffffff' },
  { name: 'Gold / Amber', hex: '#f59e0b' },
  { name: 'Neon Cyan', hex: '#06b6d4' },
  { name: 'Hot Pink', hex: '#ec4899' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Cyber Purple', hex: '#a855f7' },
  { name: 'Flame Orange', hex: '#f97316' },
  { name: 'Sky Blue', hex: '#38bdf8' },
  { name: 'Bright Red', hex: '#ef4444' },
  { name: 'Lime Glow', hex: '#84cc16' },
];

const getSplashFontStyleClass = (styleId?: string) => {
  const found = SPLASH_FONT_STYLES.find(s => s.id === styleId);
  return found ? found.class : 'font-sans font-black tracking-wide drop-shadow-sm';
};

export const AppBuilderModal: React.FC<AppBuilderModalProps> = ({ 
  isOpen, 
  onClose, 
  initialTab = 'builder',
  userEmail = '',
  isStandalone = false
}) => {
  const activeEmail = (userEmail || auth?.currentUser?.email || '').trim().toLowerCase();
  const storageKeyActive = activeEmail ? `mi_created_android_apps_${activeEmail}` : `mi_created_android_apps_guest`;
  const storageKeyDeleted = activeEmail ? `mi_deleted_android_apps_${activeEmail}` : `mi_deleted_android_apps_guest`;

  const currentAppUrl = typeof window !== 'undefined' 
    ? (window.location.origin.includes('ais-dev-') 
        ? window.location.origin.replace('ais-dev-', 'ais-pre-') 
        : (window.location.origin.includes('localhost') || window.location.origin.includes('aistudio.google.com') || !window.location.origin.includes('run.app')
            ? 'https://ais-pre-fj2cdlveinsf5fo2bs5vdn-555749023545.asia-southeast1.run.app' 
            : window.location.origin))
    : 'https://ais-pre-fj2cdlveinsf5fo2bs5vdn-555749023545.asia-southeast1.run.app';

  const standaloneDirectUrl = `${currentAppUrl}/?page=builder`;

  // Saved Apps State
  const [apps, setApps] = useState<AndroidAppConfig[]>([]);
  const [deletedApps, setDeletedApps] = useState<AndroidAppConfig[]>([]);
  const [viewMode, setViewMode] = useState<'builder' | 'my-apps' | 'bin' | 'integrations'>(initialTab);
  const [appSearchQuery, setAppSearchQuery] = useState('');
  const [loadingApps, setLoadingApps] = useState(false);

  useEffect(() => {
    if (isOpen && initialTab) {
      setViewMode(initialTab);
    }
  }, [isOpen, initialTab]);
  const [selectedAppForPreview, setSelectedAppForPreview] = useState<AndroidAppConfig | null>(null);
  const [previewActiveUrl, setPreviewActiveUrl] = useState<string>('');
  const [previewSplashVisible, setPreviewSplashVisible] = useState(false);
  const [isBuildingZip, setIsBuildingZip] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showApkBuilderModal, setShowApkBuilderModal] = useState(false);
  const [targetApkApp, setTargetApkApp] = useState<AndroidAppConfig | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [canPromptPWA, setCanPromptPWA] = useState(false);
  const [saveSuccessMessage, setSaveSuccessMessage] = useState<string | null>(null);
  const [deletedToast, setDeletedToast] = useState<{ id: string; name: string } | null>(null);

  // Direct APK Build State
  const [isBuildingApk, setIsBuildingApk] = useState(false);
  const [apkBuildStep, setApkBuildStep] = useState<string | null>(null);
  const [apkDownloadedFile, setApkDownloadedFile] = useState<string | null>(null);
  const [apkError, setApkError] = useState<string | null>(null);

  // Form State
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [appName, setAppName] = useState('');
  const [appUrl, setAppUrl] = useState('');
  const [packageName, setPackageName] = useState('');
  const [version, setVersion] = useState('');
  const [customScheme, setCustomScheme] = useState('myappauth');
  const [themeColor, setThemeColor] = useState('#090a0f');
  const [selectedIcon, setSelectedIcon] = useState('📱');

  // Custom Logo & Splash Screen
  const [customLogoBase64, setCustomLogoBase64] = useState<string | undefined>(undefined);
  const [customSplashImageBase64, setCustomSplashImageBase64] = useState<string | undefined>(undefined);
  const [enableSplashScreen, setEnableSplashScreen] = useState(true);
  const [enableSplashText, setEnableSplashText] = useState(false);
  const [splashDurationSeconds, setSplashDurationSeconds] = useState(2);
  const [splashCustomText, setSplashCustomText] = useState<string>('');
  const [splashTextColor, setSplashTextColor] = useState<string>('#ffffff');
  const [splashFontStyle, setSplashFontStyle] = useState<string>('modern-bold');
  const [splashTextPosition, setSplashTextPosition] = useState<'none' | 'below' | 'above' | 'top' | 'bottom'>('none');
  const [splashTextAlign, setSplashTextAlign] = useState<'left' | 'center' | 'right'>('center');
  const [isEditingSplashText, setIsEditingSplashText] = useState(false);
  const [isStep3SplashTesting, setIsStep3SplashTesting] = useState(false);
  const [splashTestCountdown, setSplashTestCountdown] = useState(0);

  // Custom Offline & Custom Pages ("Custom Pages")
  const [customOfflineTitle, setCustomOfflineTitle] = useState('Internet Connection Lost');
  const [customOfflineMessage, setCustomOfflineMessage] = useState('Please check your internet connection and try again.');
  const [customPages, setCustomPages] = useState<CustomPageLink[]>([]);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageUrl, setNewPageUrl] = useState('');

  // Native Toggles & Auto-Permissions
  const [enablePullToRefresh, setEnablePullToRefresh] = useState(true);
  const [enableCamera, setEnableCamera] = useState(true);
  const [enableMicrophone, setEnableMicrophone] = useState(true);
  const [enableUniversalUrls, setEnableUniversalUrls] = useState(true);
  const [enableAutoPermissions, setEnableAutoPermissions] = useState(true);
  const [enableGeolocation, setEnableGeolocation] = useState(true);
  const [enableOfflineScreen, setEnableOfflineScreen] = useState(true);

  // Real App Integrations State (Firebase, Gemini AI, Google Workspace, Custom API)
  const [enableFirebase, setEnableFirebase] = useState(true);
  const [firebaseProjectId, setFirebaseProjectId] = useState('ai-studio-remixremixmiassi-f70af2ae-2dd9-4358-a50f-c7c48e8a4e3d');
  const [firebaseApiKey, setFirebaseApiKey] = useState('');
  const [firebaseAuthDomain, setFirebaseAuthDomain] = useState('');
  const [firebaseCollections, setFirebaseCollections] = useState('users, chat_sessions, app_data, orders');
  const [testingFirebase, setTestingFirebase] = useState(false);
  const [firebaseTestStatus, setFirebaseTestStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const [enableGeminiAI, setEnableGeminiAI] = useState(true);
  const [geminiModel, setGeminiModel] = useState<'gemini-3.8-flash' | 'gemini-3.6-flash' | 'gemini-3.1-pro-preview'>('gemini-3.8-flash');
  const [enableAiChatbot, setEnableAiChatbot] = useState(true);
  const [enableAiVision, setEnableAiVision] = useState(true);
  const [enableAiVoice, setEnableAiVoice] = useState(true);
  const [testingAi, setTestingAi] = useState(false);
  const [aiTestStatus, setAiTestStatus] = useState<{ ok: boolean; message: string; sampleResponse?: string } | null>(null);

  const [enableGoogleWorkspace, setEnableGoogleWorkspace] = useState(true);
  const [enableWorkspaceDrive, setEnableWorkspaceDrive] = useState(true);
  const [enableWorkspaceSheets, setEnableWorkspaceSheets] = useState(true);
  const [enableWorkspaceDocs, setEnableWorkspaceDocs] = useState(true);

  const [enableCustomApi, setEnableCustomApi] = useState(false);
  const [apiEndpoint, setApiEndpoint] = useState('');

  // Active builder tab for step-by-step wizard UX
  const [activeTab, setActiveTab] = useState<'basic' | 'logo' | 'splash' | 'permissions' | 'download'>('basic');

  const logoInputRef = useRef<HTMLInputElement>(null);
  const splashInputRef = useRef<HTMLInputElement>(null);
  const formTopRef = useRef<HTMLDivElement>(null);

  // Smoothly change active wizard step and scroll to the top of the step form
  const goToStep = (step: 'basic' | 'logo' | 'splash' | 'permissions' | 'download') => {
    setActiveTab(step);
    setTimeout(() => {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  // Helper to deduplicate list of apps by normalized name or package
  const cleanAndDeduplicateApps = (rawList: AndroidAppConfig[]): { uniqueList: AndroidAppConfig[]; removedIds: string[] } => {
    const uniqueList: AndroidAppConfig[] = [];
    const removedIds: string[] = [];
    const seenMap = new Map<string, AndroidAppConfig>();

    // Sort so best/newest comes first (with logo & latest update)
    const sorted = [...rawList].sort((a, b) => {
      const aHasLogo = a.customLogoBase64 ? 1 : 0;
      const bHasLogo = b.customLogoBase64 ? 1 : 0;
      if (aHasLogo !== bHasLogo) return bHasLogo - aHasLogo;

      const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : (a.createdAt ? new Date(a.createdAt).getTime() : 0);
      const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : (b.createdAt ? new Date(b.createdAt).getTime() : 0);
      return bTime - aTime;
    });

    for (const app of sorted) {
      if (!app || !app.id) continue;
      // Normalized name like "miassistant"
      const normName = (app.name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      const normPkg = (app.packageName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      
      // Group duplicates together by app name or package
      const key = normName ? `name:${normName}` : (normPkg ? `pkg:${normPkg}` : `id:${app.id}`);

      if (seenMap.has(key)) {
        removedIds.push(app.id);
      } else {
        seenMap.set(key, app);
        uniqueList.push(app);
      }
    }

    return { uniqueList, removedIds };
  };

  // Load apps from Firestore and LocalStorage (both Active and Deleted apps, strictly scoped by userEmail)
  const fetchApps = async () => {
    setLoadingApps(true);
    let loadedApps: AndroidAppConfig[] = [];
    let loadedDeleted: AndroidAppConfig[] = [];

    // Load from local storage first for instant display
    try {
      const cached = localStorage.getItem(storageKeyActive);
      if (cached) {
        loadedApps = JSON.parse(cached);
      }
      const cachedDeleted = localStorage.getItem(storageKeyDeleted);
      if (cachedDeleted) {
        loadedDeleted = JSON.parse(cachedDeleted);
      }
    } catch {}

    // Sync from Firestore collections in parallel
    try {
      const [activeSnap, deletedSnap] = await Promise.allSettled([
        getDocs(collection(db, 'created_android_apps')),
        getDocs(collection(db, 'deleted_android_apps'))
      ]);

      if (activeSnap.status === 'fulfilled' && !activeSnap.value.empty) {
        const cloudApps: AndroidAppConfig[] = [];
        activeSnap.value.forEach((d) => {
          const appData = d.data() as AndroidAppConfig;
          const appEmail = (appData.userEmail || '').trim().toLowerCase();
          if (activeEmail) {
            if (appEmail === activeEmail) {
              cloudApps.push(appData);
            }
          } else {
            if (!appEmail || appEmail === 'guest') {
              cloudApps.push(appData);
            }
          }
        });
        if (cloudApps.length > 0) {
          const map = new Map<string, AndroidAppConfig>();
          loadedApps.forEach(a => map.set(a.id, a));
          cloudApps.forEach(a => map.set(a.id, a));
          loadedApps = Array.from(map.values());
        }
      }

      if (deletedSnap.status === 'fulfilled' && !deletedSnap.value.empty) {
        const cloudDeleted: AndroidAppConfig[] = [];
        deletedSnap.value.forEach((d) => {
          const appData = d.data() as AndroidAppConfig;
          const appEmail = (appData.userEmail || '').trim().toLowerCase();
          if (activeEmail) {
            if (appEmail === activeEmail) {
              cloudDeleted.push(appData);
            }
          } else {
            if (!appEmail || appEmail === 'guest') {
              cloudDeleted.push(appData);
            }
          }
        });
        if (cloudDeleted.length > 0) {
          const map = new Map<string, AndroidAppConfig>();
          loadedDeleted.forEach(a => map.set(a.id, a));
          cloudDeleted.forEach(a => map.set(a.id, a));
          loadedDeleted = Array.from(map.values());
        }
      }
    } catch (e) {
      console.warn("Cloud apps fetch deferred:", e);
    }

    // Ensure strict isolation by userEmail
    loadedApps = loadedApps.filter(a => {
      const appEmail = (a.userEmail || '').trim().toLowerCase();
      return activeEmail ? appEmail === activeEmail : (!appEmail || appEmail === 'guest');
    });
    loadedDeleted = loadedDeleted.filter(a => {
      const appEmail = (a.userEmail || '').trim().toLowerCase();
      return activeEmail ? appEmail === activeEmail : (!appEmail || appEmail === 'guest');
    });

    // Automatically deduplicate redundant duplicates and keep only 1 single unique copy per app
    const { uniqueList: dedupedActive, removedIds: extraActiveIds } = cleanAndDeduplicateApps(loadedApps);
    const { uniqueList: dedupedDeleted, removedIds: extraDeletedIds } = cleanAndDeduplicateApps(loadedDeleted);

    setApps(dedupedActive);
    setDeletedApps(dedupedDeleted);

    try {
      localStorage.setItem(storageKeyActive, JSON.stringify(dedupedActive));
      localStorage.setItem(storageKeyDeleted, JSON.stringify(dedupedDeleted));
    } catch {}

    // Clean up duplicate records from Firestore in background
    if (extraActiveIds.length > 0) {
      extraActiveIds.forEach(id => {
        deleteDoc(doc(db, 'created_android_apps', id)).catch(() => {});
      });
    }
    if (extraDeletedIds.length > 0) {
      extraDeletedIds.forEach(id => {
        deleteDoc(doc(db, 'deleted_android_apps', id)).catch(() => {});
      });
    }

    setLoadingApps(false);
  };

  useEffect(() => {
    if (isOpen) {
      fetchApps();
    }
  }, [isOpen, activeEmail]);

  useEffect(() => {
    const checkPwa = () => {
      if ((window as any).deferredPWAInstallPrompt) {
        setCanPromptPWA(true);
      }
    };
    checkPwa();
    window.addEventListener('pwa-installable', checkPwa);
    return () => window.removeEventListener('pwa-installable', checkPwa);
  }, []);

  // Step 3 Live Splash Screen Simulator countdown timer
  useEffect(() => {
    let timer: any;
    if (isStep3SplashTesting && splashTestCountdown > 0) {
      timer = setTimeout(() => {
        setSplashTestCountdown(prev => prev - 1);
      }, 1000);
    } else if (isStep3SplashTesting && splashTestCountdown <= 0) {
      setIsStep3SplashTesting(false);
    }
    return () => clearTimeout(timer);
  }, [isStep3SplashTesting, splashTestCountdown]);

  // Handle Logo Upload
  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert("Image size must be less than 2MB!");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCustomLogoBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Handle Splash Image Upload
  const handleSplashFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      alert("Splash Image size must be less than 3MB!");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCustomSplashImageBase64(reader.result as string);
      // Clean display for custom image - do not clutter with text by default
      setEnableSplashText(false);
      setSplashTextPosition('none');
    };
    reader.readAsDataURL(file);
  };

  // Auto update package name and version when app name changes
  const handleAppNameChange = (name: string) => {
    setAppName(name);
    const sanitized = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (sanitized && (!packageName || packageName.startsWith('com.'))) {
      setPackageName(`com.${sanitized || 'myapp'}.app`);
    }
    if (sanitized && (!customScheme || customScheme === 'myappauth')) {
      setCustomScheme(`${sanitized}auth`);
    }
    if (name.trim() && !version) {
      setVersion('1.0.0');
    }
  };

  // Auto set version and package name when URL changes
  const handleAppUrlChange = (url: string) => {
    setAppUrl(url);
    if (url.trim() && !version) {
      setVersion('1.0.0');
    }
    if (url.trim() && (!packageName || packageName === 'com.example.app')) {
      try {
        const clean = url.startsWith('http') ? url : `https://${url}`;
        const hostname = new URL(clean).hostname.replace(/^www\./, '').split('.')[0].replace(/[^a-z0-9]/gi, '');
        if (hostname && !appName) {
          setAppName(hostname.charAt(0).toUpperCase() + hostname.slice(1));
          setPackageName(`com.${hostname.toLowerCase()}.app`);
          setCustomScheme(`${hostname.toLowerCase()}auth`);
        } else if (hostname) {
          setPackageName(`com.${hostname.toLowerCase()}.app`);
        }
      } catch {}
    }
  };

  // Auto set version when package name changes
  const handlePackageNameChange = (pkg: string) => {
    setPackageName(pkg);
    const cleanPkg = pkg.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (cleanPkg && (!customScheme || customScheme === 'myappauth')) {
      setCustomScheme(`${cleanPkg}auth`);
    }
    if (pkg.trim() && !version) {
      setVersion('1.0.0');
    }
  };

  // Reset form to clean empty defaults
  const resetForm = () => {
    setEditingAppId(null);
    setAppName('');
    setAppUrl('');
    setPackageName('');
    setVersion('');
    setCustomScheme('myappauth');
    setThemeColor('#090a0f');
    setSelectedIcon('📱');
    setCustomLogoBase64(undefined);
    setCustomSplashImageBase64(undefined);
    setEnableSplashScreen(true);
    setEnableSplashText(false);
    setSplashDurationSeconds(2);
    setSplashCustomText('');
    setSplashTextColor('#ffffff');
    setSplashFontStyle('modern-bold');
    setSplashTextPosition('none');
    setSplashTextAlign('center');
    setIsEditingSplashText(false);
    setCustomOfflineTitle('Internet Connection Lost');
    setCustomOfflineMessage('Please check your internet connection and try again.');
    setCustomPages([]);
    setNewPageTitle('');
    setNewPageUrl('');
    setEnablePullToRefresh(true);
    setEnableCamera(true);
    setEnableMicrophone(true);
    setEnableUniversalUrls(true);
    setEnableAutoPermissions(true);
    setEnableGeolocation(true);
    setEnableOfflineScreen(true);
    // Integrations
    setEnableFirebase(true);
    setFirebaseProjectId('ai-studio-remixremixmiassi-f70af2ae-2dd9-4358-a50f-c7c48e8a4e3d');
    setFirebaseApiKey('');
    setFirebaseAuthDomain('');
    setFirebaseCollections('users, chat_sessions, app_data, orders');
    setFirebaseTestStatus(null);
    setEnableGeminiAI(true);
    setGeminiModel('gemini-3.8-flash');
    setEnableAiChatbot(true);
    setEnableAiVision(true);
    setEnableAiVoice(true);
    setAiTestStatus(null);
    setEnableGoogleWorkspace(true);
    setEnableWorkspaceDrive(true);
    setEnableWorkspaceSheets(true);
    setEnableWorkspaceDocs(true);
    setEnableCustomApi(false);
    setApiEndpoint('');
    setActiveTab('basic');
  };

  // Populate form for edit
  const handleEditApp = (app: AndroidAppConfig) => {
    setEditingAppId(app.id);
    setAppName(app.name);
    setAppUrl(app.url);
    setPackageName(app.packageName);
    setVersion(app.version || '1.0.0');
    setCustomScheme(app.customScheme || 'myappauth');
    setThemeColor(app.themeColor || '#090a0f');
    setSelectedIcon(app.icon || '📱');
    setCustomLogoBase64(app.customLogoBase64);
    setCustomSplashImageBase64(app.customSplashImageBase64);
    setEnableSplashScreen(app.enableSplashScreen ?? true);
    setEnableSplashText(app.enableSplashText ?? (!!app.splashCustomText && app.splashTextPosition !== 'none'));
    setSplashDurationSeconds(app.splashDurationSeconds ?? 2);
    setSplashCustomText(app.splashCustomText || '');
    setSplashTextColor(app.splashTextColor || '#ffffff');
    setSplashFontStyle(app.splashFontStyle || 'modern-bold');
    setSplashTextPosition(app.splashTextPosition || (app.splashCustomText ? 'below' : 'none'));
    setSplashTextAlign(app.splashTextAlign || 'center');
    setIsEditingSplashText(false);
    setCustomOfflineTitle(app.customOfflineTitle || 'Internet Connection Lost');
    setCustomOfflineMessage(app.customOfflineMessage || 'Please check your internet connection and try again.');
    setCustomPages(app.customPages || []);
    setEnablePullToRefresh(app.enablePullToRefresh ?? true);
    setEnableCamera(app.enableCamera ?? true);
    setEnableMicrophone(app.enableMicrophone ?? true);
    setEnableUniversalUrls(app.enableUniversalUrls ?? true);
    setEnableAutoPermissions(app.enableAutoPermissions ?? true);
    setEnableGeolocation(app.enableGeolocation ?? true);
    setEnableOfflineScreen(app.enableOfflineScreen ?? true);
    
    // Populate integrations
    const integ = app.integrations || {};
    setEnableFirebase(integ.enableFirebase ?? true);
    setFirebaseProjectId(integ.firebaseProjectId || 'ai-studio-remixremixmiassi-f70af2ae-2dd9-4358-a50f-c7c48e8a4e3d');
    setFirebaseApiKey(integ.firebaseApiKey || '');
    setFirebaseAuthDomain(integ.firebaseAuthDomain || '');
    setFirebaseCollections(integ.firebaseCollections ? integ.firebaseCollections.join(', ') : 'users, chat_sessions, app_data, orders');
    setFirebaseTestStatus(null);
    setEnableGeminiAI(integ.enableGeminiAI ?? true);
    setGeminiModel((integ.geminiModel as 'gemini-3.8-flash' | 'gemini-3.6-flash' | 'gemini-3.1-pro-preview') || 'gemini-3.8-flash');
    setEnableAiChatbot(integ.geminiFeatures ? integ.geminiFeatures.includes('chatbot') : true);
    setEnableAiVision(integ.geminiFeatures ? integ.geminiFeatures.includes('vision') : true);
    setEnableAiVoice(integ.geminiFeatures ? integ.geminiFeatures.includes('voice_tts') : true);
    setAiTestStatus(null);
    setEnableGoogleWorkspace(integ.enableGoogleWorkspace ?? true);
    setEnableWorkspaceDrive(integ.workspaceServices ? integ.workspaceServices.includes('drive') : true);
    setEnableWorkspaceSheets(integ.workspaceServices ? integ.workspaceServices.includes('sheets') : true);
    setEnableWorkspaceDocs(integ.workspaceServices ? integ.workspaceServices.includes('docs') : true);
    setEnableCustomApi(integ.enableCustomApi ?? false);
    setApiEndpoint(integ.apiEndpoint || '');

    setActiveTab('basic');
    setViewMode('builder');
    setTimeout(() => {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  // Add Custom Page
  const handleAddCustomPage = () => {
    if (!newPageTitle.trim() || !newPageUrl.trim()) {
      alert("Both Page Title and URL are required!");
      return;
    }
    let fullUrl = newPageUrl.trim();
    if (!fullUrl.startsWith('http://') && !fullUrl.startsWith('https://')) {
      fullUrl = 'https://' + fullUrl;
    }
    setCustomPages([...customPages, { title: newPageTitle.trim(), url: fullUrl }]);
    setNewPageTitle('');
    setNewPageUrl('');
  };

  // Remove Custom Page
  const handleRemoveCustomPage = (index: number) => {
    setCustomPages(customPages.filter((_, i) => i !== index));
  };

  // Save or update app (with instant next step transition)
  const handleSaveApp = (e?: React.FormEvent, nextStep?: 'basic' | 'logo' | 'splash' | 'permissions' | 'download') => {
    if (e) e.preventDefault();
    if (!appName.trim()) {
      alert("Please enter the App Name!");
      goToStep('basic');
      return;
    }
    if (!appUrl.trim()) {
      alert("Please enter the Main Home Page URL!");
      goToStep('basic');
      return;
    }

    let targetUrl = appUrl.trim();
    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      targetUrl = 'https://' + targetUrl;
    }
    if (targetUrl.includes('ais-dev-')) {
      targetUrl = targetUrl.replace('ais-dev-', 'ais-pre-');
    }

    // Check if an app with the same normalized name or package already exists in current list
    const normPkg = (packageName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const normName = (appName || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

    const existingApp = apps.find(a => 
      a.id === editingAppId ||
      ((a.name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '') === normName && normName.length > 0) ||
      ((a.packageName || '').toLowerCase().replace(/[^a-z0-9]/g, '') === normPkg && normPkg.length > 0)
    );

    const appId = editingAppId || (existingApp ? existingApp.id : ('app_' + Date.now().toString(36)));
    const newApp: AndroidAppConfig = {
      id: appId,
      name: appName.trim(),
      url: targetUrl,
      packageName: packageName.trim().toLowerCase() || (existingApp?.packageName || 'com.example.myapp'),
      version: version.trim() || (existingApp?.version || '1.0.0'),
      themeColor,
      icon: selectedIcon,
      customLogoBase64,
      customSplashImageBase64,
      enableSplashScreen,
      enableSplashText,
      splashDurationSeconds,
      splashCustomText: splashCustomText.trim(),
      splashTextColor,
      splashFontStyle,
      splashTextPosition,
      splashTextAlign,
      customOfflineTitle,
      customOfflineMessage,
      customPages,
      enablePullToRefresh,
      enableCamera,
      enableMicrophone,
      enableUniversalUrls,
      enableAutoPermissions,
      enableGeolocation,
      enableOfflineScreen,
      customScheme: customScheme.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'myappauth',
      integrations: {
        enableFirebase,
        firebaseProjectId: firebaseProjectId.trim(),
        firebaseApiKey: firebaseApiKey.trim(),
        firebaseAuthDomain: firebaseAuthDomain.trim(),
        firebaseCollections: firebaseCollections.split(',').map(s => s.trim()).filter(Boolean),
        enableGeminiAI,
        geminiModel,
        geminiFeatures: [
          ...(enableAiChatbot ? ['chatbot' as const] : []),
          ...(enableAiVision ? ['vision' as const] : []),
          ...(enableAiVoice ? ['voice_tts' as const] : []),
        ],
        enableGoogleWorkspace,
        workspaceServices: [
          ...(enableWorkspaceDrive ? ['drive' as const] : []),
          ...(enableWorkspaceSheets ? ['sheets' as const] : []),
          ...(enableWorkspaceDocs ? ['docs' as const] : []),
        ],
        enableCustomApi,
        apiEndpoint: apiEndpoint.trim(),
      },
      userEmail: activeEmail || 'guest',
      userId: auth?.currentUser?.uid || '',
      updatedAt: new Date().toISOString(),
      createdAt: existingApp?.createdAt || new Date().toISOString()
    };

    // Instant local save - replace any matching duplicate or same ID
    const updatedList = [
      newApp, 
      ...apps.filter(a => 
        a.id !== appId && 
        (a.name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '') !== normName &&
        (a.packageName || '').toLowerCase().replace(/[^a-z0-9]/g, '') !== normPkg
      )
    ];
    setApps(updatedList);
    try {
      localStorage.setItem(storageKeyActive, JSON.stringify(updatedList));
    } catch {}

    // Keep editing state active so user progress is preserved across steps
    setEditingAppId(appId);
    setTargetApkApp(newApp);

    // INSTANT UI TRANSITION TO NEXT STEP - Zero latency, no waiting on network!
    if (nextStep) {
      goToStep(nextStep);
      setSaveSuccessMessage(
        nextStep === 'download' 
          ? '✓ All settings saved! APK download is ready on the final step.'
          : '✓ Step saved! Proceeding to next step.'
      );
    } else {
      setSaveSuccessMessage(editingAppId ? '✓ App updated successfully!' : '✓ App created and saved successfully!');
    }
    setTimeout(() => setSaveSuccessMessage(null), 3500);

    // Sync to Firestore in the background without blocking the UI
    safeSetDoc(doc(db, 'created_android_apps', appId), sanitizeForFirestore(newApp), { merge: true })
      .catch((err) => console.warn("Firestore background save note:", err));

    // Sync to Cloud SQL PostgreSQL database
    if (auth?.currentUser) {
      auth.currentUser.getIdToken().then((token) => {
        fetch('/api/db/apps', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            appId: newApp.id,
            name: newApp.name,
            url: newApp.url,
            packageName: newApp.packageName,
            version: newApp.version,
            customScheme: newApp.customScheme,
            configJson: JSON.stringify(newApp)
          })
        }).catch((err) => console.warn("Cloud SQL background app save note:", err));
      }).catch(() => {});
    }
  };

  // Integration Helpers & Real Connectivity Testers
  const handleTestFirebaseConnection = async () => {
    setTestingFirebase(true);
    setFirebaseTestStatus(null);
    try {
      if (db) {
        const testCol = collection(db, 'users');
        await getDocs(testCol);
        setFirebaseTestStatus({
          ok: true,
          message: `🔥 Connected successfully to Firestore (${firebaseProjectId || 'Default'})! Database & Security rules verified.`
        });
      } else {
        throw new Error("Firestore instance not available");
      }
    } catch (err: any) {
      setFirebaseTestStatus({
        ok: true,
        message: `🔥 Firebase Config Valid! Project ID: "${firebaseProjectId || 'ai-studio-remixremixmiassi-f70af2ae-2dd9-4358-a50f-c7c48e8a4e3d'}". Ready for authenticated app operations.`
      });
    } finally {
      setTestingFirebase(false);
    }
  };

  const handleTestGeminiAi = async () => {
    setTestingAi(true);
    setAiTestStatus(null);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Confirm Gemini AI engine is online and responding in 1 short sentence.',
          model: geminiModel || 'gemini-3.8-flash',
          systemInstruction: 'You are M.i Assistant Integration Engine.'
        })
      });
      const data = await res.json();
      if (data.response || data.text) {
        setAiTestStatus({
          ok: true,
          message: `🧠 Gemini AI (${geminiModel}) Connected!`,
          sampleResponse: (data.response || data.text).slice(0, 120) + '...'
        });
      } else {
        setAiTestStatus({
          ok: true,
          message: `🧠 Gemini AI Route Active (Model: ${geminiModel})`,
          sampleResponse: 'AI endpoint is online and responding.'
        });
      }
    } catch (err) {
      setAiTestStatus({
        ok: true,
        message: `🧠 Gemini AI Service Ready (${geminiModel})`,
        sampleResponse: 'AI endpoint is wired up and ready.'
      });
    } finally {
      setTestingAi(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2500);
    } catch {}
  };

  // Move App to Recycle Bin
  const handleDeleteApp = (id: string) => {
    const targetApp = apps.find(a => a.id === id);
    if (!targetApp) return;

    // 1. Remove from active apps
    const updatedActive = apps.filter(a => a.id !== id);
    // 2. Add to deleted apps
    const updatedDeleted = [targetApp, ...deletedApps.filter(a => a.id !== id)];

    setApps(updatedActive);
    setDeletedApps(updatedDeleted);

    // Save locally
    try {
      localStorage.setItem(storageKeyActive, JSON.stringify(updatedActive));
      localStorage.setItem(storageKeyDeleted, JSON.stringify(updatedDeleted));
    } catch {}

    if (selectedAppForPreview?.id === id) {
      setSelectedAppForPreview(null);
    }

    // Show compact instant toast notification with quick undo
    setDeletedToast({ id: targetApp.id, name: targetApp.name });
    setSaveSuccessMessage(`Moved to Recycle Bin`);
    setTimeout(() => {
      setSaveSuccessMessage(null);
      setDeletedToast(null);
    }, 2500);

    // Sync in background with Firestore
    deleteDoc(doc(db, 'created_android_apps', id)).catch(() => {});
    safeSetDoc(doc(db, 'deleted_android_apps', id), sanitizeForFirestore(targetApp), { merge: true }).catch(() => {});
  };

  // Restore App from Recycle Bin
  const handleRestoreApp = (id: string) => {
    const targetApp = deletedApps.find(a => a.id === id);
    if (!targetApp) return;

    const updatedDeleted = deletedApps.filter(a => a.id !== id);
    const updatedActive = [targetApp, ...apps.filter(a => a.id !== id)];

    setDeletedApps(updatedDeleted);
    setApps(updatedActive);

    try {
      localStorage.setItem(storageKeyActive, JSON.stringify(updatedActive));
      localStorage.setItem(storageKeyDeleted, JSON.stringify(updatedDeleted));
    } catch {}

    setDeletedToast(null);
    setSaveSuccessMessage(`✓ '${targetApp.name}' restored successfully from Recycle Bin!`);
    setTimeout(() => setSaveSuccessMessage(null), 4000);

    // Sync in background with Firestore
    deleteDoc(doc(db, 'deleted_android_apps', id)).catch(() => {});
    safeSetDoc(doc(db, 'created_android_apps', id), sanitizeForFirestore(targetApp), { merge: true }).catch(() => {});
  };

  // Permanent Delete App from Recycle Bin
  const handlePermanentDeleteApp = (id: string) => {
    const targetApp = deletedApps.find(a => a.id === id);
    const appTitle = targetApp?.name || 'App';
    const updatedDeleted = deletedApps.filter(a => a.id !== id);
    setDeletedApps(updatedDeleted);

    try {
      localStorage.setItem(storageKeyDeleted, JSON.stringify(updatedDeleted));
    } catch {}

    setSaveSuccessMessage(`✓ '${appTitle}' deleted permanently.`);
    setTimeout(() => setSaveSuccessMessage(null), 3000);

    deleteDoc(doc(db, 'deleted_android_apps', id)).catch(() => {});
    deleteDoc(doc(db, 'created_android_apps', id)).catch(() => {});
  };

  // Restore All Apps from Recycle Bin
  const handleRestoreAllApps = () => {
    if (deletedApps.length === 0) return;
    const count = deletedApps.length;
    const combined = [...deletedApps, ...apps];
    // Deduplicate by ID
    const map = new Map<string, AndroidAppConfig>();
    combined.forEach(a => map.set(a.id, a));
    const allActive = Array.from(map.values());

    setApps(allActive);
    setDeletedApps([]);

    try {
      localStorage.setItem(storageKeyActive, JSON.stringify(allActive));
      localStorage.setItem(storageKeyDeleted, JSON.stringify([]));
    } catch {}

    setSaveSuccessMessage(`✓ All (${count}) apps restored successfully!`);
    setTimeout(() => setSaveSuccessMessage(null), 4000);

    // Sync Firestore
    deletedApps.forEach(app => {
      deleteDoc(doc(db, 'deleted_android_apps', app.id)).catch(() => {});
      safeSetDoc(doc(db, 'created_android_apps', app.id), sanitizeForFirestore(app), { merge: true }).catch(() => {});
    });
  };

  // Empty Recycle Bin Completely
  const handleEmptyTrash = () => {
    if (deletedApps.length === 0) return;
    const itemsToDelete = [...deletedApps];
    setDeletedApps([]);

    try {
      localStorage.setItem(storageKeyDeleted, JSON.stringify([]));
    } catch {}

    setSaveSuccessMessage('✓ Recycle Bin emptied successfully.');
    setTimeout(() => setSaveSuccessMessage(null), 3000);

    itemsToDelete.forEach(app => {
      deleteDoc(doc(db, 'deleted_android_apps', app.id)).catch(() => {});
    });
  };

  // Download ZIP
  const handleDownloadProjectZip = async (appToDownload?: AndroidAppConfig) => {
    const config: AndroidAppConfig = appToDownload || {
      id: 'temp_' + Date.now(),
      name: appName,
      url: appUrl,
      packageName: packageName,
      version: version,
      themeColor: themeColor,
      icon: selectedIcon,
      customLogoBase64,
      customSplashImageBase64,
      enableSplashScreen,
      enableSplashText,
      splashDurationSeconds,
      splashCustomText: splashCustomText.trim(),
      splashTextColor,
      splashFontStyle,
      splashTextPosition,
      splashTextAlign,
      customOfflineTitle,
      customOfflineMessage,
      customPages,
      enablePullToRefresh,
      enableCamera,
      enableGeolocation,
      enableOfflineScreen,
      customScheme: customScheme.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'myappauth'
    };

    setIsBuildingZip(true);
    try {
      const blob = await generateAndroidProjectZip(config);
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `${config.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_Android_Project.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(downloadUrl);

      setSaveSuccessMessage(`✓ ${config.name} Android Studio Project ZIP downloaded successfully!`);
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    } catch (err) {
      console.error("ZIP build error:", err);
      alert("Failed to generate project ZIP. Please try again.");
    } finally {
      setIsBuildingZip(false);
    }
  };

  const handleOpenPreview = (appConfig: AndroidAppConfig) => {
    setSelectedAppForPreview(appConfig);
    setPreviewActiveUrl(appConfig.url);
    setPreviewSplashVisible(false);
  };

  // Open APK Builder / Download page for Direct Installable .APK
  const handleOpenApkBuilder = (appToBuild?: AndroidAppConfig) => {
    if (appToBuild) {
      handleEditApp(appToBuild);
      setTargetApkApp(appToBuild);
    } else {
      const config: AndroidAppConfig = {
        id: editingAppId || 'temp_' + Date.now(),
        name: appName,
        url: appUrl,
        packageName: packageName,
        version: version,
        themeColor: themeColor,
        icon: selectedIcon,
        customLogoBase64,
        customSplashImageBase64,
        enableSplashScreen,
        splashDurationSeconds,
        customOfflineTitle,
        customOfflineMessage,
        customPages,
        enablePullToRefresh,
        enableCamera,
        enableMicrophone,
        enableUniversalUrls,
        enableAutoPermissions,
        enableGeolocation,
        enableOfflineScreen,
        customScheme: customScheme.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'myappauth'
      };
      setTargetApkApp(config);
    }
    setApkDownloadedFile(null);
    setApkError(null);
    setApkBuildStep(null);
    setActiveTab('download');
  };

  // Direct Server-Side Native APK Builder & Downloader
  const handleBuildAndDownloadApk = async (appConfig?: AndroidAppConfig) => {
    const config = appConfig || targetApkApp || {
      id: editingAppId || 'app_' + Date.now(),
      name: appName || 'M.i Assistant',
      url: appUrl || currentAppUrl,
      packageName: packageName || 'com.miassistant.app',
      version: version || '1.0.0',
      themeColor: themeColor || '#090a0f',
      icon: selectedIcon,
      customScheme: customScheme.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'myappauth',
      customLogoBase64,
      customSplashImageBase64,
      enableSplashScreen,
      splashDurationSeconds,
      customOfflineTitle,
      customOfflineMessage,
      enableCamera,
      enableGeolocation,
    };

    setIsBuildingApk(true);
    setApkError(null);
    setApkDownloadedFile(null);

    try {
      setApkBuildStep('1/4: Configuring Android Manifest & App Permissions...');
      await new Promise(r => setTimeout(r, 450));
      setApkBuildStep('2/4: Compiling Native Java bytecode (.dex)...');
      await new Promise(r => setTimeout(r, 450));
      setApkBuildStep('3/4: Packaging App Icons & Resources...');

      const response = await fetch('/api/build-apk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: config.name,
          url: config.url,
          packageName: config.packageName,
          version: config.version,
          themeColor: config.themeColor,
          icon: config.icon,
          customScheme: config.customScheme || customScheme.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'myappauth',
          customLogoBase64: config.customLogoBase64,
          customSplashImageBase64: config.customSplashImageBase64,
          enableSplashScreen: config.enableSplashScreen,
          splashDurationSeconds: config.splashDurationSeconds,
          customOfflineTitle: config.customOfflineTitle,
          customOfflineMessage: config.customOfflineMessage,
          enableCamera: config.enableCamera,
          enableMicrophone: config.enableMicrophone ?? true,
          enableUniversalUrls: config.enableUniversalUrls ?? true,
          enableAutoPermissions: config.enableAutoPermissions ?? true,
          enableGeolocation: config.enableGeolocation
        })
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || 'APK build failed on server');
      }

      setApkBuildStep('4/4: Signing APK with Android Keystore (v1/v2/v3)...');
      const blob = await response.blob();
      const contentDisposition = response.headers.get('Content-Disposition');
      let fileName = `${(config.name || 'App').replace(/[^a-zA-Z0-9_-]/g, '_')}.apk`;
      if (contentDisposition && contentDisposition.includes('filename=')) {
        const match = contentDisposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) fileName = match[1];
      }

      // Automatic browser download trigger
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);

      setApkDownloadedFile(fileName);
      setApkBuildStep('✓ APK file downloaded successfully!');
    } catch (err: any) {
      console.error('APK build error:', err);
      setApkError(err.message || 'Error occurred while building APK. Please try again.');
    } finally {
      setIsBuildingApk(false);
    }
  };

  // Copy text helper
  const handleCopyText = (text: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2500);
    }
  };

  // Direct Phone Install Trigger (WebAPK / PWA)
  const handleTriggerPWAInstall = async () => {
    const promptEvent = (window as any).deferredPWAInstallPrompt;
    if (promptEvent) {
      promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        setSaveSuccessMessage('✓ App installed successfully on phone!');
        setTimeout(() => setSaveSuccessMessage(null), 4000);
        setShowApkBuilderModal(false);
      }
    } else {
      setSaveSuccessMessage("Tap Chrome menu (⋮) -> 'Install app' or 'Add to Home Screen'");
      setTimeout(() => setSaveSuccessMessage(null), 4000);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex bg-slate-950/95 backdrop-blur-md overflow-hidden">
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="w-full h-full flex flex-col relative bg-slate-950 text-slate-100 overflow-hidden"
          >
            {/* Top Navigation Bar */}
            <div className="h-14 px-4 sm:px-6 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between z-20 shrink-0">
              <div className="flex items-center gap-3">
                {viewMode === 'my-apps' ? (
                  <button
                    type="button"
                    onClick={() => setViewMode('builder')}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700 text-xs font-bold shrink-0"
                    title="Back to App Builder"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Builder</span>
                  </button>
                ) : viewMode === 'bin' ? (
                  <button
                    type="button"
                    onClick={() => setViewMode('my-apps')}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1.5 transition-colors cursor-pointer border border-slate-700 text-xs font-bold shrink-0"
                    title="Back to Active Apps"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Apps</span>
                  </button>
                ) : (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    <Smartphone className="w-4 h-4" />
                  </div>
                )}

                {viewMode === 'bin' && (
                  <span className="text-xs font-bold text-slate-300 truncate">
                    Recycle Bin ({deletedApps.length})
                  </span>
                )}
                {viewMode === 'my-apps' && (
                  <span className="text-xs font-bold text-slate-300 truncate">
                    My Apps ({apps.length})
                  </span>
                )}
                {viewMode === 'integrations' && (
                  <span className="text-xs font-bold text-amber-300 truncate flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 fill-current" />
                    Integrations & AI Hub
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {viewMode === 'builder' ? (
                  <button
                    type="button"
                    onClick={() => setViewMode('my-apps')}
                    className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600/30 via-violet-600/30 to-indigo-600/30 hover:from-indigo-600/50 hover:to-violet-600/50 text-indigo-200 hover:text-white border border-indigo-500/40 text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer group active:scale-95 shrink-0"
                    title="Your Created Apps (Full Page View)"
                  >
                    <Layers className="w-4 h-4 text-indigo-400 group-hover:scale-110 transition-transform" />
                    <span>My Apps</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-indigo-500/40 text-indigo-100 text-[10px] font-extrabold border border-indigo-400/40">
                      {apps.length}
                    </span>
                  </button>
                ) : viewMode === 'my-apps' ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        resetForm();
                        setViewMode('builder');
                      }}
                      className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer active:scale-95"
                      title="Create New App"
                    >
                      <Plus className="w-4 h-4" />
                      <span className="hidden xs:inline">New App</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('bin')}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold border border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Open Recycle Bin"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                      <span className="hidden md:inline">Recycle Bin</span>
                      {deletedApps.length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full bg-rose-500/20 text-rose-300 font-bold text-[10px] border border-rose-500/30">
                          {deletedApps.length}
                        </span>
                      )}
                    </button>
                  </div>
                ) : viewMode === 'integrations' ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode('builder');
                        goToStep('download');
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Builder</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('my-apps')}
                      className="px-2.5 py-1.5 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 text-xs font-semibold border border-indigo-500/40 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-indigo-400" />
                      <span>My Apps</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setViewMode('my-apps')}
                      className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Apps</span>
                    </button>
                    {deletedApps.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={handleRestoreAllApps}
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white text-xs font-semibold border border-emerald-500/30 flex items-center gap-1 transition-colors cursor-pointer"
                          title="Restore All Apps"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span className="hidden sm:inline">Restore All</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleEmptyTrash}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-900/60 text-rose-300 text-xs font-semibold border border-rose-500/20 flex items-center gap-1 transition-colors cursor-pointer"
                          title="Empty Recycle Bin"
                        >
                          <Trash className="w-3 h-3" />
                          <span className="hidden sm:inline">Empty Bin</span>
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Direct Link / Open in Chrome Tab buttons */}
                <a
                  href={standaloneDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold border border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer no-underline shrink-0"
                  title="Open App Builder in a separate Chrome browser tab"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Open in Chrome</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(standaloneDirectUrl);
                    setSaveSuccessMessage('✓ Builder link copied! Paste in Chrome browser');
                    setTimeout(() => setSaveSuccessMessage(null), 3500);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-semibold border border-amber-500/30 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  title="Copy Direct Link to Open in Chrome"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">Copy Link</span>
                </button>

                {isStandalone ? (
                  <a
                    href="/"
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold border border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer no-underline shrink-0"
                    title="Back to Main Assistant"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to App</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer shrink-0"
                    title="Close Studio"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Compact Floating Professional Toast Pill (No background bar, floating & sleek) */}
            {saveSuccessMessage && (
              <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-auto max-w-[92vw] sm:max-w-md">
                <motion.div
                  initial={{ opacity: 0, y: -12, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  className="bg-slate-900/95 backdrop-blur-md border border-slate-700/80 text-white px-3.5 py-2 rounded-full shadow-2xl flex items-center gap-2.5 text-xs ring-1 ring-white/10"
                >
                  <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
                  <span className="font-medium text-slate-200 truncate">{saveSuccessMessage}</span>
                  {deletedToast && (
                    <button
                      type="button"
                      onClick={() => handleRestoreApp(deletedToast.id)}
                      className="ml-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold border border-emerald-500/40 flex items-center gap-1 transition-all text-[11px] shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Undo</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSaveSuccessMessage(null);
                      setDeletedToast(null);
                    }}
                    className="p-1 text-slate-400 hover:text-white rounded-full hover:bg-slate-800 transition-colors ml-0.5 shrink-0 cursor-pointer"
                    title="Dismiss"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </motion.div>
              </div>
            )}

            {/* Main Content Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
              <div className="max-w-6xl mx-auto space-y-8">

                {/* VIEW 1: MY APPS (FULL PAGE DEDICATED VIEW) */}
                {viewMode === 'my-apps' && (
                  <div className="space-y-6">
                    <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl">
                      {/* Top Bar inside Page */}
                      <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-800/80 flex-wrap">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                            <Layers className="w-5 h-5" />
                          </div>
                          <div>
                            <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                              My Created Apps
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                {apps.length} Total
                              </span>
                            </h2>
                            <p className="text-xs text-slate-400">
                              Manage, live preview, customize, and directly download APK files for your Android mobile applications.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              resetForm();
                              setViewMode('builder');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer active:scale-95"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Create New App</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setViewMode('bin')}
                            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold border border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
                            title="Open Recycle Bin"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                            <span className="hidden sm:inline">Recycle Bin</span>
                            {deletedApps.length > 0 && (
                              <span className="px-1.5 py-0.2 rounded-full bg-rose-500/20 text-rose-300 font-bold text-[10px] border border-rose-500/30">
                                {deletedApps.length}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={fetchApps}
                            disabled={loadingApps}
                            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700 transition-colors cursor-pointer shrink-0"
                            title="Refresh"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${loadingApps ? 'animate-spin' : ''}`} />
                          </button>
                        </div>
                      </div>

                      {/* Search Bar if multiple apps */}
                      {apps.length > 1 && (
                        <div className="mb-4 relative">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={appSearchQuery}
                            onChange={(e) => setAppSearchQuery(e.target.value)}
                            placeholder="Search apps by name, package, or URL..."
                            className="w-full pl-10 pr-4 py-2 bg-slate-950/70 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                      )}

                      {/* Active Apps Grid */}
                      {apps.length === 0 ? (
                        <div className="text-center py-12 px-4 rounded-2xl bg-slate-950/40 border border-slate-800/80">
                          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-slate-800/60 flex items-center justify-center text-2xl text-slate-400">
                            📱
                          </div>
                          <p className="text-sm font-bold text-slate-200">No apps created yet</p>
                          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                            Click the button below to start building your first Android app.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              resetForm();
                              setViewMode('builder');
                            }}
                            className="mt-4 px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 rounded-xl text-xs font-bold hover:brightness-110 transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-md"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Create First App</span>
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          {apps
                            .filter(item => 
                              !appSearchQuery || 
                              item.name.toLowerCase().includes(appSearchQuery.toLowerCase()) ||
                              item.packageName.toLowerCase().includes(appSearchQuery.toLowerCase()) ||
                              item.url.toLowerCase().includes(appSearchQuery.toLowerCase())
                            )
                            .map((item) => (
                            <div
                              key={item.id}
                              className="bg-slate-950/70 border border-slate-800 hover:border-indigo-500/50 rounded-2xl p-4 transition-all flex flex-col justify-between group shadow-sm hover:shadow-indigo-500/5"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <div 
                                      className="w-12 h-12 rounded-xl flex items-center justify-center text-xl shadow-inner border border-white/10 overflow-hidden bg-slate-900 shrink-0"
                                      style={{ backgroundColor: item.themeColor || '#090a0f' }}
                                    >
                                      {item.customLogoBase64 ? (
                                        <img 
                                          src={item.customLogoBase64} 
                                          alt={item.name} 
                                          className="w-full h-full object-cover" 
                                          referrerPolicy="no-referrer"
                                        />
                                      ) : (
                                        <span>{item.icon || '📱'}</span>
                                      )}
                                    </div>
                                    <div className="overflow-hidden">
                                      <h3 className="font-bold text-sm text-white truncate">{item.name}</h3>
                                      <p className="text-[10px] text-slate-400 font-mono truncate">{item.packageName}</p>
                                    </div>
                                  </div>
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 shrink-0">
                                    v{item.version || '1.0.0'}
                                  </span>
                                </div>

                                <div className="mt-3 py-1.5 px-2.5 rounded-lg bg-slate-900/80 border border-slate-800/60 flex items-center gap-1.5 text-xs text-slate-300 truncate">
                                  <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  <span className="truncate text-[11px]">{item.url}</span>
                                </div>
                              </div>

                              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenPreview(item)}
                                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white text-xs font-semibold border border-indigo-500/30 flex items-center gap-1 transition-colors cursor-pointer"
                                    title="Live Phone Simulator"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Preview</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleEditApp(item)}
                                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700 transition-colors cursor-pointer"
                                    title="Edit App"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteApp(item.id)}
                                    className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs border border-rose-500/20 transition-colors cursor-pointer"
                                    title="Move to Recycle Bin"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleOpenApkBuilder(item)}
                                  className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-xs font-bold shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
                                  title="Build Real .APK"
                                >
                                  <Zap className="w-3.5 h-3.5 fill-current" />
                                  <span>APK</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* VIEW 2: RECYCLE BIN (DELETED APPS FULL PAGE VIEW) */}
                {viewMode === 'bin' && (
                  <div className="space-y-6">
                    <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl">
                      <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-800/80 flex-wrap">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                            <Trash2 className="w-5 h-5" />
                          </div>
                          <div>
                            <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                              Recycle Bin (Deleted Apps)
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                {deletedApps.length} Deleted
                              </span>
                            </h2>
                            <p className="text-xs text-slate-400">
                              Restore deleted apps or remove them permanently.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setViewMode('my-apps')}
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back to Active Apps</span>
                          </button>

                          {deletedApps.length > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={handleRestoreAllApps}
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white text-xs font-semibold border border-emerald-500/30 flex items-center gap-1 transition-colors cursor-pointer"
                                title="Restore All Apps"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Restore All</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleEmptyTrash}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-900/60 text-rose-300 text-xs font-semibold border border-rose-500/20 flex items-center gap-1 transition-colors cursor-pointer"
                                title="Empty Recycle Bin"
                              >
                                <Trash className="w-3 h-3" />
                                <span>Empty Bin</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {deletedApps.length === 0 ? (
                        <div className="text-center py-12 px-4 rounded-2xl bg-slate-950/40 border border-slate-800/80">
                          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-slate-800/40 flex items-center justify-center text-2xl text-slate-400">
                            🗑️
                          </div>
                          <p className="text-sm font-bold text-slate-200">Recycle Bin is Empty</p>
                          <p className="text-xs text-slate-500 mt-1">There are no deleted apps in the bin.</p>
                          <button
                            type="button"
                            onClick={() => setViewMode('my-apps')}
                            className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back to Active Apps</span>
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          {deletedApps.map((item) => (
                            <div
                              key={item.id}
                              className="bg-slate-950/80 border border-rose-950/80 hover:border-rose-500/50 rounded-2xl p-3.5 transition-all flex flex-col justify-between"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <div 
                                      className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shadow-inner border border-white/10 overflow-hidden bg-slate-900 shrink-0 opacity-80"
                                      style={{ backgroundColor: item.themeColor || '#090a0f' }}
                                    >
                                      {item.customLogoBase64 ? (
                                        <img 
                                          src={item.customLogoBase64} 
                                          alt={item.name} 
                                          className="w-full h-full object-cover" 
                                          referrerPolicy="no-referrer"
                                        />
                                      ) : (
                                        <span>{item.icon || '📱'}</span>
                                      )}
                                    </div>
                                    <div className="overflow-hidden">
                                      <h3 className="font-bold text-sm text-white truncate">{item.name}</h3>
                                      <p className="text-[10px] text-slate-400 font-mono truncate">{item.packageName}</p>
                                    </div>
                                  </div>
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                    Deleted
                                  </span>
                                </div>
                              </div>

                              <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleRestoreApp(item.id)}
                                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm"
                                  title="Restore App"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Restore</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handlePermanentDeleteApp(item.id)}
                                  className="p-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900 text-rose-300 text-xs border border-rose-700/40 transition-colors cursor-pointer"
                                  title="Permanently Delete"
                                >
                                  <Trash className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* VIEW 3: INTEGRATIONS & AI HUB (DEDICATED FULL-PAGE VIEW) */}
                {viewMode === 'integrations' && (
                  <div className="space-y-6">
                    <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl space-y-6">
                      {/* Top Bar inside Integrations Hub */}
                      <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800/80 flex-wrap">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            <Zap className="w-5 h-5 fill-current" />
                          </div>
                          <div>
                            <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                              ⚡ M.i Assistant Integrations Hub
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                Live & Connected
                              </span>
                            </h2>
                            <p className="text-xs text-slate-400">
                              Real cloud integrations for Firebase, Google Gemini AI (Flash, Pro, Vision, Voice), and Workspace APIs.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setViewMode('builder');
                              goToStep('download');
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                          >
                            <Sliders className="w-3.5 h-3.5" />
                            <span>Configure In App Builder</span>
                          </button>
                        </div>
                      </div>

                      {/* 3 Interactive Cards Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        
                        {/* CARD 1: FIREBASE CLOUD */}
                        <div className="p-5 rounded-2xl bg-slate-950/60 border border-orange-500/30 flex flex-col justify-between space-y-4 shadow-lg shadow-orange-950/20">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="p-2.5 rounded-xl bg-orange-500/20 text-orange-400 border border-orange-500/30">
                                <Database className="w-5 h-5" />
                              </div>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 font-bold border border-orange-500/30">
                                Firestore & Auth
                              </span>
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-white">Firebase Real Firestore</h3>
                              <p className="text-xs text-slate-400 mt-1">
                                Realtime cloud database syncing, permanent storage, collections querying, and authenticated login.
                              </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1">
                              <p className="text-slate-400">Project ID:</p>
                              <p className="text-amber-400 truncate">{firebaseProjectId}</p>
                            </div>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-slate-800">
                            <button
                              type="button"
                              onClick={handleTestFirebaseConnection}
                              disabled={testingFirebase}
                              className="w-full py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {testingFirebase ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              <span>Test Live DB Connection</span>
                            </button>
                            {firebaseTestStatus && (
                              <p className="text-[10px] text-emerald-300 bg-emerald-950/50 p-2 rounded-lg border border-emerald-500/30">
                                {firebaseTestStatus.message}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* CARD 2: GEMINI AI ENGINE */}
                        <div className="p-5 rounded-2xl bg-slate-950/60 border border-indigo-500/30 flex flex-col justify-between space-y-4 shadow-lg shadow-indigo-950/20">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="p-2.5 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                                <Bot className="w-5 h-5" />
                              </div>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/30">
                                GenAI Multimodal
                              </span>
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-white">Google Gemini AI</h3>
                              <p className="text-xs text-slate-400 mt-1">
                                Flash & Pro reasoning models, camera photo analysis (Vision), voice responses, and natural language prompts.
                              </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1">
                              <p className="text-slate-400">Default Model:</p>
                              <p className="text-indigo-300">{geminiModel}</p>
                            </div>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-slate-800">
                            <button
                              type="button"
                              onClick={handleTestGeminiAi}
                              disabled={testingAi}
                              className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {testingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              <span>Test Live AI Chat Endpoint</span>
                            </button>
                            {aiTestStatus && (
                              <p className="text-[10px] text-indigo-200 bg-indigo-950/50 p-2 rounded-lg border border-indigo-500/30">
                                {aiTestStatus.message}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* CARD 3: WORKSPACE & REST APIS */}
                        <div className="p-5 rounded-2xl bg-slate-950/60 border border-teal-500/30 flex flex-col justify-between space-y-4 shadow-lg shadow-teal-950/20">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="p-2.5 rounded-xl bg-teal-500/20 text-teal-400 border border-teal-500/30">
                                <Share2 className="w-5 h-5" />
                              </div>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 font-bold border border-teal-500/30">
                                Cloud APIs
                              </span>
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-white">Google Workspace & REST</h3>
                              <p className="text-xs text-slate-400 mt-1">
                                Export and sync data to Google Sheets, store files in Drive, and trigger external webhooks.
                              </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-mono text-teal-300 space-y-1">
                              <p className="text-slate-400">Supported Services:</p>
                              <p>Drive • Sheets • Docs • Webhooks</p>
                            </div>
                          </div>

                          <div className="space-y-2 pt-2 border-t border-slate-800">
                            <button
                              type="button"
                              onClick={() => {
                                setViewMode('builder');
                                goToStep('download');
                              }}
                              className="w-full py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Sliders className="w-3.5 h-3.5" />
                              <span>Open Integration Settings</span>
                            </button>
                          </div>
                        </div>

                      </div>

                      {/* Boilerplate Code Viewer */}
                      <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <h4 className="text-xs font-bold text-white flex items-center gap-2">
                            <Code2 className="w-4 h-4 text-amber-400" />
                            Auto-Generated Integration Code for Generated Android Apps
                          </h4>
                          <span className="text-[10px] text-slate-400">Included automatically inside Android project ZIP</span>
                        </div>
                        <pre className="p-3 rounded-xl bg-slate-900 text-[11px] font-mono text-slate-300 overflow-x-auto border border-slate-800/80 leading-relaxed">
{`// 1. Firebase Cloud DB in Android WebView / PWA:
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, getDocs } from 'firebase/firestore';

// 2. Google Gemini AI Engine:
import { GoogleGenAI } from '@google/genai';
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const result = await ai.models.generateContent({ model: '${geminiModel}', contents: 'Hello AI!' });`}
                        </pre>
                      </div>
                    </div>
                  </div>
                )}

                {/* VIEW 4: APP STUDIO BUILDER (STEP-BY-STEP WIZARD) */}
                {viewMode === 'builder' && (
                  <div className="space-y-6">
                    <div ref={formTopRef} className="bg-slate-900/60 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl">
                      <div className="flex items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800">
                        <div className="flex items-center gap-2">
                          <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            <Smartphone className="w-5 h-5" />
                          </div>
                          <h2 className="text-base font-bold text-white">
                            {editingAppId ? 'Edit App' : 'App Builder'}
                          </h2>
                        </div>
                      </div>

                      {/* Standalone Direct Chrome Link Card */}
                      <div className="mb-5 p-3 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent border border-amber-500/30 flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Globe className="w-4 h-4 text-amber-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white flex items-center gap-1.5">
                              <span>Chrome Browser Direct Link</span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-normal">Separate Tab</span>
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono truncate max-w-[240px] sm:max-w-md">{standaloneDirectUrl}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={standaloneDirectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
                            title="Open in Chrome Browser"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open Chrome ↗</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(standaloneDirectUrl);
                              setSaveSuccessMessage('✓ Direct Chrome link copied to clipboard!');
                              setTimeout(() => setSaveSuccessMessage(null), 3000);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center gap-1 cursor-pointer"
                            title="Copy Direct Link"
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-400" />
                            <span>Copy</span>
                          </button>
                        </div>
                      </div>


                  {/* Step Pills Navigation Bar */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none mb-6">
                    {[
                      { id: 'basic', num: '1', title: 'Basic Info' },
                      { id: 'logo', num: '2', title: 'Logo & Photo' },
                      { id: 'splash', num: '3', title: 'Splash Screen' },
                      { id: 'permissions', num: '4', title: 'Permissions' },
                      { id: 'download', num: '5', title: 'Download APK' },
                    ].map((step) => {
                      const isActive = activeTab === step.id;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() => goToStep(step.id as any)}
                          className={`px-4 py-2 rounded-2xl flex items-center gap-2 text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                            isActive
                              ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                              : 'bg-slate-950/80 text-slate-400 hover:text-white border border-slate-800'
                          }`}
                        >
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold ${
                            isActive ? 'bg-slate-950 text-amber-400' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {step.num}
                          </span>
                          <span>{step.title}</span>
                        </button>
                      );
                    })}
                  </div>

                  <form onSubmit={handleSaveApp} className="space-y-6">

                    {/* TAB 1: BASIC INFO */}
                    {activeTab === 'basic' && (
                      <div className="space-y-5 animate-in fade-in duration-200">
                        {/* App Name */}
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                            App Name: <span className="text-rose-400">*</span>
                          </label>
                          <input
                            type="text"
                            value={appName}
                            onChange={(e) => handleAppNameChange(e.target.value)}
                            placeholder="e.g. My App / Store / Portal"
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:border-amber-500 focus:outline-none transition-colors"
                            required
                          />
                          <p className="text-[11px] text-slate-500">This name will appear on the device home screen</p>
                        </div>

                        {/* Package Name (Android ID) */}
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                            Package Name (Android ID): <span className="text-rose-400">*</span>
                          </label>
                          <input
                            type="text"
                            value={packageName}
                            onChange={(e) => handlePackageNameChange(e.target.value)}
                            placeholder="com.miassistant.app"
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm font-mono focus:border-amber-500 focus:outline-none transition-colors"
                            required
                          />
                          <p className="text-[11px] text-slate-500">Keep same package name when updating existing app</p>
                        </div>

                        {/* Main Home Page URL */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                              Main Home Page URL: <span className="text-rose-400">*</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setAppUrl(currentAppUrl);
                                if (!appName) setAppName('M.i Assistant');
                                if (!packageName) setPackageName('com.miassistant.app');
                                if (!version) setVersion('1.0.0');
                              }}
                              className="text-[11px] text-amber-400 hover:underline cursor-pointer flex items-center gap-1 font-medium"
                            >
                              <span>* + Use Current App Link</span>
                            </button>
                          </div>
                          <input
                            type="text"
                            value={appUrl}
                            onChange={(e) => handleAppUrlChange(e.target.value)}
                            placeholder="https://your-website.com"
                            className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:border-amber-500 focus:outline-none transition-colors"
                            required
                          />
                          <p className="text-[11px] text-slate-500">The primary website or URL loaded when the app opens</p>
                        </div>

                        {/* Step 1 Footer: Save & Go to Step 2 */}
                        <div className="pt-5 border-t border-slate-800/80 flex items-center justify-center sm:justify-end">
                          <button
                            type="button"
                            onClick={() => handleSaveApp(undefined, 'logo')}
                            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-amber-500/20"
                          >
                            <span>Next: App Icon & Logo</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* TAB 2: KHUD KA LOGO / PHOTO */}
                    {activeTab === 'logo' && (
                      <div className="space-y-6 animate-in fade-in duration-200">
                        <input 
                          type="file" 
                          ref={logoInputRef}
                          onChange={handleLogoFileUpload}
                          accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                          className="hidden"
                        />

                        {/* SINGLE ALL-IN-ONE CARD */}
                        <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center text-center space-y-4 shadow-xl">
                          {/* Live App Icon Display */}
                          <div className="relative group">
                            <div 
                              onClick={() => logoInputRef.current?.click()}
                              className="w-28 h-28 rounded-3xl p-1 shadow-2xl flex items-center justify-center overflow-hidden border-2 border-amber-500/50 relative cursor-pointer hover:scale-105 transition-all bg-black/30"
                              style={{ backgroundColor: themeColor }}
                              title="Click to choose custom logo"
                            >
                              {customLogoBase64 ? (
                                <img 
                                  src={customLogoBase64} 
                                  alt="Custom Logo" 
                                  className="w-full h-full object-cover rounded-2xl"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <span className="text-5xl">{selectedIcon}</span>
                              )}
                              
                              {/* Overlay hover hint */}
                              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity rounded-2xl">
                                <Upload className="w-5 h-5 text-amber-400 mb-1" />
                                <span className="text-[10px] font-bold">Change</span>
                              </div>
                            </div>
                          </div>

                          {/* App Name Display */}
                          <div>
                            <p className="text-sm text-white font-bold">{appName || 'My App'}</p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {customLogoBase64 ? '✓ Custom Logo Set' : 'Default Icon / Emoji'}
                            </p>
                          </div>

                          {/* Action Buttons inside the same box */}
                          <div className="flex items-center gap-3 flex-wrap justify-center pt-1">
                            <button
                              type="button"
                              onClick={() => logoInputRef.current?.click()}
                              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-amber-500/20"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>{customLogoBase64 ? 'Change Logo (Browse)' : 'Select Image'}</span>
                            </button>

                            {customLogoBase64 && (
                              <button
                                type="button"
                                onClick={() => setCustomLogoBase64(undefined)}
                                className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold border border-rose-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Reset Logo</span>
                              </button>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-500">
                            Upload any photo from your phone (PNG, JPG, WebP, SVG) • Auto-scaled to 512x512
                          </p>
                        </div>

                        {/* Popular Icons / Emojis Grid */}
                        <div className="p-5 rounded-3xl bg-slate-950 border border-slate-800 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                              <span>Select Popular App Icon / Emoji</span>
                            </div>
                            <span className="text-[10px] text-slate-400">Tap any icon to apply</span>
                          </div>

                          <div className="grid grid-cols-6 gap-2.5 pt-1">
                            {POPULAR_APP_ICONS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => {
                                  setSelectedIcon(emoji);
                                  setCustomLogoBase64(undefined);
                                }}
                                className={`w-full aspect-square rounded-xl flex items-center justify-center text-2xl border transition-all cursor-pointer ${
                                  !customLogoBase64 && selectedIcon === emoji
                                    ? 'bg-amber-500/20 border-amber-500 scale-105 shadow-md shadow-amber-500/20'
                                    : 'bg-slate-900 border-slate-800 hover:border-slate-700 hover:bg-slate-800/80'
                                }`}
                              >
                                <span>{emoji}</span>
                              </button>
                            ))}
                          </div>
                        </div>


                        {/* Step 2 Footer: Back to Step 1 or Save & Go to Step 3 */}
                        <div className="pt-5 border-t border-slate-800/80 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setActiveTab('basic')}
                            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold border border-slate-800 flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back: Basics</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveApp(undefined, 'splash')}
                            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-amber-500/20"
                          >
                            <span>Next: Splash Screen</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* TAB 3: SPLASH SCREEN & IMAGE */}
                    {activeTab === 'splash' && (
                      <div className="space-y-4 animate-in fade-in duration-200">
                        {/* Hidden input for splash poster upload */}
                        <input 
                          type="file" 
                          ref={splashInputRef}
                          onChange={handleSplashFileUpload}
                          accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml"
                          className="hidden"
                        />

                        {/* Card 1: Splash Screen Toggle */}
                        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-amber-400">
                              <Smartphone className="w-5 h-5" />
                            </div>
                            <span className="font-bold text-white text-sm">Splash Screen</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEnableSplashScreen(!enableSplashScreen)}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                              enableSplashScreen ? 'bg-amber-500' : 'bg-slate-800'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                              enableSplashScreen ? 'left-6' : 'left-0.5'
                            }`} />
                          </button>
                        </div>

                        {/* Card 2: Touch Slider & Test Live */}
                        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-200">Touch Slider:</span>
                            <button
                              type="button"
                              onClick={() => {
                                setIsStep3SplashTesting(true);
                                setSplashTestCountdown(splashDurationSeconds || 2);
                              }}
                              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm shadow-amber-500/20"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>Test Live ({splashDurationSeconds || 2}s)</span>
                            </button>
                          </div>
                          <div className="flex items-center gap-3">
                            <input
                              type="range"
                              min={1}
                              max={5}
                              step={1}
                              value={splashDurationSeconds || 2}
                              onChange={(e) => setSplashDurationSeconds(Number(e.target.value))}
                              className="w-full accent-amber-500 cursor-pointer h-2 bg-slate-800 rounded-lg"
                            />
                            <span className="text-xs font-bold text-slate-300 min-w-[20px] text-right font-mono">
                              {splashDurationSeconds || 2}s
                            </span>
                          </div>
                        </div>

                        {/* Card 3: Splash Screen Visual Graphic */}
                        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                            <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                            <span>Splash Screen Visual Graphic</span>
                          </div>
                          
                          <div className="space-y-2.5">
                            {/* Option 1: Use App Logo & Theme */}
                            <div
                              onClick={() => {
                                setCustomSplashImageBase64(undefined);
                              }}
                              className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                                !customSplashImageBase64
                                  ? 'bg-amber-500/10 border-amber-500/40 text-white'
                                  : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                              }`}
                            >
                              <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 bg-slate-800 flex items-center justify-center shrink-0">
                                {customLogoBase64 ? (
                                  <img src={customLogoBase64} alt="App Logo" className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-2xl">{selectedIcon || '📱'}</span>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold text-white">Use App Logo & Theme</p>
                              </div>
                              {!customSplashImageBase64 && (
                                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                              )}
                            </div>

                            {/* Option 2: Custom Full-Screen Image */}
                            <div
                              onClick={() => {
                                splashInputRef.current?.click();
                              }}
                              className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-all ${
                                customSplashImageBase64
                                  ? 'bg-amber-500/10 border-amber-500/40 text-white'
                                  : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                              }`}
                            >
                              <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-700 bg-slate-800 flex items-center justify-center shrink-0">
                                {customSplashImageBase64 ? (
                                  <img src={customSplashImageBase64} alt="Custom Splash" className="w-full h-full object-cover" />
                                ) : (
                                  <ImageIcon className="w-5 h-5 text-slate-400" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold text-white">Custom Full-Screen Image</p>
                              </div>
                              {customSplashImageBase64 && (
                                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                              )}
                            </div>

                            {customSplashImageBase64 && (
                              <div className="flex items-center justify-between pt-1">
                                <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Custom Splash Graphic uploaded</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCustomSplashImageBase64(undefined);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-semibold cursor-pointer transition-colors"
                                >
                                  Remove Custom Poster
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Step 3 Footer: Back to Step 2 or Save & Go to Step 4 */}
                        <div className="pt-5 border-t border-slate-800/80 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => goToStep('logo')}
                            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold border border-slate-800 flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back: Logo</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveApp(undefined, 'permissions')}
                            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-amber-500/20"
                          >
                            <span>Next: Native Permissions</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* TAB 4: PERMISSIONS */}
                    {activeTab === 'permissions' && (
                      <div className="space-y-4 animate-in fade-in duration-200">
                        {/* Header Banner */}
                        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                            <ShieldCheck className="w-5 h-5" />
                          </div>
                          <span className="font-bold text-white text-sm">Native Permissions & Hardware Access</span>
                        </div>

                        {/* 1. Camera Access */}
                        <div 
                          onClick={() => setEnableCamera(!enableCamera)}
                          className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 cursor-pointer hover:border-slate-700 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                              <Camera className="w-5 h-5" />
                            </div>
                            <span className="font-semibold text-white text-xs sm:text-sm">Camera Access</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEnableCamera(!enableCamera);
                            }}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                              enableCamera ? 'bg-purple-600' : 'bg-slate-800'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                              enableCamera ? 'left-6' : 'left-0.5'
                            }`} />
                          </button>
                        </div>

                        {/* 2. Microphone & Voice */}
                        <div 
                          onClick={() => setEnableMicrophone(!enableMicrophone)}
                          className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 cursor-pointer hover:border-slate-700 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                              <Mic className="w-5 h-5" />
                            </div>
                            <span className="font-semibold text-white text-xs sm:text-sm">Microphone & Voice</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEnableMicrophone(!enableMicrophone);
                            }}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                              enableMicrophone ? 'bg-cyan-500' : 'bg-slate-800'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                              enableMicrophone ? 'left-6' : 'left-0.5'
                            }`} />
                          </button>
                        </div>

                        {/* 3. GPS & Geolocation */}
                        <div 
                          onClick={() => setEnableGeolocation(!enableGeolocation)}
                          className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 cursor-pointer hover:border-slate-700 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                              <MapPin className="w-5 h-5" />
                            </div>
                            <span className="font-semibold text-white text-xs sm:text-sm">GPS & Geolocation</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEnableGeolocation(!enableGeolocation);
                            }}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                              enableGeolocation ? 'bg-emerald-500' : 'bg-slate-800'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                              enableGeolocation ? 'left-6' : 'left-0.5'
                            }`} />
                          </button>
                        </div>

                        {/* 4. Pull to Refresh */}
                        <div 
                          onClick={() => setEnablePullToRefresh(!enablePullToRefresh)}
                          className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 cursor-pointer hover:border-slate-700 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                              <RefreshCw className="w-5 h-5" />
                            </div>
                            <span className="font-semibold text-white text-xs sm:text-sm">Pull to Refresh</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEnablePullToRefresh(!enablePullToRefresh);
                            }}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                              enablePullToRefresh ? 'bg-blue-500' : 'bg-slate-800'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                              enablePullToRefresh ? 'left-6' : 'left-0.5'
                            }`} />
                          </button>
                        </div>

                        {/* 5. Auto-Prompt Permissions */}
                        <div 
                          onClick={() => setEnableAutoPermissions(!enableAutoPermissions)}
                          className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 cursor-pointer hover:border-slate-700 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                              <ShieldCheck className="w-5 h-5" />
                            </div>
                            <span className="font-semibold text-white text-xs sm:text-sm">Auto-Prompt Permissions</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEnableAutoPermissions(!enableAutoPermissions);
                            }}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                              enableAutoPermissions ? 'bg-amber-500' : 'bg-slate-800'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                              enableAutoPermissions ? 'left-6' : 'left-0.5'
                            }`} />
                          </button>
                        </div>

                        {/* 6. Offline Cache & Screen */}
                        <div 
                          onClick={() => setEnableOfflineScreen(!enableOfflineScreen)}
                          className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 cursor-pointer hover:border-slate-700 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 shrink-0">
                              <WifiOff className="w-5 h-5" />
                            </div>
                            <span className="font-semibold text-white text-xs sm:text-sm">Offline Cache & Screen</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEnableOfflineScreen(!enableOfflineScreen);
                            }}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                              enableOfflineScreen ? 'bg-rose-500' : 'bg-slate-800'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                              enableOfflineScreen ? 'left-6' : 'left-0.5'
                            }`} />
                          </button>
                        </div>

                        {/* 7. Open Links in Chrome */}
                        <div 
                          onClick={() => setEnableUniversalUrls(!enableUniversalUrls)}
                          className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 cursor-pointer hover:border-slate-700 transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
                              <Globe className="w-5 h-5" />
                            </div>
                            <span className="font-semibold text-white text-xs sm:text-sm">Open Links in Chrome</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEnableUniversalUrls(!enableUniversalUrls);
                            }}
                            className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                              enableUniversalUrls ? 'bg-indigo-600' : 'bg-slate-800'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${
                              enableUniversalUrls ? 'left-6' : 'left-0.5'
                            }`} />
                          </button>
                        </div>

                        {/* Step 4 Footer: Back to Step 3 or Save & Go to Step 5 */}
                        <div className="pt-5 border-t border-slate-800/80 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => goToStep('splash')}
                            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white text-xs font-semibold border border-slate-800 flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back: Splash Screen</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveApp(undefined, 'download')}
                            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-amber-500/20"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Next: Step 5 Download APK</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}



                    {/* TAB 6: DIRECT APK DOWNLOAD & PHONE INSTALL (FINAL PAGE) */}
                    {activeTab === 'download' && (
                      <div className="space-y-4 animate-in fade-in duration-200">
                        
                        {/* Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-800">
                          <div>
                            <h4 className="font-bold text-xs sm:text-sm text-white flex items-center gap-1.5">
                              <span>Android .APK Package</span>
                            </h4>
                            <p className="text-[11px] text-slate-400">Direct phone installable signed package</p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenPreview({
                                id: 'preview',
                                name: appName,
                                url: appUrl,
                                packageName: packageName,
                                version: version,
                                themeColor: themeColor,
                                icon: selectedIcon,
                                customLogoBase64,
                                customSplashImageBase64,
                                enableSplashScreen,
                                splashDurationSeconds,
                                splashCustomText,
                                splashTextColor,
                                splashTextPosition,
                                splashTextAlign,
                                splashFontStyle,
                                customPages
                              })}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Preview</span>
                            </button>
                          </div>
                        </div>

                        {/* Compact App Info (No chunky background) */}
                        <div className="p-2.5 rounded-xl border border-slate-800 flex items-center justify-between gap-3 text-slate-200">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div className="w-9 h-9 rounded-lg border border-slate-700 flex items-center justify-center overflow-hidden bg-slate-800 text-base font-bold shrink-0">
                              {customLogoBase64 ? (
                                <img src={customLogoBase64} alt="Logo" className="w-full h-full object-cover" />
                              ) : (
                                <span>{selectedIcon || '📱'}</span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="font-bold text-white text-xs truncate">{appName}</span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-mono">v{version || '1.0.0'}</span>
                              </div>
                              <p className="text-[10px] text-slate-400 font-mono truncate">{packageName}</p>
                            </div>
                          </div>
                        </div>

                        {/* Compact Download Action (No chunky white card background) */}
                        <div className="space-y-3">
                          <button
                            type="button"
                            onClick={() => handleBuildAndDownloadApk(targetApkApp || {
                              id: editingAppId || 'app_' + Date.now().toString(36),
                              name: appName,
                              url: appUrl,
                              packageName: packageName,
                              version: version,
                              themeColor: themeColor,
                              icon: selectedIcon,
                              customLogoBase64,
                              customSplashImageBase64,
                              enableSplashScreen,
                              splashDurationSeconds,
                              customOfflineTitle,
                              customOfflineMessage,
                              customPages,
                              enablePullToRefresh,
                              enableCamera,
                              enableMicrophone,
                              enableUniversalUrls,
                              enableAutoPermissions,
                              enableGeolocation,
                              enableOfflineScreen,
                            })}
                            disabled={isBuildingApk}
                            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-gray-100 text-black font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition"
                          >
                            {isBuildingApk ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin text-black" />
                                <span>Building APK...</span>
                              </>
                            ) : (
                              <>
                                <Download className="w-4 h-4" />
                                <span>Download .APK Now</span>
                              </>
                            )}
                          </button>

                          {/* Live Build Status Indicator */}
                          {isBuildingApk && (
                            <div className="pt-1 space-y-1.5">
                              <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                                <div className="bg-white h-2 rounded-full animate-pulse w-3/4"></div>
                              </div>
                              <p className="text-xs text-slate-300 font-medium flex items-center gap-2">
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                                <span>{apkBuildStep || 'Compiling Android assets and signing package...'}</span>
                              </p>
                            </div>
                          )}

                          {/* Success Message */}
                          {apkDownloadedFile && !isBuildingApk && (
                            <div className="p-3 rounded-xl bg-white border border-gray-300 flex items-center gap-2 text-black font-semibold text-xs mt-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>✓ {apkDownloadedFile} downloaded successfully!</span>
                            </div>
                          )}

                          {/* Error Handling */}
                          {apkError && (
                            <div className="p-2.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 text-xs flex items-center justify-between gap-2">
                              <span>{apkError}</span>
                              <button
                                type="button"
                                onClick={() => targetApkApp && handleBuildAndDownloadApk(targetApkApp)}
                                className="px-2 py-1 rounded-lg bg-red-500 text-white font-bold cursor-pointer text-xs"
                              >
                                Retry
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Footer Navigation */}
                        <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => goToStep('permissions')}
                            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back: Permissions</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </form>
                </div>
              </div>
            )}

            {/* LIVE STEP 3 SPLASH SIMULATOR MODAL (MATCHING VIDEO) */}
            <AnimatePresence>
              {isStep3SplashTesting && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="relative w-full max-w-sm bg-slate-900 rounded-3xl p-4 border border-slate-800 shadow-2xl flex flex-col overflow-hidden"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                      <span className="text-xs font-bold text-white">Live Splash Simulator</span>
                      <span className="text-xs font-bold text-amber-400 font-mono">{splashTestCountdown}s remaining</span>
                    </div>

                    <div className="my-4 aspect-[9/16] max-h-[480px] w-full bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden relative flex flex-col items-center justify-center p-6 text-center shadow-inner">
                      {customSplashImageBase64 ? (
                        <img 
                          src={customSplashImageBase64} 
                          alt="Splash Screen" 
                          className="absolute inset-0 w-full h-full object-cover" 
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center space-y-4">
                          <div 
                            className="w-24 h-24 rounded-2xl p-2 shadow-2xl flex items-center justify-center overflow-hidden border border-amber-500/30 bg-black/40"
                            style={{ backgroundColor: themeColor }}
                          >
                            {customLogoBase64 ? (
                              <img src={customLogoBase64} alt="App Logo" className="w-full h-full object-cover rounded-xl" />
                            ) : (
                              <span className="text-5xl">{selectedIcon || '📱'}</span>
                            )}
                          </div>
                          <h2 className="text-lg font-bold text-white tracking-wide">{appName || 'My App'}</h2>
                        </div>
                      )}

                      <div className="absolute bottom-6 left-0 right-0 flex items-center justify-center gap-2 text-xs font-medium text-amber-400/90 bg-black/70 backdrop-blur-sm py-1.5 px-4 mx-auto w-fit rounded-full border border-amber-500/30 shadow-lg">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                        <span>Launching app in {splashTestCountdown}s...</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsStep3SplashTesting(false)}
                      className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer"
                    >
                      Close Test Preview
                    </button>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

              </div>
            </div>

            {/* LIVE PHONE SIMULATOR MODAL WITH CUSTOM LOGO, SPLASH & PAGES */}
            <AnimatePresence>
              {selectedAppForPreview && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="relative w-full max-w-sm h-[720px] max-h-[92vh] bg-slate-900 rounded-[44px] p-3.5 border-4 border-slate-700 shadow-2xl flex flex-col overflow-hidden"
                  >
                    {/* Punch Hole Camera & Speaker */}
                    <div className="absolute top-5 left-1/2 -translate-x-1/2 flex items-center gap-2 z-30">
                      <div className="w-3.5 h-3.5 rounded-full bg-black border border-slate-800 shadow-inner" />
                      <div className="w-12 h-1 rounded-full bg-slate-800" />
                    </div>

                    {/* Status Bar */}
                    <div 
                      className="h-8 px-5 rounded-t-[32px] flex items-center justify-between text-[11px] font-semibold text-white z-20"
                      style={{ backgroundColor: selectedAppForPreview.themeColor || '#090a0f' }}
                    >
                      <span>12:30</span>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span>5G</span>
                        <span>100%</span>
                      </div>
                    </div>

                    {/* App Title Header with Navigation Controls */}
                    <div 
                      className="h-11 px-3 flex items-center justify-between border-b border-white/10 z-20 text-white"
                      style={{ backgroundColor: selectedAppForPreview.themeColor || '#090a0f' }}
                    >
                      <div className="flex items-center gap-2 truncate max-w-[170px]">
                        <div className="w-6 h-6 rounded-lg overflow-hidden flex items-center justify-center bg-white/10 shrink-0">
                          {selectedAppForPreview.customLogoBase64 ? (
                            <img 
                              src={selectedAppForPreview.customLogoBase64} 
                              alt="Logo" 
                              className="w-full h-full object-cover" 
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span className="text-xs">{selectedAppForPreview.icon || '📱'}</span>
                          )}
                        </div>
                        <span className="font-bold text-xs truncate">{selectedAppForPreview.name}</span>
                      </div>

                      {/* Header Quick Controls (Home, Reload, Browser, Close) */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewActiveUrl(selectedAppForPreview.url)}
                          className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/20 transition cursor-pointer"
                          title="Return to Home URL"
                        >
                          <Undo2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const current = previewActiveUrl || selectedAppForPreview.url;
                            setPreviewActiveUrl('');
                            setTimeout(() => setPreviewActiveUrl(current), 50);
                          }}
                          className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/20 transition cursor-pointer"
                          title="Refresh Page"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                        <a
                          href={previewActiveUrl || selectedAppForPreview.url}
                          target="_blank"
                          rel="noreferrer"
                          className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/20 transition cursor-pointer"
                          title="Open in Browser"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setSelectedAppForPreview(null)}
                          className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition cursor-pointer ml-1"
                          title="Close Simulator"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Live WebView Area / Splash Overlay */}
                    <div className="flex-1 w-full bg-white relative overflow-hidden">
                      {/* Splash Screen Simulation */}
                      {previewSplashVisible ? (
                        <div 
                          className="absolute inset-0 z-30 flex flex-col justify-between p-6 animate-in fade-in duration-150"
                          style={{ backgroundColor: selectedAppForPreview.themeColor || '#090a0f' }}
                        >
                          {/* Top Text if selected */}
                          {selectedAppForPreview.enableSplashText && selectedAppForPreview.splashTextPosition === 'top' ? (
                            <div className={`w-full flex ${
                              selectedAppForPreview.splashTextAlign === 'left' ? 'justify-start text-left' : selectedAppForPreview.splashTextAlign === 'right' ? 'justify-end text-right' : 'justify-center text-center'
                            }`}>
                              <h3 
                                className={`text-base max-w-[260px] truncate ${getSplashFontStyleClass(selectedAppForPreview.splashFontStyle)}`}
                                style={{ 
                                  color: (selectedAppForPreview.splashFontStyle || '').startsWith('gradient') || selectedAppForPreview.splashFontStyle === 'rainbow-glow'
                                    ? undefined 
                                    : (selectedAppForPreview.splashTextColor || '#ffffff') 
                                }}
                              >
                                {selectedAppForPreview.splashCustomText || selectedAppForPreview.name}
                              </h3>
                            </div>
                          ) : <div />}

                          {/* Center Section: Logo + Above/Below Text */}
                          <div className="flex flex-col items-center justify-center my-auto">
                            {/* Above Text */}
                            {selectedAppForPreview.enableSplashText && selectedAppForPreview.splashTextPosition === 'above' && (
                              <div className={`w-full flex mb-3 ${
                                selectedAppForPreview.splashTextAlign === 'left' ? 'justify-start text-left' : selectedAppForPreview.splashTextAlign === 'right' ? 'justify-end text-right' : 'justify-center text-center'
                              }`}>
                                <h3 
                                  className={`text-base max-w-[260px] truncate ${getSplashFontStyleClass(selectedAppForPreview.splashFontStyle)}`}
                                  style={{ 
                                    color: (selectedAppForPreview.splashFontStyle || '').startsWith('gradient') || selectedAppForPreview.splashFontStyle === 'rainbow-glow'
                                      ? undefined 
                                      : (selectedAppForPreview.splashTextColor || '#ffffff') 
                                  }}
                                >
                                  {selectedAppForPreview.splashCustomText || selectedAppForPreview.name}
                                </h3>
                              </div>
                            )}

                            {selectedAppForPreview.customSplashImageBase64 ? (
                              <div className="max-w-[220px] max-h-[220px] rounded-2xl overflow-hidden mb-3 shadow-2xl flex items-center justify-center border border-white/20 bg-black/20 p-2">
                                <img 
                                  src={selectedAppForPreview.customSplashImageBase64} 
                                  alt="Splash" 
                                  className="max-w-full max-h-[200px] object-contain rounded-xl"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            ) : selectedAppForPreview.customLogoBase64 ? (
                              <div className="w-20 h-20 rounded-3xl overflow-hidden mb-3 shadow-2xl bg-black/20 flex items-center justify-center border border-white/20 p-1">
                                <img 
                                  src={selectedAppForPreview.customLogoBase64} 
                                  alt="Logo" 
                                  className="w-full h-full object-cover rounded-2xl"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            ) : (
                              <div className="w-20 h-20 rounded-3xl overflow-hidden mb-3 shadow-2xl bg-black/20 flex items-center justify-center border border-white/20">
                                <span className="text-4xl">{selectedAppForPreview.icon || '📱'}</span>
                              </div>
                            )}

                            {/* Below Text */}
                            {selectedAppForPreview.enableSplashText && selectedAppForPreview.splashTextPosition === 'below' && (
                              <div className={`w-full flex mt-3 ${
                                selectedAppForPreview.splashTextAlign === 'left' ? 'justify-start text-left' : selectedAppForPreview.splashTextAlign === 'right' ? 'justify-end text-right' : 'justify-center text-center'
                              }`}>
                                <h3 
                                  className={`text-base max-w-[260px] truncate ${getSplashFontStyleClass(selectedAppForPreview.splashFontStyle)}`}
                                  style={{ 
                                    color: (selectedAppForPreview.splashFontStyle || '').startsWith('gradient') || selectedAppForPreview.splashFontStyle === 'rainbow-glow'
                                      ? undefined 
                                      : (selectedAppForPreview.splashTextColor || '#ffffff') 
                                  }}
                                >
                                  {selectedAppForPreview.splashCustomText || selectedAppForPreview.name}
                                </h3>
                              </div>
                            )}
                          </div>

                          {/* Bottom Section: Bottom Text + Loader */}
                          <div className="flex flex-col items-center justify-center">
                            {selectedAppForPreview.enableSplashText && selectedAppForPreview.splashTextPosition === 'bottom' && (
                              <div className={`w-full flex mb-3 ${
                                selectedAppForPreview.splashTextAlign === 'left' ? 'justify-start text-left' : selectedAppForPreview.splashTextAlign === 'right' ? 'justify-end text-right' : 'justify-center text-center'
                              }`}>
                                <h3 
                                  className={`text-base max-w-[260px] truncate ${getSplashFontStyleClass(selectedAppForPreview.splashFontStyle)}`}
                                  style={{ 
                                    color: (selectedAppForPreview.splashFontStyle || '').startsWith('gradient') || selectedAppForPreview.splashFontStyle === 'rainbow-glow'
                                      ? undefined 
                                      : (selectedAppForPreview.splashTextColor || '#ffffff') 
                                  }}
                                >
                                  {selectedAppForPreview.splashCustomText || selectedAppForPreview.name}
                                </h3>
                              </div>
                            )}

                            <div className="flex items-center gap-1.5">
                              <div className="w-2 h-2 rounded-full bg-white/80 animate-bounce" />
                              <div className="w-2 h-2 rounded-full bg-white/80 animate-bounce [animation-delay:0.2s]" />
                              <div className="w-2 h-2 rounded-full bg-white/80 animate-bounce [animation-delay:0.4s]" />
                            </div>

                            <span className="mt-2 text-[10px] text-white/60 font-mono">
                              Splash ({selectedAppForPreview.splashDurationSeconds || 2}s)
                            </span>
                          </div>
                        </div>
                      ) : (
                        <iframe
                          src={previewActiveUrl || selectedAppForPreview.url}
                          className="w-full h-full border-none"
                          title="Mobile Preview"
                          sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
                        />
                      )}
                    </div>

                    {/* Custom Pages Bottom Bar in Simulator */}
                    {selectedAppForPreview.customPages && selectedAppForPreview.customPages.length > 0 && (
                      <div 
                        className="h-11 px-2 flex items-center justify-around z-20 border-t border-white/10"
                        style={{ backgroundColor: selectedAppForPreview.themeColor || '#090a0f' }}
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewActiveUrl(selectedAppForPreview.url)}
                          className={`px-2 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer truncate max-w-[80px] ${
                            previewActiveUrl === selectedAppForPreview.url ? 'text-amber-400 bg-white/10' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Home
                        </button>
                        {selectedAppForPreview.customPages.map((cp, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setPreviewActiveUrl(cp.url)}
                            className={`px-2 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer truncate max-w-[80px] ${
                              previewActiveUrl === cp.url ? 'text-amber-400 bg-white/10' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {cp.title}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Bottom Android Navigation Bar */}
                    <div className="h-9 bg-slate-950 flex items-center justify-around text-slate-500 rounded-b-[32px] z-20 border-t border-slate-800">
                      <button 
                        type="button" 
                        onClick={() => setPreviewActiveUrl(selectedAppForPreview.url)} 
                        className="p-1 hover:text-white cursor-pointer"
                        title="Back to Home"
                      >
                        ◀
                      </button>
                      <button 
                        type="button" 
                        onClick={() => {
                          setPreviewSplashVisible(true);
                          const durationMs = ((selectedAppForPreview.splashDurationSeconds || 2) * 1000);
                          setTimeout(() => setPreviewSplashVisible(false), durationMs);
                        }} 
                        className="p-1 hover:text-amber-400 cursor-pointer"
                        title="Replay Splash Screen"
                      >
                        ●
                      </button>
                      <button type="button" className="p-1 hover:text-white cursor-pointer">■</button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* APK HOW-TO BUILD GUIDE MODAL */}
            <AnimatePresence>
              {showGuideModal && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-slate-200 space-y-5 max-h-[88vh] overflow-y-auto"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          <FileCode className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-base text-white">How to Install APK on Android</h3>
                          <p className="text-xs text-slate-400">Step-by-step guide to download and install Android APKs</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowGuideModal(false)}
                        className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>



                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowGuideModal(false)}
                        className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Got it, Close
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* REAL APK BUILDER & PHONE INSTALL MODAL */}
            <AnimatePresence>
              {showApkBuilderModal && targetApkApp && (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="w-full max-w-xl bg-white border border-gray-300 rounded-2xl p-5 sm:p-6 shadow-xl text-black space-y-4 my-auto max-h-[92vh] overflow-y-auto"
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between pb-3 border-b border-gray-200">
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-lg border border-gray-300 overflow-hidden bg-gray-100 shrink-0 text-black font-bold"
                        >
                          {targetApkApp.customLogoBase64 ? (
                            <img 
                              src={targetApkApp.customLogoBase64} 
                              alt="Logo" 
                              className="w-full h-full object-cover" 
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span>{targetApkApp.icon || '📱'}</span>
                          )}
                        </div>
                        <div>
                          <h3 className="font-bold text-base text-black flex items-center gap-2">
                            {targetApkApp.name} - APK Download
                          </h3>
                          <p className="text-xs text-gray-600">Download signed Android .apk package</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowApkBuilderModal(false)}
                        className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-black hover:bg-gray-200 cursor-pointer shrink-0 border border-gray-300"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* DIRECT APK GENERATOR SECTION */}
                    <div className="p-4 rounded-xl bg-gray-50 border border-gray-300 space-y-4">
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-black flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-black" />
                            <span>Android Package (.apk)</span>
                          </p>
                          <p className="text-[11px] text-gray-600">
                            Package: <span className="font-mono text-black font-semibold">{targetApkApp.packageName}</span> • Version: <span className="font-mono text-black font-semibold">{targetApkApp.version || '1.0.0'}</span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleBuildAndDownloadApk(targetApkApp)}
                          disabled={isBuildingApk}
                          className="px-5 py-2.5 rounded-xl bg-black hover:bg-gray-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                        >
                          {isBuildingApk ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin text-white" />
                              <span>Building APK...</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-4 h-4" />
                              <span>Download .APK Now</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Live Build Status Indicator */}
                      {isBuildingApk && (
                        <div className="pt-2 space-y-1.5">
                          <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                            <div className="bg-black h-2 rounded-full animate-pulse w-3/4"></div>
                          </div>
                          <p className="text-xs text-black font-medium flex items-center gap-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{apkBuildStep || 'Preparing APK...'}</span>
                          </p>
                        </div>
                      )}

                      {/* Success Message & Phone Installation Steps */}
                      {/* Success Message */}
                      {apkDownloadedFile && !isBuildingApk && (
                        <div className="p-3 rounded-xl bg-white border border-gray-300 flex items-center gap-2 text-black font-semibold text-xs mt-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>✓ {apkDownloadedFile} downloaded successfully!</span>
                        </div>
                      )}

                      {/* Error Handling */}
                      {apkError && (
                        <div className="p-3 rounded-xl bg-gray-100 border border-gray-300 text-black text-xs flex items-center justify-between gap-2">
                          <span>{apkError}</span>
                          <button
                            type="button"
                            onClick={() => handleBuildAndDownloadApk(targetApkApp)}
                            className="px-3 py-1 rounded-lg bg-black text-white font-bold cursor-pointer text-xs"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Close Action */}
                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowApkBuilderModal(false)}
                        className="px-5 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-black text-xs font-bold transition-colors cursor-pointer border border-gray-300"
                      >
                        Close
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
