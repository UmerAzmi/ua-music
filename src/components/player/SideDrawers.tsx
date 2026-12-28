import { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Music2, X } from 'lucide-react';
import type { DrawerMode, Song } from '../../types/music';
import { fmtTime } from '../../lib/utils';
import { LyricsView } from './LyricsView';

interface SideDrawersProps {
  drawer: DrawerMode;
  currentSong: Song | null;
  currentTime: number;
  duration: number;
  queue: string[];
  queuePos: number;
  getSongById: (id?: string | null) => Song | null;
  onClose: () => void;
  onSeekPct: (pct: number) => void;
  onJumpQueue: (idx: number) => void;
  onRemoveQueue: (idx: number) => void;
  onGoArtist: (artist?: string) => void;
  onGoAlbum: (album?: string) => void;
}

export function SideDrawers({
  drawer,
  currentSong,
  currentTime,
  duration,
  queue,
  queuePos,
  getSongById,
  onClose,
  onSeekPct,
  onJumpQueue,
  onRemoveQueue,
  onGoArtist,
  onGoAlbum,
}: SideDrawersProps) {
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer, onClose]);

  const upcoming = queue.slice(Math.max(0, queuePos + 1), queuePos + 40);

  return (
    <AnimatePresence>
      {drawer && (
        <motion.aside
          aria-label={
            drawer === 'queue'
              ? 'Up Next Queue'
              : drawer === 'lyrics'
              ? 'Lyrics'
              : 'Track Details'
          }
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', stiffness: 360, damping: 34 }}
          className="glass-chrome fixed top-[82px] right-3 bottom-[152px] z-[260] flex w-[calc(100vw-24px)] flex-col overflow-hidden rounded-3xl sm:w-[348px] lg:top-[84px] lg:right-6 lg:bottom-[116px]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3.5">
            <h2 className="font-mono-code text-xs font-bold tracking-[0.14em] text-[var(--text)] uppercase">
              {drawer === 'queue'
                ? 'Up Next'
                : drawer === 'lyrics'
                ? 'Lyrics'
                : 'Track Info'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            className={
              drawer === 'lyrics'
                ? 'flex min-h-0 flex-1 flex-col p-4'
                : 'flex-1 overflow-y-auto p-4'
            }
          >
            {drawer === 'queue' && (
              <div>
                {currentSong && (
                  <>
                    <div className="mb-2 text-[11px] font-bold tracking-wider text-[var(--text-subtle)] uppercase">
                      Now Playing
                    </div>
                    <div className="mb-4 flex items-center gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-2.5">
                      {currentSong.cover ? (
                        <img
                          src={currentSong.cover}
                          alt=""
                          decoding="async"
                          className="h-10 w-10 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--text-subtle)]">
                          <Music2 className="h-4 w-4" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-[var(--text)]">
                          {currentSong.title}
                        </div>
                        <div className="truncate text-[11px] text-[var(--text-muted)]">
                          {currentSong.artist || 'Unknown'}
                        </div>
                      </div>
                    </div>
                  </>
                )}

                <div className="mb-2 text-[11px] font-bold tracking-wider text-[var(--text-subtle)] uppercase">
                  Up Next ({upcoming.length})
                </div>

                {upcoming.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--text-subtle)]">
                    Queue is empty. Play a song or album to build your queue.
                  </p>
                ) : (
                  <div className="flex flex-col gap-1">
                    {upcoming.map((id, idx) => {
                      const s = getSongById(id);
                      if (!s) return null;
                      const qIdx = queuePos + 1 + idx;
                      return (
                        <div
                          key={`${id}-${qIdx}`}
                          className="group flex items-center gap-2.5 rounded-xl p-2 transition-colors hover:bg-[var(--surface-hover)]"
                        >
                          <button
                            type="button"
                            onClick={() => onJumpQueue(qIdx)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            {s.cover ? (
                              <img
                                src={s.cover}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="h-9 w-9 shrink-0 rounded-lg object-cover"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--text-subtle)]">
                                <Music2 className="h-4 w-4" aria-hidden="true" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-[var(--text)]">
                                {s.title}
                              </div>
                              <div className="truncate text-[11px] text-[var(--text-muted)]">
                                {s.artist || 'Unknown'}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveQueue(qIdx)}
                            aria-label={`Remove ${s.title} from queue`}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-subtle)] opacity-70 transition-opacity hover:bg-[var(--surface-2)] hover:text-[var(--text)] group-hover:opacity-100"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {drawer === 'lyrics' && (
              <LyricsView
                song={currentSong}
                currentTime={currentTime}
                duration={duration}
                onSeekPct={onSeekPct}
              />
            )}

            {drawer === 'details' && (
              <div>
                {!currentSong ? (
                  <p className="py-12 text-center text-sm text-[var(--text-subtle)]">
                    Play a track to inspect its metadata.
                  </p>
                ) : (
                  <div>
                    <div className="mb-4 aspect-square w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]">
                      {currentSong.cover ? (
                        <img
                          src={currentSong.cover}
                          alt={currentSong.title}
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                          <Music2 className="h-14 w-14 opacity-40" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    <div className="font-display text-lg font-bold text-[var(--text)]">
                      {currentSong.title}
                    </div>
                    <button
                      type="button"
                      onClick={() => onGoArtist(currentSong.artist)}
                      className="mt-0.5 mb-4 text-sm font-semibold text-[var(--accent-bright)] hover:underline"
                    >
                      {currentSong.artist || 'Unknown'}
                    </button>

                    <dl className="divide-y divide-[var(--border)] text-xs">
                      <div className="flex justify-between gap-4 py-2.5">
                        <dt className="text-[var(--text-subtle)]">Album</dt>
                        <dd className="text-right font-medium text-[var(--text)]">
                          {currentSong.album ? (
                            <button
                              type="button"
                              onClick={() => onGoAlbum(currentSong.album)}
                              className="text-[var(--accent-bright)] hover:underline"
                            >
                              {currentSong.album}
                            </button>
                          ) : (
                            '-'
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-2.5">
                        <dt className="text-[var(--text-subtle)]">Year</dt>
                        <dd className="font-mono-code text-[var(--text)]">
                          {currentSong.year || '-'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-2.5">
                        <dt className="text-[var(--text-subtle)]">Genre</dt>
                        <dd className="text-[var(--text)]">{currentSong.genre || '-'}</dd>
                      </div>
                      <div className="flex justify-between gap-4 py-2.5">
                        <dt className="text-[var(--text-subtle)]">Duration</dt>
                        <dd className="font-mono-code text-[var(--text)]">
                          {fmtTime(currentSong.duration)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4 py-2.5">
                        <dt className="text-[var(--text-subtle)]">Track</dt>
                        <dd className="font-mono-code text-[var(--text)]">
                          {currentSong.track || '-'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
