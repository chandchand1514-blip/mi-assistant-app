import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Mic, Volume2, Activity, Radio, Sliders } from 'lucide-react';

export interface AudioWaveformVisualizerProps {
  /** Whether the visualizer is actively running */
  isActive: boolean;
  /** Current state type: recording from user's mic or assistant is speaking */
  type: 'mic' | 'speaking' | 'idle';
  /** Visualizer presentation mode */
  mode?: 'bars' | 'wave' | 'orb' | 'compact';
  /** Height in pixels or tailwind class */
  height?: number;
  /** Custom label / subtitle */
  label?: string;
  /** Theme color scheme */
  theme?: 'cyan' | 'emerald' | 'purple' | 'amber' | 'rainbow';
  /** Audio stream if already acquired (optional) */
  stream?: MediaStream | null;
  /** Optional callback on volume change (0 to 1) */
  onVolumeChange?: (vol: number) => void;
  /** Show visualizer style picker */
  showControls?: boolean;
}

export const AudioWaveformVisualizer: React.FC<AudioWaveformVisualizerProps> = ({
  isActive,
  type = 'mic',
  mode: initialMode = 'wave',
  height = 70,
  label,
  theme = 'cyan',
  stream = null,
  onVolumeChange,
  showControls = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const [currentMode, setCurrentMode] = useState<'bars' | 'wave' | 'orb' | 'compact'>(initialMode);
  const [currentDb, setCurrentDb] = useState<number>(0);
  const [hasMicPermission, setHasMicPermission] = useState<boolean>(true);

  // Smooth lerped values for realistic physics
  const smoothedVolumeRef = useRef<number>(0);
  const phaseRef = useRef<number>(0);
  const barHeightsRef = useRef<number[]>(new Array(32).fill(4));

  // Initialize or cleanup audio capture
  useEffect(() => {
    let isCancelled = false;

    const setupAudio = async () => {
      if (!isActive) {
        cleanupAudio();
        return;
      }

      // If it's a microphone and user is actively recording
      if (type === 'mic') {
        try {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          if (!AudioContextClass) return;

          const ctx = new AudioContextClass();
          audioContextRef.current = ctx;

          let micStream = stream;
          if (!micStream) {
            micStream = await navigator.mediaDevices.getUserMedia({
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
              }
            });
          }

          if (isCancelled) {
            micStream.getTracks().forEach(t => t.stop());
            return;
          }

          mediaStreamRef.current = micStream;
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.8;
          analyserRef.current = analyser;

          const source = ctx.createMediaStreamSource(micStream);
          source.connect(analyser);
          sourceNodeRef.current = source;
          setHasMicPermission(true);
        } catch (err) {
          console.warn('Microphone audio analyser initialization warning (simulating audio waves):', err);
          setHasMicPermission(false);
        }
      }
    };

    setupAudio();

    return () => {
      isCancelled = true;
      cleanupAudio();
    };
  }, [isActive, type, stream]);

  const cleanupAudio = () => {
    if (sourceNodeRef.current) {
      try { sourceNodeRef.current.disconnect(); } catch {}
      sourceNodeRef.current = null;
    }
    if (mediaStreamRef.current && !stream) {
      try {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      } catch {}
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        if (audioContextRef.current.state !== 'closed') {
          audioContextRef.current.close();
        }
      } catch {}
      audioContextRef.current = null;
    }
    analyserRef.current = null;
  };

  // Canvas drawing loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let localPhase = 0;
    const dataArray = new Uint8Array(128);

    const render = () => {
      if (!canvas) return;

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const h = height;

      if (canvas.width !== width * dpr || canvas.height !== h * dpr) {
        canvas.width = width * dpr;
        canvas.height = h * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, h);

      localPhase += 0.04;
      phaseRef.current = localPhase;

      let volume = 0;

      // 1. Get real or synthesized frequency data
      if (isActive && analyserRef.current) {
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        volume = sum / (dataArray.length * 255);
      } else if (isActive) {
        // Synthesized natural speech or listening waveform dynamics
        const cadence1 = Math.sin(localPhase * 3.5) * 0.4 + 0.5;
        const cadence2 = Math.cos(localPhase * 1.8) * 0.3 + 0.4;
        const burst = Math.sin(localPhase * 0.8) > 0.2 ? 0.8 : 0.25;
        volume = (cadence1 * 0.5 + cadence2 * 0.5) * burst;

        // Fill mock frequency array for bars
        for (let i = 0; i < dataArray.length; i++) {
          const freqCurve = Math.sin((i / dataArray.length) * Math.PI);
          const noise = Math.sin(localPhase * 4 + i * 0.5) * 0.3 + 0.7;
          dataArray[i] = Math.min(255, Math.floor(volume * 255 * freqCurve * noise));
        }
      } else {
        volume = 0.03;
        dataArray.fill(6);
      }

      // Smooth volume transitions with exponential damping
      smoothedVolumeRef.current += (volume - smoothedVolumeRef.current) * 0.15;
      const smoothVol = smoothedVolumeRef.current;

      if (onVolumeChange) {
        onVolumeChange(smoothVol);
      }
      setCurrentDb(Math.round(smoothVol * 100));

      // Theme Gradient Palette
      const getThemeGradients = () => {
        switch (theme) {
          case 'emerald':
            return {
              primary: '#10b981',
              secondary: '#06b6d4',
              accent: '#34d399',
              glow: 'rgba(16, 185, 129, 0.4)'
            };
          case 'purple':
            return {
              primary: '#a855f7',
              secondary: '#ec4899',
              accent: '#c084fc',
              glow: 'rgba(168, 85, 247, 0.4)'
            };
          case 'amber':
            return {
              primary: '#f59e0b',
              secondary: '#ef4444',
              accent: '#fbbf24',
              glow: 'rgba(245, 158, 11, 0.4)'
            };
          case 'rainbow':
            return {
              primary: '#06b6d4',
              secondary: '#8b5cf6',
              accent: '#ec4899',
              glow: 'rgba(99, 102, 241, 0.4)'
            };
          case 'cyan':
          default:
            return {
              primary: '#22d3ee',
              secondary: '#6366f1',
              accent: '#38bdf8',
              glow: 'rgba(34, 211, 238, 0.4)'
            };
        }
      };

      const palette = getThemeGradients();

      // ==========================================
      // DRAW MODE 1: WAVE (Siri / Gemini Fluid Curves)
      // ==========================================
      if (currentMode === 'wave') {
        const centerY = h / 2;
        const waveLayers = [
          { speed: 1.0, freq: 0.02, ampScale: 1.0, alpha: 0.9, color: palette.primary, lineWidth: 3 },
          { speed: -0.8, freq: 0.025, ampScale: 0.75, alpha: 0.6, color: palette.secondary, lineWidth: 2 },
          { speed: 1.4, freq: 0.035, ampScale: 0.5, alpha: 0.4, color: palette.accent, lineWidth: 1.5 }
        ];

        // Draw soft ambient glow behind lines
        if (isActive && smoothVol > 0.08) {
          const glowGrad = ctx.createRadialGradient(width / 2, centerY, 5, width / 2, centerY, width / 2);
          glowGrad.addColorStop(0, palette.glow);
          glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glowGrad;
          ctx.fillRect(0, 0, width, h);
        }

        waveLayers.forEach(layer => {
          ctx.beginPath();
          ctx.strokeStyle = layer.color;
          ctx.lineWidth = layer.lineWidth;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.globalAlpha = isActive ? layer.alpha : 0.2;

          for (let x = 0; x <= width; x += 3) {
            // Window envelope tapering edges to 0
            const envelope = Math.sin((x / width) * Math.PI);
            const rawAmp = (h * 0.42 * smoothVol + (isActive ? 3 : 1)) * layer.ampScale;
            const y = centerY + Math.sin(x * layer.freq + localPhase * layer.speed) * rawAmp * envelope;

            if (x === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        });

        // Center harmonic energy line
        ctx.beginPath();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.globalAlpha = isActive ? 0.7 : 0.1;
        for (let x = 0; x <= width; x += 4) {
          const envelope = Math.sin((x / width) * Math.PI);
          const y = centerY + Math.sin(x * 0.04 + localPhase * 2) * (h * 0.25 * smoothVol) * envelope;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // ==========================================
      // DRAW MODE 2: BARS (Dynamic Equalizer Spectrum)
      // ==========================================
      else if (currentMode === 'bars') {
        const barCount = Math.min(32, Math.floor(width / 10));
        const barWidth = Math.max(3, (width / barCount) - 3);
        const centerY = h / 2;

        for (let i = 0; i < barCount; i++) {
          const dataIndex = Math.floor((i / barCount) * 40);
          const rawVal = dataArray[dataIndex] || 0;
          const normalized = rawVal / 255;
          const targetHeight = isActive ? Math.max(4, normalized * h * 0.85) : 3;

          // Lerp height
          if (!barHeightsRef.current[i]) barHeightsRef.current[i] = 4;
          barHeightsRef.current[i] += (targetHeight - barHeightsRef.current[i]) * 0.25;
          const barH = barHeightsRef.current[i];

          const x = i * (barWidth + 3) + 2;
          const y = centerY - barH / 2;

          const grad = ctx.createLinearGradient(0, centerY - barH / 2, 0, centerY + barH / 2);
          grad.addColorStop(0, palette.primary);
          grad.addColorStop(0.5, palette.secondary);
          grad.addColorStop(1, palette.accent);

          ctx.fillStyle = grad;
          ctx.globalAlpha = isActive ? 0.9 : 0.25;

          // Draw rounded bar
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barH, [barWidth / 2]);
          ctx.fill();
        }
      }

      // ==========================================
      // DRAW MODE 3: ORB (Radial Organic Sound Aura)
      // ==========================================
      else if (currentMode === 'orb') {
        const cx = width / 2;
        const cy = h / 2;
        const baseRadius = Math.min(h, width) * 0.28;
        const dynamicRadius = baseRadius + (smoothVol * baseRadius * 1.2);

        // Outer ripple rings
        for (let r = 3; r >= 1; r--) {
          const rippleRadius = dynamicRadius + (r * 12 * smoothVol) + (Math.sin(localPhase * 2 + r) * 4);
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(4, rippleRadius), 0, Math.PI * 2);
          ctx.strokeStyle = palette.primary;
          ctx.lineWidth = 1.5;
          ctx.globalAlpha = (0.2 / r) * (isActive ? 1 : 0.2);
          ctx.stroke();
        }

        // Inner glowing orb
        const orbGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, dynamicRadius);
        orbGrad.addColorStop(0, '#ffffff');
        orbGrad.addColorStop(0.4, palette.primary);
        orbGrad.addColorStop(0.8, palette.secondary);
        orbGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, dynamicRadius), 0, Math.PI * 2);
        ctx.fillStyle = orbGrad;
        ctx.globalAlpha = isActive ? 0.85 : 0.3;
        ctx.fill();

        // Pulsating particle sparks around orb
        if (isActive && smoothVol > 0.1) {
          ctx.fillStyle = '#ffffff';
          for (let p = 0; p < 8; p++) {
            const angle = localPhase * 1.5 + (p * (Math.PI / 4));
            const dist = dynamicRadius + 8 + Math.sin(localPhase * 3 + p) * 10;
            const px = cx + Math.cos(angle) * dist;
            const py = cy + Math.sin(angle) * dist;

            ctx.beginPath();
            ctx.arc(px, py, 1.5, 0, Math.PI * 2);
            ctx.globalAlpha = Math.sin(localPhase * 4 + p) * 0.5 + 0.5;
            ctx.fill();
          }
        }
      }

      // ==========================================
      // DRAW MODE 4: COMPACT (Minimalist Pill Rhythm)
      // ==========================================
      else {
        const barCount = 18;
        const barWidth = 2.5;
        const gap = 3;
        const totalW = barCount * (barWidth + gap);
        const startX = (width - totalW) / 2;
        const centerY = h / 2;

        for (let i = 0; i < barCount; i++) {
          const distFromCenter = Math.abs(i - barCount / 2) / (barCount / 2);
          const weight = 1 - distFromCenter * 0.6;
          const wave = Math.sin(localPhase * 3 + i * 0.4) * 0.5 + 0.5;
          const barH = isActive ? Math.max(3, (smoothVol * (h * 0.75) * wave + 3) * weight) : 2.5;

          const x = startX + i * (barWidth + gap);
          const y = centerY - barH / 2;

          ctx.fillStyle = i % 2 === 0 ? palette.primary : palette.secondary;
          ctx.globalAlpha = isActive ? 0.9 : 0.3;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barH, [1.5]);
          ctx.fill();
        }
      }

      ctx.restore();
      animationFrameRef.current = requestAnimationFrame(render);
    };

    animationFrameRef.current = requestAnimationFrame(render);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isActive, currentMode, height, theme, onVolumeChange]);

  return (
    <div className="relative w-full flex flex-col items-center justify-center select-none overflow-hidden group">
      {/* Visualizer Canvas */}
      <div className="relative w-full flex items-center justify-center" style={{ height: `${height}px` }}>
        <canvas
          ref={canvasRef}
          className="w-full h-full block"
          style={{ height: `${height}px` }}
        />

        {/* Center Indicator Badge when recording or speaking */}
        {label && (
          <div className="absolute top-1 left-2 flex items-center gap-1.5 pointer-events-none z-10">
            <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-cyan-400 animate-ping' : 'bg-slate-600'}`} />
            <span className="text-[10px] font-mono font-bold text-slate-300 uppercase tracking-widest drop-shadow-md">
              {label}
            </span>
          </div>
        )}

        {/* Real-time Level Meter in decibels */}
        {isActive && (
          <div className="absolute bottom-1 right-2 flex items-center gap-1 text-[9px] font-mono text-cyan-300/80 bg-slate-950/70 px-1.5 py-0.5 rounded border border-cyan-500/20 pointer-events-none z-10 backdrop-blur-sm">
            <Activity className="w-2.5 h-2.5 text-cyan-400 animate-pulse" />
            <span>{currentDb > 0 ? `${currentDb}%` : 'LIVE'}</span>
          </div>
        )}
      </div>

      {/* Optional Mode Switching Controls */}
      {showControls && (
        <div className="flex items-center justify-between w-full pt-1.5 px-2 text-xs border-t border-white/5">
          <div className="flex items-center gap-1 text-[10px] text-slate-400 font-semibold">
            {type === 'mic' ? (
              <span className="flex items-center gap-1 text-emerald-400">
                <Mic className="w-3 h-3" />
                <span>Microphone Audio</span>
              </span>
            ) : type === 'speaking' ? (
              <span className="flex items-center gap-1 text-amber-400">
                <Volume2 className="w-3 h-3" />
                <span>Voice Speech Output</span>
              </span>
            ) : (
              <span>Audio Idle</span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {(['wave', 'bars', 'orb', 'compact'] as const).map(m => (
              <button
                key={`vis-mode-${m}`}
                type="button"
                onClick={() => setCurrentMode(m)}
                className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase transition-all cursor-pointer ${
                  currentMode === m
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
