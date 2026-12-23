import { useRef } from 'react';
import { motion } from 'motion/react';
import { Menu, Search, X } from 'lucide-react';
import type { SortKey, ThemeMode, ViewMode } from '../../types/music';
import { cn } from '../../lib/utils';
import { ThemeToggle } from '../ui/ThemeToggle';

interface TopbarProps {
  search: string;
  onSearchChange: (q: string) => void;
  sortKey: SortKey;
  onSortChange: (key: SortKey) => void;
  activeView: ViewMode;
  hasSongs: boolean;
  theme: ThemeMode;
  onToggleTheme: (next: ThemeMode, coords: { x: number; y: number }) => void;
  onOpenMobileMenu: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'title', label: 'Title' },
  { key: 'artist', label: 'Artist' },
  { key: 'album', label: 'Album' },
  { key: 'duration', label: 'Duration' },
];

export function Topbar({
  search,
  onSearchChange,
  sortKey,
  onSortChange,
  activeView,
  hasSongs,
  theme,
  onToggleTheme,
  onOpenMobileMenu,
  searchInputRef,
}: TopbarProps) {
  const showSort =
    hasSongs &&
    ['library', 'liked', 'playlist', 'album-detail', 'artist-detail'].includes(activeView);
  const wrapRef = useRef<HTMLDivElement>(null);

  return (
    <header className="relative z-30 flex shrink-0 flex-wrap items-center gap-2.5 border-b border-[var(--border)] bg-[var(--surface-glass)] px-3.5 py-2.5 backdrop-blur-xl md:flex-nowrap md:gap-4 md:px-6 md:py-3">
      <button
        type="button"
        onClick={onOpenMobileMenu}
        aria-label="Open playlists and vault menu"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] md:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Search Input */}
      <div ref={wrapRef} className="relative flex min-w-0 flex-1 items-center md:min-w-[210px] md:max-w-[440px]">
        <Search
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-subtle)]"
          aria-hidden="true"
        />
        <input
          ref={searchInputRef}
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search songs, artists..."
          aria-label="Search library"
          autoComplete="off"
          spellCheck={false}
          className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--surface-2)] pr-9 pl-10 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none sm:pr-14"
        />
        {search ? (
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              searchInputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="font-mono-code pointer-events-none absolute right-3 hidden rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-subtle)] sm:inline-block">
            /
          </kbd>
        )}
      </div>

      {/* Mobile Theme Toggle stays aligned right of search */}
      <div className="md:hidden">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      {/* Sort Pills + Desktop Theme Toggle */}
      <div className="flex w-full items-center justify-between gap-2 md:ml-auto md:w-auto md:justify-end">
        {showSort && (
          <div
            role="group"
            aria-label="Sort songs"
            className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-1 md:flex-initial"
          >
            {SORT_OPTIONS.map((opt) => {
              const active = sortKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onSortChange(opt.key)}
                  className={cn(
                    'relative shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                    active
                      ? 'text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="sort-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)]"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="hidden md:block">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>
    </header>
  );
}
