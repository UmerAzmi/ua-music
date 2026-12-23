import { motion, AnimatePresence } from 'motion/react';
import {
  Home,
  Music2,
  Disc3,
  Mic2,
  Heart,
  ListMusic,
  Plus,
  Lock,
  Play,
  Pause,
  ShieldCheck,
} from 'lucide-react';
import type { Playlist, Song, ViewMode } from '../../types/music';
import { cn } from '../../lib/utils';
import { BrandMark } from '../ui/BrandMark';

interface SidebarProps {
  activeView: ViewMode;
  activePlaylistId: string | null;
  playlists: Playlist[];
  likedCount: number;
  currentSong: Song | null;
  playing: boolean;
  hasVault: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectView: (view: ViewMode) => void;
  onSelectPlaylist: (id: string) => void;
  onNewPlaylist: () => void;
  onLockVault: () => void;
  onTogglePlay: () => void;
  onOpenNowPlaying: () => void;
}

const NAV_ITEMS: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <Home className="h-[17px] w-[17px]" /> },
  { id: 'library', label: 'All Songs', icon: <Music2 className="h-[17px] w-[17px]" /> },
  { id: 'albums', label: 'Albums', icon: <Disc3 className="h-[17px] w-[17px]" /> },
  { id: 'artists', label: 'Artists', icon: <Mic2 className="h-[17px] w-[17px]" /> },
  { id: 'liked', label: 'Liked Songs', icon: <Heart className="h-[17px] w-[17px]" /> },
];

export function Sidebar({
  activeView,
  activePlaylistId,
  playlists,
  likedCount,
  currentSong,
  playing,
  hasVault,
  mobileOpen,
  onCloseMobile,
  onSelectView,
  onSelectPlaylist,
  onNewPlaylist,
  onLockVault,
  onTogglePlay,
  onOpenNowPlaying,
}: SidebarProps) {
  const railContent = (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Top crimson aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 left-1/2 h-28 w-44 -translate-x-1/2 rounded-full opacity-55 blur-2xl"
        style={{ background: 'var(--accent-soft)' }}
      />

      {/* Brand */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-5 pb-3.5">
        <div className="flex items-center gap-3">
          <BrandMark playing={playing} />
          <div>
            <div className="font-display text-lg font-extrabold tracking-tight text-[var(--text)]">
              UA <span className="text-[var(--accent)]">Music</span>
            </div>
            <div className="flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--text-subtle)] uppercase">
              <ShieldCheck className="h-3 w-3 text-[var(--accent-bright)]" aria-hidden="true" />
              <span>Studio Vault</span>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Library sections" className="relative z-10 px-3">
        <div className="px-2.5 pt-2 pb-1.5 text-[10px] font-bold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
          Discover
        </div>
        <div className="flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id && !activePlaylistId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13.5px] font-medium transition-colors',
                  isActive
                    ? 'text-[var(--text)] font-semibold'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)]"
                  />
                )}
                {isActive && (
                  <span className="relative z-10 -ml-1.5 h-4 w-[3px] rounded-full bg-[var(--accent)]" />
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative z-10 shrink-0 transition-colors',
                    isActive ? 'text-[var(--accent-bright)]' : 'opacity-80'
                  )}
                >
                  {item.icon}
                </span>
                <span className="relative z-10 flex-1 truncate">{item.label}</span>
                {item.id === 'liked' && likedCount > 0 && (
                  <span className="font-mono-code relative z-10 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] text-[var(--text-subtle)]">
                    {likedCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between px-2.5 pb-1.5">
          <span className="text-[10px] font-bold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
            Playlists
          </span>
          <button
            type="button"
            onClick={onNewPlaylist}
            aria-label="Create playlist"
            className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent-bright)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </nav>

      {/* Playlists List */}
      <div className="relative z-10 flex-1 overflow-y-auto px-3 pb-2">
        {playlists.length === 0 ? (
          <div className="px-2.5 py-2 text-xs text-[var(--text-subtle)]">
            No playlists yet
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            {playlists.map((pl) => {
              const active = activeView === 'playlist' && activePlaylistId === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    onSelectPlaylist(pl.id);
                    onCloseMobile();
                  }}
                  className={cn(
                    'flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[13px] transition-colors',
                    active
                      ? 'border border-[var(--accent-border)] bg-[var(--accent-soft)] font-semibold text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)]',
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'bg-[var(--surface-2)] text-[var(--text-subtle)]'
                    )}
                    aria-hidden="true"
                  >
                    <ListMusic className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex-1 truncate">{pl.name}</span>
                  <span className="font-mono-code rounded-full bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] text-[var(--text-subtle)]">
                    {pl.songIds.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Mini Now-Playing Widget inside Rail */}
      {currentSong && (
        <div className="relative z-10 mx-3 mb-2 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/80 p-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenNowPlaying}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                {currentSong.cover ? (
                  <img
                    src={currentSong.cover}
                    alt=""
                    className={cn(
                      'h-full w-full object-cover',
                      playing && 'scale-105 transition-transform duration-500'
                    )}
                  />
                ) : (
                  <Music2 className="m-auto mt-2 h-4 w-4 text-[var(--text-subtle)]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-[var(--text)]">
                  {currentSong.title}
                </div>
                <div className="truncate text-[11px] text-[var(--text-muted)]">
                  {currentSong.artist || 'Unknown'}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-[0_2px_10px_var(--accent-glow)] transition-transform hover:scale-105"
            >
              {playing ? (
                <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current pl-0.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Footer Actions */}
      <div className="relative z-10 flex flex-col gap-2 border-t border-[var(--border)] p-3">
        <button
          type="button"
          onClick={onNewPlaylist}
          className="flex h-9.5 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] text-xs font-semibold text-[var(--text-muted)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Playlist</span>
        </button>
        {hasVault && (
          <button
            type="button"
            onClick={onLockVault}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-xs font-medium text-[var(--text-subtle)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)]"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lock Vault</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Floating Studio Rail */}
      <aside
        aria-label="Primary navigation"
        className="relative z-20 m-3 mr-0 hidden w-[248px] shrink-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--rail-bg)] shadow-[var(--shadow-md)] backdrop-blur-md md:block lg:w-[260px]"
      >
        {railContent}
      </aside>

      {/* Mobile Drawer + Backdrop */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 z-[210] bg-[var(--scrim)] backdrop-blur-sm md:hidden"
            />
            <motion.aside
              aria-label="Mobile navigation drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed top-0 bottom-0 left-0 z-[220] w-[min(290px,84vw)] border-r border-[var(--border-strong)] bg-[var(--surface)] shadow-[var(--shadow-lg)] md:hidden"
              style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
            >
              {railContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
