import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

interface AlphaFastScrollerProps {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  labels: string[]; // Ordered labels matching the current list (e.g. ["A", "A", "B", ...] or ["2:10", ...])
  active: boolean;
  resetKey: string;
}

/**
 * Mobile/touch drag-to-scroll fast scrollbar with a frosted floating alphabet bubble.
 */
export function AlphaFastScroller({
  scrollRef,
  labels,
  active,
  resetKey,
}: AlphaFastScrollerProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pct, setPct] = useState(0);
  const [canScroll, setCanScroll] = useState(false);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !active) {
      setCanScroll(false);
      return;
    }

    function updateMetrics() {
      if (!el) return;
      const max = el.scrollHeight - el.clientHeight;
      const scrollable = max > 260 && labels.length >= 10;
      setCanScroll(scrollable);
      if (max > 0) {
        setPct(Math.max(0, Math.min(1, el.scrollTop / max)));
      }
    }

    function onScroll() {
      updateMetrics();
      setVisible(true);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
      }, 1350);
    }

    updateMetrics();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', updateMetrics);
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', updateMetrics);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [scrollRef, active, labels.length, resetKey]);

  function scrubFromClientY(clientY: number) {
    const rail = railRef.current;
    const el = scrollRef.current;
    if (!rail || !el) return;
    const rect = rail.getBoundingClientRect();
    const next = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    setPct(next);
    const max = el.scrollHeight - el.clientHeight;
    if (max > 0) {
      el.scrollTop = next * max;
    }
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    scrubFromClientY(e.clientY);
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    e.preventDefault();
    scrubFromClientY(e.clientY);
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
    setDragging(false);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setVisible(false), 1200);
  }

  if (!active || !canScroll) return null;

  const idx = Math.min(labels.length - 1, Math.max(0, Math.round(pct * (labels.length - 1))));
  const currentLabel = labels[idx] || '#';

  return (
    <div
      className={cn(
        'pointer-events-none fixed top-[128px] right-1 bottom-[158px] z-35 flex w-8 justify-end transition-opacity duration-250 lg:hidden',
        visible || dragging ? 'opacity-100' : 'opacity-45'
      )}
    >
      <div
        ref={railRef}
        role="slider"
        aria-label="Fast scroll by letter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct * 100)}
        aria-valuetext={currentLabel}
        tabIndex={-1}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="pointer-events-auto relative h-full w-7 touch-none select-none"
      >
        {/* Subtle vertical track line */}
        <span
          aria-hidden="true"
          className={cn(
            'absolute top-2 right-[5px] bottom-2 w-[2px] rounded-full bg-[var(--border-strong)] transition-opacity duration-200',
            dragging ? 'opacity-90' : 'opacity-45'
          )}
        />

        {/* Draggable Pill Thumb */}
        <div
          aria-hidden="true"
          className={cn(
            'absolute right-[2px] flex h-11 w-[8px] -translate-y-1/2 items-center justify-center rounded-full border border-white/25 transition-[width,background,box-shadow] duration-150',
            dragging
              ? 'right-[1px] w-[10px] bg-[var(--accent)] shadow-[0_4px_14px_var(--accent-glow)]'
              : 'bg-[var(--text-muted)]/75'
          )}
          style={{ top: `${Math.max(5, Math.min(95, pct * 100))}%` }}
        />

        {/* Floating Frosted Alphabet / Duration Bubble aligned directly beside thumb */}
        <AnimatePresence>
          {dragging && (
            <motion.div
              initial={{ opacity: 0, scale: 0.72, x: 10 }}
              animate={{ opacity: 1, scale: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.78, x: 8 }}
              transition={{ duration: 0.12 }}
              className="glass-chrome pointer-events-none absolute right-10 z-50 flex min-w-[54px] -translate-y-1/2 items-center justify-center rounded-2xl px-3 py-2"
              style={{
                top: `${Math.max(5, Math.min(95, pct * 100))}%`,
              }}
            >
              <span
                className={cn(
                  'font-display font-extrabold text-[var(--text)]',
                  currentLabel.length > 2 ? 'font-mono-code text-sm' : 'text-2xl leading-none'
                )}
              >
                {currentLabel}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
