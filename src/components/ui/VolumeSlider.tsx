import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cn } from '../../lib/utils';

interface VolumeSliderProps {
  value: number; // 0..1
  muted: boolean;
  onChange: (val: number) => void;
  className?: string;
}

export function VolumeSlider({
  value,
  muted,
  onChange,
  className,
}: VolumeSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const effective = muted ? 0 : Math.max(0, Math.min(1, value));
  const pct = Math.round(effective * 100);

  function valueFromClientX(clientX: number): number {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return effective;
    const ratio = (clientX - rect.left) / rect.width;
    return Math.round(Math.max(0, Math.min(1, ratio)) * 100) / 100;
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    onChange(valueFromClientX(e.clientX));
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    onChange(valueFromClientX(e.clientX));
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(1, Math.round((effective + 0.05) * 100) / 100));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(0, Math.round((effective - 0.05) * 100) / 100));
    }
  }

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label="Volume"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={cn(
        'group relative flex h-6 cursor-pointer touch-none select-none items-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--cover-accent,var(--accent-bright))]',
        className
      )}
    >
      {/* Background unfilled bar */}
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-strong)]">
        {/* Filled active gradient progress */}
        <div
          className="h-full rounded-full transition-[background] duration-500"
          style={{
            width: `${pct}%`,
            background:
              'linear-gradient(90deg, var(--cover-accent, var(--accent)), var(--cover-accent-2, var(--accent-bright)))',
          }}
        />
      </div>

      {/* Interactive thumb */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 bg-white transition-transform duration-150 group-hover:scale-125',
          dragging && 'scale-125'
        )}
        style={{
          left: `${pct}%`,
          boxShadow: '0 0 8px var(--cover-glow, var(--accent-glow))',
        }}
      />
    </div>
  );
}
