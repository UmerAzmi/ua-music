import { memo } from 'react';
import { motion } from 'motion/react';
import { Home, Music2, Disc3, Mic2, Heart } from 'lucide-react';
import type { ViewMode } from '../../types/music';
import { cn } from '../../lib/utils';

interface MobileNavProps {
  activeView: ViewMode;
  onSelectView: (view: ViewMode) => void;
}

const ITEMS: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <Home className="h-5 w-5" /> },
  { id: 'library', label: 'Songs', icon: <Music2 className="h-5 w-5" /> },
  { id: 'albums', label: 'Albums', icon: <Disc3 className="h-5 w-5" /> },
  { id: 'artists', label: 'Artists', icon: <Mic2 className="h-5 w-5" /> },
  { id: 'liked', label: 'Liked', icon: <Heart className="h-5 w-5" /> },
];

export const MobileNav = memo(function MobileNav({ activeView, onSelectView }: MobileNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-2.5 lg:hidden"
      style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))' }}
    >
      <div className="glass-chrome pointer-events-auto mx-auto grid grid-cols-5 items-center rounded-full p-1">
        {ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'font-mono-code relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-full text-[9.5px] font-semibold tracking-[0.05em] uppercase transition-colors',
                active ? 'text-[var(--text)]' : 'text-[var(--text-subtle)]'
              )}
            >
              {active && (
                <motion.span
                  layoutId="mobile-tab-indicator"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="pointer-events-none absolute inset-0.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)]"
                />
              )}
              <span className="relative z-10" aria-hidden="true">
                {item.icon}
              </span>
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
});
