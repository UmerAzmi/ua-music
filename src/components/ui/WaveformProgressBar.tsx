import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { fmtTime, cn } from '../../lib/utils';

interface WaveformProgressBarProps {
  progress: number; // 0..100
  duration: number; // seconds
  isPlaying: boolean;
  onSeek: (pct: number) => void;
  variant?: 'dock' | 'stage';
  className?: string;
}

export function WaveformProgressBar({
  progress,
  duration,
  isPlaying,
  onSeek,
  variant = 'dock',
  className,
}: WaveformProgressBarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [phase, setPhase] = useState(0);
  const [amp, setAmp] = useState(isPlaying ? 1 : 0);
  const [dragging, setDragging] = useState(false);
  const [hoverPct, setHoverPct] = useState<number | null>(null);

  const height = variant === 'stage' ? 30 : 20;
  const midY = height / 2;
  const maxAmp = variant === 'stage' ? 4.2 : 3.0;
  const waveFreq = variant === 'stage' ? 0.14 : 0.17;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(Math.max(120, Math.round(el.clientWidth)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Animate wave phase when playing, ease amplitude smoothly to 0 when paused
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setAmp(0);
      return;
    }

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const targetAmp = isPlaying ? 1 : 0;

      setAmp((prev) => {
        const diff = targetAmp - prev;
        if (Math.abs(diff) < 0.015) return targetAmp;
        return prev + diff * Math.min(1, dt * 8);
      });

      if (isPlaying) {
        setPhase((p) => (p + dt * 5.2) % (Math.PI * 2));
      }

      if (isPlaying || Math.abs(targetAmp - amp) >= 0.015) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  const clampedPct = Math.max(0, Math.min(100, progress));
  const fillX = (clampedPct / 100) * width;

  // Build expressive wavy SVG path for played segment
  const playedPath = useMemo(() => {
    const endX = Math.max(2, fillX);
    const currentAmp = maxAmp * amp;
    if (currentAmp < 0.15) {
      return `M 2 ${midY} L ${endX.toFixed(1)} ${midY}`;
    }

    const step = 4;
    const pts: string[] = [];
    for (let x = 2; x <= endX; x += step) {
      // Smooth envelope at start and playhead so endpoints sit cleanly centered
      const edgeLeft = Math.min(1, x / 14);
      const edgeRight = Math.min(1, (endX - x) / 14);
      const envelope = Math.min(edgeLeft, edgeRight);
      const y = midY + Math.sin(x * waveFreq - phase) * currentAmp * envelope;
      pts.push(`${x === 2 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(2)}`);
    }
    pts.push(`L ${endX.toFixed(1)} ${midY}`);
    return pts.join(' ');
  }, [fillX, amp, phase, maxAmp, midY, waveFreq]);

  function pctFromEvent(clientX: number): number {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    const pct = pctFromEvent(e.clientX);
    setHoverPct(pct);
    onSeek(pct);
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const pct = pctFromEvent(e.clientX);
    setHoverPct(pct);
    if (dragging) {
      onSeek(pct);
    }
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeek(Math.min(100, clampedPct + 3));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeek(Math.max(0, clampedPct - 3));
    }
  }

  const gradId = variant === 'stage' ? 'wave-grad-stage' : 'wave-grad-dock';

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label="Playback position"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clampedPct)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => {
        if (!dragging) setHoverPct(null);
      }}
      onKeyDown={handleKeyDown}
      className={cn(
        'group relative flex flex-1 cursor-pointer select-none items-center touch-none',
        className
      )}
      style={{ height }}
    >
      {/* Hover preview timestamp */}
      {hoverPct !== null && duration > 0 && (
        <div
          className="font-mono-code pointer-events-none absolute -top-7 z-20 -translate-x-1/2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text)] shadow-[var(--shadow-sm)]"
          style={{ left: `${hoverPct}%` }}
        >
          {fmtTime((hoverPct / 100) * duration)}
        </div>
      )}

      <svg
        width="100%"
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--accent-deep)" />
            <stop offset="65%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-bright)" />
          </linearGradient>
        </defs>

        {/* Unplayed track */}
        <line
          x1={Math.max(2, fillX)}
          y1={midY}
          x2={Math.max(2, width - 2)}
          y2={midY}
          stroke="var(--border-strong)"
          strokeWidth={variant === 'stage' ? 4 : 3}
          strokeLinecap="round"
        />

        {/* Played animated wave path */}
        <path
          d={playedPath}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={variant === 'stage' ? 4 : 3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Subtle glowing playhead pill */}
        <rect
          x={Math.max(0, Math.min(width - 6, fillX - 3))}
          y={midY - (variant === 'stage' ? 8 : 6)}
          width={6}
          height={variant === 'stage' ? 16 : 12}
          rx={3}
          fill="#FFFFFF"
          stroke="var(--accent)"
          strokeWidth={1.5}
          className="transition-transform duration-150 group-hover:scale-110"
          style={{
            transformOrigin: `${fillX}px ${midY}px`,
            filter: 'drop-shadow(0 0 6px var(--accent-glow))',
          }}
        />
      </svg>
    </div>
  );
}
