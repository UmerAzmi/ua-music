import {
  useCallback,
  useEffect,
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

const TWO_PI = Math.PI * 2;

export function WaveformProgressBar({
  progress,
  duration,
  isPlaying,
  onSeek,
  variant = 'dock',
  className,
}: WaveformProgressBarProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const areaPathRef = useRef<SVGPathElement>(null);
  const crestPathRef = useRef<SVGPathElement>(null);
  const [width, setWidth] = useState(320);
  const [dragging, setDragging] = useState(false);
  const [hoverPct, setHoverPct] = useState<number | null>(null);

  // Refs drive the wave at 60-120fps directly on the SVG DOM nodes (zero React re-renders!)
  const phaseRef = useRef(0);
  const ampRef = useRef(isPlaying ? 1 : 0);
  const endXRef = useRef(2);

  const height = variant === 'stage' ? 32 : 24;
  const lineY = variant === 'stage' ? 21 : 16;
  const maxWaveH = variant === 'stage' ? 10 : 7.5;
  const lineThickness = variant === 'stage' ? 3.8 : 3.2;
  const waveFreq = variant === 'stage' ? 0.105 : 0.13;

  const clampedPct = Math.max(0, Math.min(100, progress));
  const fillX = (clampedPct / 100) * Math.max(4, width - 4);
  const endX = Math.max(2, Math.min(width - 2, fillX));
  endXRef.current = endX;

  const writeWavePaths = useCallback(() => {
    const areaEl = areaPathRef.current;
    const crestEl = crestPathRef.current;
    if (!areaEl || !crestEl) return;

    const currentEndX = endXRef.current;
    const currentH = maxWaveH * ampRef.current;

    if (currentH < 0.18 || currentEndX <= 8) {
      areaEl.setAttribute('d', '');
      crestEl.setAttribute('d', '');
      return;
    }

    const p = phaseRef.current;
    const step = 3;
    const parts: string[] = [];

    for (let x = 2; x <= currentEndX; x += step) {
      const edgeLeft = Math.min(1, (x - 2) / 18);
      const edgeRight = Math.min(1, (currentEndX - x) / 18);
      // Smoothstep envelope for silky entry/exit tapering at both ends
      const u = Math.min(edgeLeft, edgeRight);
      const envelope = u * u * (3 - 2 * u);

      // Exact integer phase multipliers guarantee 100% seamless infinite periodicity (zero cutoff snap!)
      const primary = 0.5 + 0.5 * Math.sin(x * waveFreq - p);
      const harmonic = 0.5 + 0.5 * Math.sin(x * (waveFreq * 1.68) + p * 2);
      const y = lineY - (primary * 0.68 + harmonic * 0.32) * currentH * envelope;
      parts.push(`${x === 2 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(2)}`);
    }

    parts.push(`L${currentEndX.toFixed(1)} ${lineY}`);
    const crest = parts.join(' ');
    crestEl.setAttribute('d', crest);
    areaEl.setAttribute('d', `${crest} L2 ${lineY} Z`);
  }, [lineY, maxWaveH, waveFreq]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setWidth(Math.max(120, Math.round(el.clientWidth)));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Recompute wave immediately when progress or width updates (including while paused or dragging)
  useEffect(() => {
    writeWavePaths();
  }, [endX, width, writeWavePaths]);

  // Smooth direct-DOM rAF loop: zero React state updates during playback
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      ampRef.current = 0;
      writeWavePaths();
      return;
    }

    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const targetAmp = isPlaying ? 1 : 0;
      const prev = ampRef.current;
      const diff = targetAmp - prev;
      const next = Math.abs(diff) < 0.01 ? targetAmp : prev + diff * Math.min(1, dt * 8.0);
      ampRef.current = next;

      // Both wave terms use integer multiples of phase (1x and 2x), so modulo 2*PI is mathematically seamless
      if (isPlaying || next > 0.01) {
        phaseRef.current = (phaseRef.current + dt * 3.1) % TWO_PI;
        writeWavePaths();
        raf = requestAnimationFrame(tick);
      } else {
        writeWavePaths();
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, writeWavePaths]);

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

  const gradId = variant === 'stage' ? 'cover-bar-grad-stage' : 'cover-bar-grad-dock';
  const thumbX = Math.max(3, Math.min(width - 3, endX));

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
          {/* userSpaceOnUse guarantees horizontal straight lines always render cleanly even when height=0 */}
          <linearGradient
            id={gradId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2={Math.max(4, width)}
            y2="0"
          >
            <stop offset="0%" stopColor="var(--cover-accent, var(--accent))" />
            <stop offset="55%" stopColor="var(--cover-accent-2, var(--accent-bright))" />
            <stop offset="100%" stopColor="var(--cover-accent, var(--accent))" />
          </linearGradient>
        </defs>

        {/* Full unplayed baseline track */}
        <line
          x1={2}
          y1={lineY}
          x2={Math.max(4, width - 2)}
          y2={lineY}
          stroke="var(--border-strong)"
          strokeWidth={lineThickness}
          strokeLinecap="round"
        />

        {/* Animated wave ribbon sitting on top of the plain progress line (updated directly via refs) */}
        <path ref={areaPathRef} d="" fill={`url(#${gradId})`} opacity={0.34} />
        <path
          ref={crestPathRef}
          d=""
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={variant === 'stage' ? 1.8 : 1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.92}
        />

        {/* Solid straight played line (always visible, paused or playing) */}
        <line
          x1={2}
          y1={lineY}
          x2={endX}
          y2={lineY}
          stroke={`url(#${gradId})`}
          strokeWidth={lineThickness}
          strokeLinecap="round"
        />

        {/* Playhead handle centered on the straight line */}
        <rect
          x={thumbX - 2.5}
          y={lineY - (variant === 'stage' ? 7 : 5.5)}
          width={5}
          height={variant === 'stage' ? 14 : 11}
          rx={2.5}
          fill="#FFFFFF"
          stroke="var(--cover-accent, var(--accent))"
          strokeWidth={1.4}
          className="transition-transform duration-150 group-hover:scale-115"
          style={{
            transformOrigin: `${thumbX}px ${lineY}px`,
            filter: 'drop-shadow(0 0 6px var(--cover-glow, var(--accent-glow)))',
          }}
        />
      </svg>
    </div>
  );
}
