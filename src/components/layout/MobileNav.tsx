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

export function MobileNav({ activeView, onSelectView }: MobileNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="relative z-40 grid grid-cols-5 items-center border-t border-[var(--border)] bg-[var(--surface-glass)] backdrop-blur-2xl md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {ITEMS.map((item) => {
        const active = activeView === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectView(item.id)}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
              active ? 'text-[var(--accent-bright)] font-semibold' : 'text-[var(--text-subtle)]'
            )}
          >
            {active && (
              <motion.span
                layoutId="mobile-tab-indicator"
                transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                className="absolute top-0 h-[2.5px] w-9 rounded-full bg-[var(--accent)] shadow-[0_2px_10px_var(--accent-glow)]"
              />
            )}
            <span aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
