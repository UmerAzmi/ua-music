import { useId } from 'react';
import { motion } from 'motion/react';
import { cn } from '../../lib/utils';

interface BracketWaveformProps {
  playing: boolean;
  className?: string;
}

/**
 * Corner-bracketed live curve readout inspired by industrial audio hardware UI.
 */
export function BracketWaveform({ playing, className }: BracketWaveformProps) {
  const gradId = useId();
  return (
    <div
      className={cn(
        'relative flex h-9 w-12 shrink-0 items-center justify-center',
        className
      )}
      aria-hidden="true"
    >
      {/* Crisp corner L-brackets */}
      <span className="absolute top-0 left-0 h-2.5 w-2.5 border-t border-l border-[var(--border-strong)]" />
      <span className="absolute top-0 right-0 h-2.5 w-2.5 border-t border-r border-[var(--border-strong)]" />
      <span className="absolute bottom-0 left-0 h-2.5 w-2.5 border-b border-l border-[var(--border-strong)]" />
      <span className="absolute right-0 bottom-0 h-2.5 w-2.5 border-r border-b border-[var(--border-strong)]" />

      <svg viewBox="0 0 40 24" className="h-5 w-8 overflow-visible" fill="none">
        <defs>
          <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="40" y2="0">
            <stop offset="0%" stopColor="var(--cover-accent, var(--accent))" />
            <stop offset="100%" stopColor="var(--cover-accent-2, var(--accent-bright))" />
          </linearGradient>
        </defs>
        <motion.path
          stroke={`url(#${gradId})`}
          strokeWidth="2.2"
          strokeLinecap="round"
          initial={false}
          animate={
            playing
              ? {
                  d: [
                    'M2 16 Q10 4, 20 12 T38 8',
                    'M2 12 Q10 20, 20 10 T38 14',
                    'M2 16 Q10 4, 20 12 T38 8',
                  ],
                }
              : {
                  d: 'M2 12 Q12 12, 20 12 T38 12',
                }
          }
          transition={
            playing
              ? { duration: 1.9, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.35, ease: 'easeOut' }
          }
        />
      </svg>
    </div>
  );
}
