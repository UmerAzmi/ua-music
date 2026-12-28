import { motion, AnimatePresence } from 'motion/react';
import type { ToastMessage } from '../../types/music';
import { cn } from '../../lib/utils';

interface ToastRegionProps {
  toasts: ToastMessage[];
  /** Shifts slightly lower on mobile when Now Playing covers the top bar */
  stageOpen?: boolean;
}

export function ToastRegion({ toasts, stageOpen = false }: ToastRegionProps) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className={cn(
        'pointer-events-none fixed right-4 left-4 z-[1300] flex flex-col items-center gap-2 md:top-auto md:right-6 md:bottom-28 md:left-auto md:items-end',
        stageOpen ? 'top-14' : 'top-[76px]'
      )}
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: -12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="glass-chrome pointer-events-auto flex max-w-[320px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-[var(--text)] md:text-sm"
          >
            <span
              aria-hidden="true"
              className={cn(
                'h-2 w-2 shrink-0 rounded-full',
                toast.variant === 'success' && 'bg-[var(--success)]',
                toast.variant === 'error' && 'bg-[var(--danger)]',
                (!toast.variant || toast.variant === 'default') && 'bg-[var(--cover-accent,var(--accent))]'
              )}
            />
            <span className="truncate">{toast.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
