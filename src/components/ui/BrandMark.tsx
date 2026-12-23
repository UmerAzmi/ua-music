import { cn } from '../../lib/utils';

interface BrandMarkProps {
  className?: string;
  playing?: boolean;
}

export function BrandMark({ className, playing = false }: BrandMarkProps) {
  return (
    <div
      className={cn(
        'relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-[#0b0b0f] shadow-[0_4px_18px_var(--accent-glow)]',
        className
      )}
      aria-hidden="true"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-75"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(225,29,72,0.42) 0%, transparent 72%)',
        }}
      />
      <svg viewBox="0 0 40 40" className="relative z-10 h-6 w-6" fill="none">
        <circle
          cx="20"
          cy="20"
          r="15.5"
          stroke="var(--accent-bright)"
          strokeOpacity="0.32"
          strokeWidth="1.2"
        />
        <circle
          cx="20"
          cy="20"
          r="11.2"
          stroke="var(--accent-bright)"
          strokeOpacity="0.52"
          strokeWidth="1.1"
        />
        <rect
          x="10"
          y="16"
          width="3.4"
          height="8"
          rx="1.7"
          fill="var(--accent)"
          className={cn(playing && 'eq-bar')}
        />
        <rect
          x="15.5"
          y="11"
          width="3.4"
          height="18"
          rx="1.7"
          fill="#FFFFFF"
          className={cn(playing && 'eq-bar')}
          style={{ animationDelay: '0.16s' }}
        />
        <rect
          x="21"
          y="8.5"
          width="3.4"
          height="23"
          rx="1.7"
          fill="var(--accent-bright)"
          className={cn(playing && 'eq-bar')}
          style={{ animationDelay: '0.32s' }}
        />
        <rect
          x="26.5"
          y="13.5"
          width="3.4"
          height="13"
          rx="1.7"
          fill="rgba(255,255,255,0.9)"
          className={cn(playing && 'eq-bar')}
          style={{ animationDelay: '0.24s' }}
        />
        <circle cx="31.5" cy="9.5" r="1.8" fill="var(--accent-bright)" />
      </svg>
    </div>
  );
}
