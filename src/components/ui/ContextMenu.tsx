import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  SkipForward,
  Heart,
  ListPlus,
  User,
  Disc3,
  Info,
} from 'lucide-react';
import type { Song } from '../../types/music';

interface ContextMenuProps {
  song: Song | null;
  position: { x: number; y: number } | null;
  isLiked: boolean;
  onClose: () => void;
  onPlayNow: (song: Song) => void;
  onPlayNext: (song: Song) => void;
  onToggleLike: (id: string) => void;
  onAddToPlaylist: (id: string) => void;
  onGoArtist: (artist?: string) => void;
  onGoAlbum: (album?: string) => void;
  onOpenDetails: (song: Song) => void;
}

export function ContextMenu({
  song,
  position,
  isLiked,
  onClose,
  onPlayNow,
  onPlayNext,
  onToggleLike,
  onAddToPlaylist,
  onGoArtist,
  onGoAlbum,
  onOpenDetails,
}: ContextMenuProps) {
  useEffect(() => {
    if (!position) return;
    const handleOutside = () => onClose();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('click', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('click', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [position, onClose]);

  const left = position ? Math.min(position.x, window.innerWidth - 208) : 0;
  const top = position ? Math.min(position.y, window.innerHeight - 280) : 0;

  return (
    <AnimatePresence>
      {song && position && (
        <motion.div
          role="menu"
          aria-label="Song actions"
          initial={{ opacity: 0, scale: 0.94, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: -4 }}
          transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
          onClick={(e) => e.stopPropagation()}
          style={{ left, top }}
          className="fixed z-[980] min-w-[196px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lg)] backdrop-blur-xl"
        >
          <CtxButton
            icon={<Play className="h-3.5 w-3.5 fill-current" />}
            label="Play now"
            onClick={() => {
              onPlayNow(song);
              onClose();
            }}
          />
          <CtxButton
            icon={<SkipForward className="h-3.5 w-3.5" />}
            label="Play next"
            onClick={() => {
              onPlayNext(song);
              onClose();
            }}
          />
          <div className="my-1 h-px bg-[var(--border)]" role="separator" />
          <CtxButton
            icon={
              <Heart
                className={
                  isLiked
                    ? 'h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]'
                    : 'h-3.5 w-3.5'
                }
              />
            }
            label={isLiked ? 'Unlike song' : 'Like song'}
            onClick={() => {
              onToggleLike(song.id);
              onClose();
            }}
          />
          <CtxButton
            icon={<ListPlus className="h-3.5 w-3.5" />}
            label="Add to playlist"
            onClick={() => {
              onAddToPlaylist(song.id);
              onClose();
            }}
          />
          <div className="my-1 h-px bg-[var(--border)]" role="separator" />
          {song.artist && (
            <CtxButton
              icon={<User className="h-3.5 w-3.5" />}
              label="Go to artist"
              onClick={() => {
                onGoArtist(song.artist);
                onClose();
              }}
            />
          )}
          {song.album && (
            <CtxButton
              icon={<Disc3 className="h-3.5 w-3.5" />}
              label="Go to album"
              onClick={() => {
                onGoAlbum(song.album);
                onClose();
              }}
            />
          )}
          <CtxButton
            icon={<Info className="h-3.5 w-3.5" />}
            label="Track details"
            onClick={() => {
              onOpenDetails(song);
              onClose();
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CtxButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--text)]"
    >
      <span className="shrink-0" aria-hidden="true">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}
