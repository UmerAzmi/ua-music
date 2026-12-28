import { memo } from 'react';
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
  X,
} from 'lucide-react';
import type { Playlist, ViewMode } from '../../types/music';
import { cn } from '../../lib/utils';
import { BrandMark } from '../ui/BrandMark';

interface MobileDrawerProps {
  open: boolean;
  activeView: ViewMode;
  activePlaylistId: string | null;
  playlists: Playlist[];
  likedCount: number;
  playing: boolean;
  hasVault: boolean;
  onClose: () => void;
  onSelectView: (view: ViewMode) => void;
  onSelectPlaylist: (id: string) => void;
  onNewPlaylist: () => void;
  onLockVault: () => void;
}

const NAV_ITEMS: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <Home className="h-4 w-4" /> },
  { id: 'library', label: 'All Songs', icon: <Music2 className="h-4 w-4" /> },
  { id: 'albums', label: 'Albums', icon: <Disc3 className="h-4 w-4" /> },
  { id: 'artists', label: 'Artists', icon: <Mic2 className="h-4 w-4" /> },
  { id: 'liked', label: 'Liked Songs', icon: <Heart className="h-4 w-4" /> },
];

export const MobileDrawer = memo(function MobileDrawer({
  open,
  activeView,
  activePlaylistId,
  playlists,
  likedCount,
  playing,
  hasVault,
  onClose,
  onSelectView,
  onSelectPlaylist,
  onNewPlaylist,
  onLockVault,
}: MobileDrawerProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[120] lg:hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-sm"
          />
          <motion.aside
            aria-label="Mobile menu"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className="glass-chrome relative flex h-full w-[280px] flex-col rounded-r-3xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-4">
              <div className="flex items-center gap-2.5">
                <BrandMark playing={playing} className="h-8 w-8 rounded-full" />
                <span className="font-display text-base font-extrabold tracking-[0.12em] uppercase">
                  UA MUSIC
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex flex-col gap-1 p-3">
              {NAV_ITEMS.map((item) => {
                const active = activeView === item.id && !activePlaylistId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectView(item.id);
                      onClose();
                    }}
                    className={cn(
                      'flex h-10 items-center gap-3 rounded-full px-3.5 text-left text-[13px] font-medium transition-colors',
                      active
                        ? 'border border-[var(--accent-border)] bg-[var(--accent-soft)] font-semibold text-[var(--text)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                    )}
                  >
                    {item.icon}
                    <span className="flex-1">{item.label}</span>
                    {item.id === 'liked' && likedCount > 0 && (
                      <span className="text-[10px] text-[var(--accent-bright)]">{likedCount}</span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex-1 overflow-y-auto border-t border-[var(--border)] p-3">
              <div className="font-mono-code mb-2 flex items-center justify-between px-2 text-[10px] font-bold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
                <span>Playlists</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNewPlaylist();
                  }}
                  aria-label="Create playlist"
                  className="text-[var(--accent-bright)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              {playlists.length === 0 ? (
                <div className="px-2 py-2 text-xs text-[var(--text-subtle)]">No playlists yet</div>
              ) : (
                <div className="flex flex-col gap-1">
                  {playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        onSelectPlaylist(pl.id);
                        onClose();
                      }}
                      className="flex items-center gap-2 px-2 py-2 text-left text-xs text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                    >
                      <ListMusic className="h-3.5 w-3.5" />
                      <span className="flex-1 truncate">{pl.name}</span>
                      <span className="font-mono-code text-[10px]">{pl.songIds.length}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {hasVault && (
              <div className="border-t border-[var(--border)] p-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLockVault();
                  }}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[var(--border)] text-xs font-semibold text-[var(--text-muted)] transition-colors hover:border-red-500/40 hover:text-[var(--danger)]"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Lock Vault</span>
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
});
