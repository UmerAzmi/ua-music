import { useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

interface TooltipProps {
  content: string;
  children: ReactNode;
  position?: 'top' | 'bottom';
  align?: 'center' | 'end';
  className?: string;
  disabled?: boolean;
}

export function Tooltip({
  content,
  children,
  position = 'top',
  align = 'center',
  className,
  disabled = false,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);

  return (
    <span
      className={cn('relative inline-flex', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      <AnimatePresence>
        {visible && !disabled && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: position === 'top' ? 5 : -5, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: position === 'top' ? 4 : -4, scale: 0.94 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'pointer-events-none absolute z-[140] whitespace-nowrap rounded-lg bg-[var(--text)] px-2.5 py-1 text-xs font-semibold text-[var(--bg)] shadow-[var(--shadow-md)]',
              align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2',
              position === 'top' ? 'bottom-[calc(100%+9px)]' : 'top-[calc(100%+9px)]'
            )}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
