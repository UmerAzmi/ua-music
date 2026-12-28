import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown,
  ListMusic,
  Lock,
  Menu,
  Plus,
  Search,
  Shuffle,
  X,
} from 'lucide-react';
import type { Playlist, SortKey, ThemeMode, ViewMode } from '../../types/music';
import { cn } from '../../lib/utils';
import { BrandMark } from '../ui/BrandMark';
import { ThemeToggle } from '../ui/ThemeToggle';

interface TopNavBarProps {
  activeView: ViewMode;
  activePlaylistId: string | null;
  playlists: Playlist[];
  likedCount: number;
  playing: boolean;
  hasVault: boolean;
  search: string;
  onSearchChange: (q: string) => void;
  sortKey: SortKey;
  onSortChange: (key: SortKey) => void;
  hasSongs: boolean;
  theme: ThemeMode;
  onToggleTheme: (next: ThemeMode, coords: { x: number; y: number }) => void;
  onSelectView: (view: ViewMode) => void;
  onSelectPlaylist: (id: string) => void;
  onNewPlaylist: () => void;
  onLockVault: () => void;
  onShuffleAll: () => void;
  onOpenMobileMenu: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

const NAV_TABS: { id: ViewMode; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'library', label: 'Songs' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
  { id: 'liked', label: 'Liked' },
];

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'title', label: 'Title' },
  { key: 'artist', label: 'Artist' },
  { key: 'album', label: 'Album' },
  { key: 'duration', label: 'Duration' },
];

export function TopNavBar({
  activeView,
  activePlaylistId,
  playlists,
  likedCount,
  playing,
  hasVault,
  search,
  onSearchChange,
  sortKey,
  onSortChange,
  hasSongs,
  theme,
  onToggleTheme,
  onSelectView,
  onSelectPlaylist,
  onNewPlaylist,
  onLockVault,
  onShuffleAll,
  onOpenMobileMenu,
  searchInputRef,
}: TopNavBarProps) {
  const [vaultMenuOpen, setVaultMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const showSort =
    hasSongs &&
    ['library', 'liked', 'playlist', 'album-detail', 'artist-detail'].includes(activeView);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setVaultMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-2.5 lg:px-6 lg:pt-3">
      {/* Desktop Floating Frosted Glass Navigation Bar */}
      <div className="glass-chrome pointer-events-auto mx-auto hidden h-[60px] w-full max-w-[1440px] items-center justify-between gap-2 rounded-full px-3 lg:flex xl:gap-4 xl:px-5">
        {/* Left: Brand Identity */}
        <button
          type="button"
          onClick={() => onSelectView('home')}
          className="flex shrink-0 items-center gap-2.5 rounded-full py-1 pr-2 pl-1 transition-opacity hover:opacity-85"
          aria-label="UA Music Home"
        >
          <BrandMark playing={playing} className="h-7.5 w-7.5 rounded-full" />
          <span className="font-display text-[15px] font-extrabold tracking-[0.14em] text-[var(--text)] uppercase">
            UA<span className="text-[var(--accent)]">.</span>MUSIC
          </span>
        </button>

        {/* Center: Clean Borderless Nav Links with Soft Active Pill */}
        <nav aria-label="Primary navigation" className="flex items-center gap-0.5 xl:gap-1.5">
          {NAV_TABS.map((tab) => {
            const isActive = activeView === tab.id && !activePlaylistId;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectView(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-1.5 rounded-full px-2.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors xl:px-3.5',
                  isActive
                    ? 'font-semibold text-[var(--text)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/45 hover:text-[var(--text)]'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-active-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="pointer-events-none absolute inset-0 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                {tab.id === 'liked' && likedCount > 0 && (
                  <span className="font-mono-code relative z-10 rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-bright)]">
                    {likedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Pill Search + Ghost Vault Menu + Theme Toggle + Sleek Shuffle Pill */}
        <div className="flex shrink-0 items-center gap-1.5 xl:gap-2.5">
          <div className="relative flex w-[155px] items-center xl:w-[245px]">
            <Search
              className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[var(--text-subtle)]"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search tracks, artists..."
              aria-label="Search library"
              autoComplete="off"
              spellCheck={false}
              className="h-9.5 w-full rounded-full border border-[var(--border)] bg-[var(--surface-2)]/55 pr-8.5 pl-9 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent-border)] focus:bg-[var(--surface)]/90 focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-1.5 flex h-6.5 w-6.5 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setVaultMenuOpen((o) => !o)}
              aria-expanded={vaultMenuOpen}
              className={cn(
                'flex h-9.5 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors',
                vaultMenuOpen
                  ? 'bg-[var(--surface-hover)]/80 text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/55 hover:text-[var(--text)]'
              )}
            >
              <ListMusic className="h-4 w-4" aria-hidden="true" />
              <span>Vault</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-200',
                  vaultMenuOpen && 'rotate-180'
                )}
                aria-hidden="true"
              />
            </button>

            <AnimatePresence>
              {vaultMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  className="glass-chrome absolute top-[calc(100%+12px)] right-0 z-50 w-64 rounded-2xl p-2"
                >
                  <div className="font-mono-code flex items-center justify-between px-2.5 pt-1 pb-2 text-[10px] font-bold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
                    <span>Playlists</span>
                    <button
                      type="button"
                      onClick={() => {
                        setVaultMenuOpen(false);
                        onNewPlaylist();
                      }}
                      className="flex items-center gap-1 text-[var(--accent-bright)] hover:underline"
                    >
                      <Plus className="h-3 w-3" /> New
                    </button>
                  </div>

                  <div className="max-h-52 space-y-0.5 overflow-y-auto">
                    {playlists.length === 0 ? (
                      <div className="px-2.5 py-2 text-xs text-[var(--text-subtle)]">
                        No playlists yet
                      </div>
                    ) : (
                      playlists.map((pl) => {
                        const active = activeView === 'playlist' && activePlaylistId === pl.id;
                        return (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                              setVaultMenuOpen(false);
                              onSelectPlaylist(pl.id);
                            }}
                            className={cn(
                              'flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
                              active
                                ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent-bright)]'
                                : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/70 hover:text-[var(--text)]'
                            )}
                          >
                            <span className="truncate">{pl.name}</span>
                            <span className="font-mono-code text-[10px] opacity-70">
                              {pl.songIds.length}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {hasVault && (
                    <div className="mt-2 border-t border-[var(--border)] pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVaultMenuOpen(false);
                          onLockVault();
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--text-muted)] transition-colors hover:bg-red-500/10 hover:text-[var(--danger)]"
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Lock Vault</span>
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={onShuffleAll}
            className="flex h-9.5 items-center gap-1.5 rounded-full bg-[var(--accent)] px-4.5 text-xs font-semibold tracking-wide text-[var(--accent-fg)] shadow-[0_6px_20px_var(--accent-glow)] transition-[filter] hover:brightness-110"
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Shuffle</span>
          </motion.button>
        </div>
      </div>

      {/* Floating Glass Sort Strip (only shown on Track Lists) */}
      {showSort && (
        <div className="mx-auto mt-2 hidden w-full max-w-[1440px] justify-end lg:flex">
          <div
            role="group"
            aria-label="Sort songs"
            className="glass-chrome pointer-events-auto inline-flex items-center gap-1 rounded-full px-2 py-1"
          >
            <span className="font-mono-code px-2 text-[10px] font-semibold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
              Sort
            </span>
            {SORT_OPTIONS.map((opt) => {
              const active = sortKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onSortChange(opt.key)}
                  className={cn(
                    'relative rounded-full px-3 py-1 text-xs font-medium transition-colors',
                    active
                      ? 'font-semibold text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="loop-sort-bar"
                      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      className="absolute inset-0 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)]"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile / Tablet Floating Frosted Glass Header */}
      <div className="glass-chrome pointer-events-auto mx-auto flex flex-wrap items-center gap-2 rounded-2xl px-2.5 py-2 lg:hidden">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open playlists and vault menu"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)]/65 text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="relative flex min-w-0 flex-1 items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-subtle)]"
            aria-hidden="true"
          />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search songs, artists..."
            aria-label="Search library"
            autoComplete="off"
            spellCheck={false}
            className="h-10 w-full rounded-full border border-[var(--border)] bg-[var(--surface-2)]/65 pr-9 pl-10 text-base text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-border)] focus:bg-[var(--surface)]/90 focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none sm:text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />

        {showSort && (
          <div
            role="group"
            aria-label="Sort songs"
            className="no-scrollbar flex w-full items-center gap-1.5 overflow-x-auto pt-1"
          >
            {SORT_OPTIONS.map((opt) => {
              const active = sortKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onSortChange(opt.key)}
                  className={cn(
                    'shrink-0 rounded-full border px-3.5 py-1 text-[11px] font-semibold',
                    active
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--text)]'
                      : 'border-[var(--border)] bg-[var(--surface-2)]/60 text-[var(--text-muted)]'
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}
