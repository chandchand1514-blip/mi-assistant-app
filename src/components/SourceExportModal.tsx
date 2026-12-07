import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Download,
  FileArchive,
  CheckCircle2,
  ShieldCheck,
  FolderTree,
  AlertTriangle,
  Key,
  Cloud,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  Search
} from 'lucide-react';

interface ExportedFileEntry {
  relativePath: string;
  sizeBytes: number;
  category: string;
  redacted: boolean;
}

interface ExcludedFileEntry {
  relativePath: string;
  reason: string;
}

interface SourceExportManifest {
  packageName: string;
  generatedAt: string;
  totalFiles: number;
  totalUncompressedBytes: number;
  estimatedZipBytes?: number;
  files: ExportedFileEntry[];
  excludedFiles: ExcludedFileEntry[];
  environmentVariables: string[];
  externalServices: Array<{
    name: string;
    purpose: string;
    configLocation: string;
  }>;
}

interface SourceExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast?: (msg: string) => void;
}

export const SourceExportModal: React.FC<SourceExportModalProps> = ({
  isOpen,
  onClose,
  onShowToast,
}) => {
  const [manifest, setManifest] = useState<SourceExportManifest | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'included' | 'excluded' | 'env'>('included');
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const directZipOrigin =
    typeof window !== 'undefined' &&
    window.location.origin.includes('run.app')
      ? window.location.origin.replace('ais-dev-', 'ais-pre-')
      : typeof window !== 'undefined'
        ? window.location.origin
        : 'https://ais-pre-fj2cdlveinsf5fo2bs5vdn-555749023545.asia-southeast1.run.app';

  const directDownloadUrl = `${directZipOrigin}/MI-Assistant-Full-Source-Code.zip`;
  const relativeDownloadUrl = '/api/export-source-zip';

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch('/api/export-source-manifest')
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.success && data?.manifest) {
          setManifest(data.manifest);
        } else {
          setError(data?.error || 'Failed to inspect project files.');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Network error loading manifest.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDownloadZip = async () => {
    setDownloading(true);
    setError(null);
    try {
      const res = await fetch(relativeDownloadUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'MI-Assistant-Full-Source-Code.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      onShowToast?.('MI-Assistant-Full-Source-Code.zip downloaded successfully!');
    } catch (err: any) {
      setError(err?.message || 'ZIP download failed. Please use the direct link below.');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(directDownloadUrl);
    setCopiedLink(true);
    onShowToast?.('Direct ZIP download link copied!');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const filteredFiles = (manifest?.files || []).filter(
    (f) =>
      !searchTerm.trim() ||
      f.relativePath.toLowerCase().includes(searchTerm.toLowerCase()) ||
      f.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatSize = (bytes?: number) => {
    if (!bytes) return '0 KB';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="w-full max-w-4xl max-h-[92vh] bg-[#0b0d15] border border-white/15 rounded-3xl shadow-2xl flex flex-col overflow-hidden text-slate-100"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-slate-900/90 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <FileArchive className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-white truncate">
                  Complete Source Code Export
                </h2>
                <p className="text-[11px] text-slate-400 truncate">
                  MI-Assistant-Full-Source-Code.zip • Frontend, Backend, DB Schemas & Configs
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* Download CTA & Direct Link Card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-950/50 via-slate-900 to-indigo-950/40 border border-emerald-500/30 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Secrets Protected & Complete Files Verified</span>
                  </div>
                  <div className="text-lg sm:text-xl font-black text-white font-mono break-all">
                    MI-Assistant-Full-Source-Code.zip
                  </div>
                  {manifest && (
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-1">
                      <span className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10">
                        Total Files: <strong className="text-white">{manifest.totalFiles}</strong>
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/10">
                        Source Size: <strong className="text-white">{formatSize(manifest.totalUncompressedBytes)}</strong>
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                        ZIP Size: <strong>{formatSize(manifest.estimatedZipBytes)}</strong>
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={downloading || loading}
                    className="px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-60 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
                  >
                    {downloading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Packing ZIP...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>Download ZIP</span>
                      </>
                    )}
                  </button>
                  <a
                    href={relativeDownloadUrl}
                    download="MI-Assistant-Full-Source-Code.zip"
                    className="text-center text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 underline"
                  >
                    Direct Browser Download Link
                  </a>
                </div>
              </div>

              {/* Direct External URL */}
              <div className="p-3 rounded-xl bg-black/50 border border-white/10 flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-mono text-slate-300 truncate max-w-full sm:max-w-lg">
                  {directDownloadUrl}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                  </button>
                  <a
                    href={directDownloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-xs font-semibold text-indigo-200 border border-indigo-500/40 flex items-center gap-1 no-underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Link</span>
                  </a>
                </div>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-white/10 pb-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('included')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'included'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                <FolderTree className="w-3.5 h-3.5" />
                <span>Included Files ({manifest?.files.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('excluded')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'excluded'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Excluded / Protected ({manifest?.excludedFiles.length || 0})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('env')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                  activeTab === 'env'
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                <Key className="w-3.5 h-3.5" />
                <span>Env Vars & External DB ({manifest?.environmentVariables.length || 0})</span>
              </button>
            </div>

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs">
                <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                <span>Scanning complete project source files...</span>
              </div>
            ) : (
              <>
                {activeTab === 'included' && (
                  <div className="space-y-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search exported files (e.g. server.ts, AppBuilderModal, schema.ts)..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
                      />
                    </div>

                    <div className="max-h-72 overflow-y-auto rounded-2xl border border-white/10 bg-slate-950/60 divide-y divide-white/5">
                      {filteredFiles.map((file) => (
                        <div
                          key={file.relativePath}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs hover:bg-white/[0.03]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="font-mono text-slate-200 truncate">{file.relativePath}</span>
                            {file.redacted && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] shrink-0">
                                Secrets Redacted
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-400">
                            <span className="px-2 py-0.5 rounded bg-slate-900 border border-white/10 uppercase text-[9px]">
                              {file.category}
                            </span>
                            <span className="w-16 text-right font-mono">{formatSize(file.sizeBytes)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'excluded' && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-400">
                      ये फाइलें और फोल्डर सुरक्षा (Secrets Safety), निर्भरता आकार (`node_modules`) या रनटाइम कैश होने के कारण ZIP में शामिल नहीं हैं:
                    </p>
                    <div className="rounded-2xl border border-white/10 bg-slate-950/60 divide-y divide-white/5">
                      {(manifest?.excludedFiles || []).map((item) => (
                        <div key={item.relativePath} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                          <span className="font-mono font-bold text-amber-300">{item.relativePath}</span>
                          <span className="text-slate-400">{item.reason}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'env' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10 space-y-2">
                      <h3 className="text-xs font-bold text-white flex items-center gap-2">
                        <Key className="w-4 h-4 text-indigo-400" />
                        <span>Environment Variables (.env.example included in ZIP)</span>
                      </h3>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(manifest?.environmentVariables || []).map((v) => (
                          <span
                            key={v}
                            className="px-2 py-1 rounded-lg bg-slate-900 border border-indigo-500/30 text-indigo-300 font-mono text-[11px]"
                          >
                            {v}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-950/70 border border-white/10 space-y-2.5">
                      <h3 className="text-xs font-bold text-white flex items-center gap-2">
                        <Cloud className="w-4 h-4 text-cyan-400" />
                        <span>External Services & Cloud Databases</span>
                      </h3>
                      <div className="space-y-2">
                        {(manifest?.externalServices || []).map((svc) => (
                          <div key={svc.name} className="p-2.5 rounded-xl bg-slate-900/70 border border-white/5 text-xs">
                            <div className="font-bold text-cyan-300">{svc.name}</div>
                            <div className="text-slate-300 mt-0.5">{svc.purpose}</div>
                            <div className="text-[10px] font-mono text-slate-400 mt-1">Config: {svc.configLocation}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
