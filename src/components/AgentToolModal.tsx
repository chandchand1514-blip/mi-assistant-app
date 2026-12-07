import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  FileText, 
  Terminal, 
  Code, 
  Check, 
  Copy, 
  Clock, 
  Folder, 
  ExternalLink,
  ChevronRight,
  Sparkles,
  Layers
} from 'lucide-react';

export interface AgentToolStepData {
  id: string;
  title: string;
  toolName: string;
  targetFile?: string;
  lines?: string;
  cwd?: string;
  instruction?: string;
  output?: string;
  durationMs?: number;
  status: 'running' | 'completed';
  timestamp?: string;
}

interface AgentToolModalProps {
  isOpen: boolean;
  onClose: () => void;
  toolStep: AgentToolStepData;
  modelName: string;
}

export const AgentToolModal: React.FC<AgentToolModalProps> = ({
  isOpen,
  onClose,
  toolStep,
  modelName
}) => {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'output' | 'params'>('output');

  if (!isOpen) return null;

  const handleCopy = () => {
    if (toolStep.output) {
      navigator.clipboard.writeText(toolStep.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <AnimatePresence>
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-[#0e1017] border border-slate-700/80 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh] text-slate-200"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#131620] border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0 text-cyan-400">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-white truncate">
                    {toolStep.toolName || 'view_file'}
                  </span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                    toolStep.status === 'running' 
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  }`}>
                    {toolStep.status === 'running' ? 'Running...' : 'Success'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                  <span>{modelName}</span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-mono text-[10px]">
                    <Clock className="w-3 h-3 text-slate-500" />
                    {toolStep.durationMs || 120}ms
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors flex items-center gap-1 text-xs cursor-pointer active:scale-95"
                title="Copy tool output"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-2 px-4 py-2 bg-[#0a0c12] border-b border-slate-800/80 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('output')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                activeTab === 'output'
                  ? 'bg-slate-800 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Output Result
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('params')}
              className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                activeTab === 'params'
                  ? 'bg-slate-800 text-white font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Parameters & Meta
            </button>
          </div>

          {/* Body Content */}
          <div className="p-4 overflow-y-auto flex-1 font-mono text-xs leading-relaxed custom-scrollbar">
            {activeTab === 'output' ? (
              <div className="space-y-3">
                {toolStep.targetFile && (
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-900/60 px-3 py-1.5 rounded-lg border border-slate-800">
                    <Folder className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="text-slate-300 font-bold">{toolStep.targetFile}</span>
                    {toolStep.lines && (
                      <span className="text-slate-500">lines {toolStep.lines}</span>
                    )}
                  </div>
                )}
                
                <div className="bg-[#05070a] border border-slate-800/90 rounded-xl p-3 text-slate-200 overflow-x-auto whitespace-pre font-mono text-[11.5px]">
                  {toolStep.output || 'No output produced for this tool step.'}
                </div>
              </div>
            ) : (
              <div className="space-y-3 font-sans">
                <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3.5 space-y-2.5 text-xs">
                  <div className="grid grid-cols-3 gap-2 py-1 border-b border-slate-800/80">
                    <span className="text-slate-400">Action:</span>
                    <span className="col-span-2 text-white font-mono font-bold">{toolStep.title}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 py-1 border-b border-slate-800/80">
                    <span className="text-slate-400">Target File:</span>
                    <span className="col-span-2 text-cyan-300 font-mono">{toolStep.targetFile || '/src/server.ts'}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 py-1 border-b border-slate-800/80">
                    <span className="text-slate-400">Lines:</span>
                    <span className="col-span-2 text-slate-300 font-mono">{toolStep.lines || '1-200'}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 py-1 border-b border-slate-800/80">
                    <span className="text-slate-400">CWD:</span>
                    <span className="col-span-2 text-slate-300 font-mono">{toolStep.cwd || '/'}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 py-1">
                    <span className="text-slate-400">Instruction:</span>
                    <span className="col-span-2 text-slate-200">{toolStep.instruction || 'Inspecting files and validating codebase'}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 bg-[#090b10] border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
            <span>Google AI Studio Agent Runtime</span>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
