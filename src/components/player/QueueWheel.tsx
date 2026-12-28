import { useMemo, useRef, useState, type WheelEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Music2 } from 'lucide-react';
import type { Song } from '../../types/music';
import { cn } from '../../lib/utils';

interface QueueWheelProps {
  queue: string[];
  queuePos: number;
  playing: boolean;
  getSongById: (id?: string | null) => Song | null;
  onJumpQueue: (idx: number) => void;
  onPrev: () => void;
  onNext: () => void;
  className?: string;
}

interface SlotGeometry {
  x: number;
  y: number;
  size: number;
  opacity: number;
  zIndex: number;
}

const SLOT_GEOMETRY: Record<number, SlotGeometry> = {
  [-3]: { x: 86, y: -176, size: 34, opacity: 0.30, zIndex: 5 },
  [-2]: { x: 58, y: -132, size: 42, opacity: 0.56, zIndex: 10 },
  [-1]: { x: 28, y: -78, size: 54, opacity: 0.84, zIndex: 15 },
  [0]: { x: 0, y: 0, size: 78, opacity: 1.0, zIndex: 25 },
  [1]: { x: 28, y: 78, size: 54, opacity: 0.84, zIndex: 15 },
  [2]: { x: 58, y: 132, size: 42, opacity: 0.56, zIndex: 10 },
  [3]: { x: 86, y: 176, size: 34, opacity: 0.30, zIndex: 5 },
};

const WHEEL_HEIGHT = 440;
const CENTER_Y = WHEEL_HEIGHT / 2;

export function QueueWheel({
  queue,
  queuePos,
  playing,
  getSongById,
  onJumpQueue,
  onPrev,
  onNext,
  className,
}: QueueWheelProps) {
  const lastWheelRef = useRef(0);
  const [hoveredSong, setHoveredSong] = useState<Song | null>(null);

  const items = useMemo(() => {
    const out: { song: Song; queueIdx: number; offset: number }[] = [];
    if (!queue.length) return out;
    const safePos = Math.max(0, Math.min(queue.length - 1, queuePos));
    for (let offset = -3; offset <= 3; offset++) {
      const idx = safePos + offset;
      if (idx < 0 || idx >= queue.length) continue;
      const s = getSongById(queue[idx]);
      if (s) out.push({ song: s, queueIdx: idx, offset });
    }
    return out;
  }, [queue, queuePos, getSongById]);

  const canPrev = queuePos > 0;
  const canNext = queuePos >= 0 && queuePos < queue.length - 1;

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    if (Math.abs(e.deltaY) < 6) return;
    e.preventDefault();
    e.stopPropagation();
    const now = Date.now();
    if (now - lastWheelRef.current < 210) return;
    lastWheelRef.current = now;
    if (e.deltaY > 0 && canNext) onNext();
    else if (e.deltaY < 0 && canPrev) onPrev();
  }

  if (items.length === 0) return null;

  return (
    <div
      aria-label="Interactive queue wheel"
      onWheel={handleWheel}
      className={cn(
        'relative flex h-[440px] w-[144px] shrink-0 flex-col items-center justify-center select-none',
        className
      )}
    >
      {/* Delicate curved orbital track guide behind wheel items */}
      <svg
        aria-hidden="true"
        viewBox="0 0 144 440"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
      >
        <path
          d="M 103 30 Q -4 220 103 410"
          stroke="var(--border-strong)"
          strokeWidth="1"
          strokeDasharray="3 5"
          opacity="0.7"
        />
        <circle
          cx="39"
          cy={CENTER_Y}
          r="46"
          stroke="var(--cover-accent, var(--accent))"
          strokeWidth="1"
          opacity="0.22"
        />
      </svg>

      {/* Top micro step button (Previous) */}
      <button
        type="button"
        onClick={onPrev}
        disabled={!canPrev}
        aria-label="Previous song in queue"
        className="glass-chrome absolute -top-5 right-5 z-30 flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-all hover:border-[var(--accent-border)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-25"
      >
        <ChevronUp className="h-4 w-4" aria-hidden="true" />
      </button>

      {/* Subtle header tag near the left center when hovering or idle */}
      <div className="pointer-events-none absolute top-3 left-0 z-30 flex flex-col items-start">
        <span className="font-mono-code text-[9.5px] font-bold tracking-[0.16em] text-[var(--text-subtle)] uppercase">
          Queue
        </span>
        <span className="font-mono-code mt-0.5 text-[9.5px] font-semibold text-[var(--cover-accent-2,var(--accent-bright))]">
          {Math.min(queuePos + 1, queue.length)}/{queue.length}
        </span>
      </div>

      {/* Wheel Items */}
      <div className="relative h-full w-full">
        <AnimatePresence initial={false}>
          {items.map(({ song, queueIdx, offset }) => {
            const slot = SLOT_GEOMETRY[offset];
            if (!slot) return null;
            const isCurrent = offset === 0;
            const topPos = CENTER_Y + slot.y - slot.size / 2;
            const roleLabel = isCurrent
              ? 'Now playing'
              : offset < 0
              ? `Previous ${Math.abs(offset)}`
              : `Up next ${offset}`;

            return (
              <motion.button
                key={`${queueIdx}-${song.id}`}
                type="button"
                aria-label={`${roleLabel}: ${song.title} by ${song.artist || 'Unknown'}`}
                aria-current={isCurrent ? 'true' : undefined}
                title={`${song.title} - ${song.artist || 'Unknown'}`}
                onClick={() => {
                  if (!isCurrent) onJumpQueue(queueIdx);
                }}
                onMouseEnter={() => setHoveredSong(song)}
                onMouseLeave={() => setHoveredSong(null)}
                initial={{
                  opacity: 0,
                  scale: 0.6,
                  x: slot.x + 18,
                  y: topPos + (offset >= 0 ? 20 : -20),
                }}
                animate={{
                  opacity: slot.opacity,
                  scale: 1,
                  x: slot.x,
                  y: topPos,
                  width: slot.size,
                  height: slot.size,
                }}
                exit={{
                  opacity: 0,
                  scale: 0.55,
                  x: slot.x + 22,
                  y: topPos,
                }}
                whileHover={
                  isCurrent
                    ? { scale: 1.04 }
                    : { scale: 1.12, opacity: 1 }
                }
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  zIndex: slot.zIndex,
                }}
                className={cn(
                  'group flex items-center justify-center overflow-hidden bg-[var(--surface-2)] transition-[border-color,box-shadow]',
                  isCurrent
                    ? 'cursor-default rounded-2xl border-2 border-[var(--cover-accent,var(--accent))] shadow-[0_14px_34px_rgba(0,0,0,0.45)]'
                    : 'cursor-pointer rounded-xl border border-[var(--border-strong)] shadow-[var(--shadow-sm)] hover:border-[var(--cover-accent,var(--accent))]'
                )}
              >
                {song.cover ? (
                  <img
                    src={song.cover}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Music2
                    className={cn(
                      'text-[var(--text-subtle)]',
                      isCurrent ? 'h-6 w-6' : 'h-4 w-4'
                    )}
                    aria-hidden="true"
                  />
                )}

                {/* Tiny active indicator badge on the expanded current wheel item */}
                {isCurrent && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 bottom-1.5 flex items-center gap-[2px] rounded-full bg-black/65 px-1.5 py-1 backdrop-blur-sm"
                  >
                    {[0, 0.16, 0.32].map((d, b) => (
                      <span
                        key={b}
                        className={cn(
                          'eq-bar w-[2px] rounded-full bg-white',
                          !playing && 'eq-bar-paused'
                        )}
                        style={{ height: `${[5, 9, 6][b]}px`, animationDelay: `${d}s` }}
                      />
                    ))}
                  </span>
                )}
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Subtle hover caption floating cleanly below the wheel arc */}
      <AnimatePresence>
        {hoveredSong && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 2 }}
            transition={{ duration: 0.14 }}
            className="glass-chrome pointer-events-none absolute -bottom-16 left-1/2 z-40 w-[180px] -translate-x-1/2 rounded-xl px-2.5 py-1.5 text-center"
          >
            <div className="truncate text-[11px] font-semibold text-[var(--text)]">
              {hoveredSong.title}
            </div>
            <div className="truncate text-[10px] text-[var(--text-muted)]">
              {hoveredSong.artist || 'Unknown'}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom micro step button (Next) */}
      <button
        type="button"
        onClick={onNext}
        disabled={!canNext}
        aria-label="Next song in queue"
        className="glass-chrome absolute right-5 -bottom-5 z-30 flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-all hover:border-[var(--accent-border)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-25"
      >
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

const STRIP_WIDTH = 540;
const STRIP_HEIGHT = 132;
const STRIP_CENTER_X = STRIP_WIDTH / 2;
const STRIP_CENTER_Y = 46;

const STRIP_SLOTS: Record<number, SlotGeometry> = {
  [-3]: { x: -202, y: 46, size: 30, opacity: 0.30, zIndex: 5 },
  [-2]: { x: -150, y: 26, size: 38, opacity: 0.56, zIndex: 10 },
  [-1]: { x: -84, y: 10, size: 50, opacity: 0.84, zIndex: 15 },
  [0]: { x: 0, y: 0, size: 68, opacity: 1.0, zIndex: 25 },
  [1]: { x: 84, y: 10, size: 50, opacity: 0.84, zIndex: 15 },
  [2]: { x: 150, y: 26, size: 38, opacity: 0.56, zIndex: 10 },
  [3]: { x: 202, y: 46, size: 30, opacity: 0.30, zIndex: 5 },
};

/**
 * Horizontal curved orbital queue wheel for tablet/medium viewports (850px-1279px),
 * mirroring the desktop QueueWheel along the bottom of the stage.
 */
export function QueueStrip({
  queue,
  queuePos,
  playing,
  getSongById,
  onJumpQueue,
  onPrev,
  onNext,
  className,
}: QueueWheelProps) {
  const lastWheelRef = useRef(0);
  const [hoveredSong, setHoveredSong] = useState<Song | null>(null);

  const items = useMemo(() => {
    const out: { song: Song; queueIdx: number; offset: number }[] = [];
    if (!queue.length) return out;
    const safePos = Math.max(0, Math.min(queue.length - 1, queuePos));
    for (let offset = -3; offset <= 3; offset++) {
      const idx = safePos + offset;
      if (idx < 0 || idx >= queue.length) continue;
      const s = getSongById(queue[idx]);
      if (s) out.push({ song: s, queueIdx: idx, offset });
    }
    return out;
  }, [queue, queuePos, getSongById]);

  const canPrev = queuePos > 0;
  const canNext = queuePos >= 0 && queuePos < queue.length - 1;

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 6) return;
    e.preventDefault();
    e.stopPropagation();
    const now = Date.now();
    if (now - lastWheelRef.current < 210) return;
    lastWheelRef.current = now;
    if (delta > 0 && canNext) onNext();
    else if (delta < 0 && canPrev) onPrev();
  }

  if (items.length === 0) return null;

  return (
    <div
      aria-label="Interactive queue wheel"
      onWheel={handleWheel}
      className={cn(
        'relative flex h-[132px] w-[540px] max-w-full shrink-0 items-center justify-center select-none',
        className
      )}
    >
      {/* Delicate curved orbital track guide arching across the bottom */}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${STRIP_WIDTH} ${STRIP_HEIGHT}`}
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
      >
        <path
          d="M 48 102 Q 270 -10 492 102"
          stroke="var(--border-strong)"
          strokeWidth="1"
          strokeDasharray="3 5"
          opacity="0.7"
        />
        <circle
          cx={STRIP_CENTER_X}
          cy={STRIP_CENTER_Y}
          r="41"
          stroke="var(--cover-accent, var(--accent))"
          strokeWidth="1"
          opacity="0.22"
        />
      </svg>

      {/* Left micro step button (Previous) */}
      <button
        type="button"
        onClick={onPrev}
        disabled={!canPrev}
        aria-label="Previous song in queue"
        className="glass-chrome absolute bottom-4 left-2 z-30 flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-all hover:border-[var(--accent-border)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-25"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      {/* Wheel Items */}
      <div className="relative h-full w-full">
        <AnimatePresence initial={false}>
          {items.map(({ song, queueIdx, offset }) => {
            const slot = STRIP_SLOTS[offset];
            if (!slot) return null;
            const isCurrent = offset === 0;
            const leftPos = STRIP_CENTER_X + slot.x - slot.size / 2;
            const topPos = STRIP_CENTER_Y + slot.y - slot.size / 2;
            const roleLabel = isCurrent
              ? 'Now playing'
              : offset < 0
              ? `Previous ${Math.abs(offset)}`
              : `Up next ${offset}`;

            return (
              <motion.button
                key={`${queueIdx}-${song.id}`}
                type="button"
                aria-label={`${roleLabel}: ${song.title} by ${song.artist || 'Unknown'}`}
                aria-current={isCurrent ? 'true' : undefined}
                title={`${song.title} - ${song.artist || 'Unknown'}`}
                onClick={() => {
                  if (!isCurrent) onJumpQueue(queueIdx);
                }}
                onMouseEnter={() => setHoveredSong(song)}
                onMouseLeave={() => setHoveredSong(null)}
                initial={{
                  opacity: 0,
                  scale: 0.6,
                  x: leftPos + (offset >= 0 ? 18 : -18),
                  y: topPos + 14,
                }}
                animate={{
                  opacity: slot.opacity,
                  scale: 1,
                  x: leftPos,
                  y: topPos,
                  width: slot.size,
                  height: slot.size,
                }}
                exit={{
                  opacity: 0,
                  scale: 0.55,
                  x: leftPos,
                  y: topPos + 18,
                }}
                whileHover={
                  isCurrent
                    ? { scale: 1.04 }
                    : { scale: 1.12, opacity: 1 }
                }
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  zIndex: slot.zIndex,
                }}
                className={cn(
                  'group flex items-center justify-center overflow-hidden bg-[var(--surface-2)] transition-[border-color,box-shadow]',
                  isCurrent
                    ? 'cursor-default rounded-2xl border-2 border-[var(--cover-accent,var(--accent))] shadow-[0_12px_30px_rgba(0,0,0,0.45)]'
                    : 'cursor-pointer rounded-xl border border-[var(--border-strong)] shadow-[var(--shadow-sm)] hover:border-[var(--cover-accent,var(--accent))]'
                )}
              >
                {song.cover ? (
                  <img
                    src={song.cover}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Music2
                    className={cn(
                      'text-[var(--text-subtle)]',
                      isCurrent ? 'h-6 w-6' : 'h-4 w-4'
                    )}
                    aria-hidden="true"
                  />
                )}

                {isCurrent && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 bottom-1.5 flex items-center gap-[2px] rounded-full bg-black/65 px-1.5 py-1 backdrop-blur-sm"
                  >
                    {[0, 0.16, 0.32].map((d, b) => (
                      <span
                        key={b}
                        className={cn(
                          'eq-bar w-[2px] rounded-full bg-white',
                          !playing && 'eq-bar-paused'
                        )}
                        style={{ height: `${[5, 8, 5.5][b]}px`, animationDelay: `${d}s` }}
                      />
                    ))}
                  </span>
                )}
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Subtle Queue counter / hovered track caption tucked cleanly inside the arch pocket */}
      <div className="pointer-events-none absolute bottom-1 left-1/2 z-30 flex h-10 w-[220px] -translate-x-1/2 items-center justify-center">
        <AnimatePresence mode="wait">
          {hoveredSong ? (
            <motion.div
              key={hoveredSong.id}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={{ duration: 0.12 }}
              className="glass-chrome max-w-full rounded-xl px-3 py-1 text-center"
            >
              <div className="truncate text-[11px] leading-tight font-semibold text-[var(--text)]">
                {hoveredSong.title}
              </div>
              <div className="truncate text-[9.5px] leading-tight text-[var(--text-muted)]">
                {hoveredSong.artist || 'Unknown'}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="queue-counter"
              initial={{ opacity: 0, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 2 }}
              transition={{ duration: 0.12 }}
              className="flex items-center gap-1.5"
            >
              <span className="font-mono-code text-[9.5px] font-bold tracking-[0.16em] text-[var(--text-subtle)] uppercase">
                Queue
              </span>
              <span className="font-mono-code text-[9.5px] font-semibold text-[var(--cover-accent-2,var(--accent-bright))]">
                {Math.min(queuePos + 1, queue.length)}/{queue.length}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right micro step button (Next) */}
      <button
        type="button"
        onClick={onNext}
        disabled={!canNext}
        aria-label="Next song in queue"
        className="glass-chrome absolute right-2 bottom-4 z-30 flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] transition-all hover:border-[var(--accent-border)] hover:text-[var(--text)] disabled:cursor-not-allowed disabled:opacity-25"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
