import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  History, 
  Search, 
  X, 
  RotateCcw, 
  FileCode, 
  Check, 
  Sparkles,
  AlertCircle
} from 'lucide-react';

export interface VersionItem {
  id: string;
  promptText: string;
  timestamp: string; // e.g. "Jul 30, 4:12 AM"
  isCurrent: boolean;
  messageIndex: number; // index in session.messages
}

interface AppVersionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  versions: VersionItem[];
  currentVersionId: string;
  onRestoreVersion: (version: VersionItem) => void;
}

export const AppVersionsModal: React.FC<AppVersionsModalProps> = ({
  isOpen,
  onClose,
  versions,
  currentVersionId,
  onRestoreVersion,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVersionId, setSelectedVersionId] = useState<string>(currentVersionId);
  const [restoredNotification, setRestoredNotification] = useState<string | null>(null);

  // Sync selectedVersionId if currentVersionId changes or modal opens
  React.useEffect(() => {
    if (isOpen) {
      setSelectedVersionId(currentVersionId);
      setRestoredNotification(null);
    }
  }, [isOpen, currentVersionId]);

  const filteredVersions = useMemo(() => {
    if (!searchQuery.trim()) return versions;
    return versions.filter(v =>
      v.promptText.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [versions, searchQuery]);

  const selectedVersion = versions.find(v => v.id === selectedVersionId) || versions[0];
  const isSelectedCurrent = selectedVersion ? selectedVersion.isCurrent : true;

  const handleRestore = () => {
    if (!selectedVersion || isSelectedCurrent) return;
    onRestoreVersion(selectedVersion);
    setRestoredNotification(`Restored to version: "${selectedVersion.promptText.slice(0, 30)}..."`);
    setTimeout(() => {
      onClose();
    }, 1200);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg rounded-3xl bg-[#12141e]/95 border border-slate-700/80 p-5 shadow-[0_0_80px_rgba(0,0,0,0.8)] backdrop-blur-2xl overflow-hidden flex flex-col max-h-[88vh]"
        >
          {/* Top Pill Tabs bar (matching screenshot style) */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800 text-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              <div className="px-3 py-1 rounded-full bg-slate-800/90 border border-slate-600 text-white font-bold flex items-center gap-1.5 text-[11px] shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Versions</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Modal Header */}
          <div className="pt-4 pb-3">
            <h3 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
              <span>App versions</span>
              <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-300 border border-purple-500/20">
                {versions.length} {versions.length === 1 ? 'version' : 'versions'}
              </span>
            </h3>
          </div>

          {/* Search Input Bar (Matching screenshot "Search for your prompt") */}
          <div className="relative mb-4">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for your prompt"
              className="w-full bg-[#1a1d2d] border border-slate-700/80 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-slate-400 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500/50 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Toast / Notification */}
          {restoredNotification && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-3 p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2 font-medium"
            >
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{restoredNotification}</span>
            </motion.div>
          )}

          {/* Versions List */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[360px] custom-scrollbar">
            {filteredVersions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 bg-slate-900/40 rounded-2xl border border-slate-800">
                <AlertCircle className="w-6 h-6 mx-auto mb-2 text-slate-500" />
                <span>No matching versions found</span>
              </div>
            ) : (
              filteredVersions.map((item) => {
                const isSelected = selectedVersionId === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedVersionId(item.id)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer group ${
                      isSelected
                        ? 'bg-[#1e2338] border-slate-500/80 shadow-lg'
                        : 'bg-[#151725]/80 border-slate-800/80 hover:bg-[#1a1d2e] hover:border-slate-700'
                    }`}
                  >
                    {/* Left Radio Indicator */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                        isSelected 
                          ? 'border-purple-400 bg-purple-600/30 ring-2 ring-purple-500/30' 
                          : 'border-slate-600 group-hover:border-slate-400'
                      }`}>
                        {isSelected && (
                          <div className="w-2 h-2 rounded-full bg-white shadow-sm" />
                        )}
                      </div>

                      {/* Prompt Details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-semibold text-slate-100 truncate group-hover:text-white transition-colors">
                            {item.promptText}
                          </h4>
                          {item.isCurrent && (
                            <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              <span>Current</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 font-mono">
                          {item.timestamp}
                        </p>
                      </div>
                    </div>

                    {/* Right Icon */}
                    <div className="shrink-0 p-2 text-slate-400 group-hover:text-slate-200 rounded-xl bg-slate-900/50 border border-slate-800">
                      <FileCode className="w-4 h-4" />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Action Footer */}
          <div className="pt-4 mt-2 border-t border-slate-800/90 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleRestore}
              disabled={isSelectedCurrent || !selectedVersion}
              className={`w-full py-3 px-4 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer ${
                isSelectedCurrent || !selectedVersion
                  ? 'bg-slate-800/80 border border-slate-700/50 text-slate-500 cursor-not-allowed opacity-60'
                  : 'bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white border border-purple-400/30 active:scale-[0.98]'
              }`}
            >
              <RotateCcw className={`w-4 h-4 ${!isSelectedCurrent ? 'animate-spin-slow' : ''}`} />
              <span>{isSelectedCurrent ? 'Current version active' : 'Restore version'}</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
