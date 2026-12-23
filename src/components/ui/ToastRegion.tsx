import { motion, AnimatePresence } from 'motion/react';
import type { ToastMessage } from '../../types/music';
import { cn } from '../../lib/utils';

interface ToastRegionProps {
  toasts: ToastMessage[];
}

export function ToastRegion({ toasts }: ToastRegionProps) {
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed right-4 bottom-36 left-4 z-[1300] flex flex-col items-end gap-2 md:bottom-28 md:left-auto md:right-6"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="pointer-events-auto flex w-full max-w-[340px] items-center gap-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--text)] shadow-[var(--shadow-lg)] md:w-auto"
          >
            <span
              aria-hidden="true"
              className={cn(
                'h-2 w-2 shrink-0 rounded-full',
                toast.variant === 'success' && 'bg-[var(--success)]',
                toast.variant === 'error' && 'bg-[var(--danger)]',
                (!toast.variant || toast.variant === 'default') && 'bg-[var(--accent)]'
              )}
            />
            <span>{toast.text}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
