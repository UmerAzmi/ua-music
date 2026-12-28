import { memo, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Disc3,
  Heart,
  Mic2,
  MoreHorizontal,
  Music2,
  Play,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import type { Playlist, Song, ViewMode } from '../../types/music';
import { cn, fmtTime, formatRuntime } from '../../lib/utils';

interface TrackListViewProps {
  view: ViewMode;
  songs: Song[];
  searchQuery: string;
  albumName: string | null;
  artistName: string | null;
  activePlaylist: Playlist | null;
  currentSong: Song | null;
  playing: boolean;
  likedIds: Set<string>;
  onBack: (target: 'albums' | 'artists') => void;
  onPlaySong: (song: Song, queueList: string[]) => void;
  onPlayAll: (queueList: string[]) => void;
  onShuffleAll: (queueList: string[]) => void;
  onToggleLike: (id: string) => void;
  onOpenCtx: (e: React.MouseEvent, song: Song) => void;
  onGoArtist: (artist?: string) => void;
  onGoAlbum: (album?: string) => void;
  onDeletePlaylist: (id: string) => void;
}

export const TrackListView = memo(function TrackListView({
  view,
  songs,
  searchQuery,
  albumName,
  artistName,
  activePlaylist,
  currentSong,
  playing,
  likedIds,
  onBack,
  onPlaySong,
  onPlayAll,
  onShuffleAll,
  onToggleLike,
  onOpenCtx,
  onGoArtist,
  onGoAlbum,
  onDeletePlaylist,
}: TrackListViewProps) {
  let heading = 'All Songs';
  let badge = 'Complete Catalog';
  let metaExtras: string[] = [];

  if (view === 'liked') {
    heading = 'Liked Songs';
    badge = 'Favorites';
  } else if (view === 'playlist') {
    heading = activePlaylist?.name || 'Playlist';
    badge = 'Playlist';
  } else if (view === 'album-detail') {
    heading = albumName || 'Album';
    badge = 'Album';
    const first = songs[0];
    if (first?.artist) metaExtras.push(first.artist);
    if (first?.year) metaExtras.push(first.year);
    if (first?.genre) metaExtras.push(first.genre);
  } else if (view === 'artist-detail') {
    heading = artistName || 'Artist';
    badge = 'Artist';
  } else if (searchQuery) {
    heading = `Results for "${searchQuery}"`;
    badge = 'Search Results';
  }

  const { totalSeconds, viewQueue, backdropUrl, playlistCovers } = useMemo(() => {
    let sec = 0;
    let firstCover = '';
    const queue: string[] = [];
    const seenCovers = new Set<string>();
    for (const s of songs) {
      sec += s.duration || 0;
      queue.push(s.id);
      if (s.cover) {
        if (!firstCover) firstCover = s.cover;
        if (seenCovers.size < 4) seenCovers.add(s.cover);
      }
    }
    return {
      totalSeconds: sec,
      viewQueue: queue,
      backdropUrl: firstCover,
      playlistCovers: [...seenCovers],
    };
  }, [songs]);

  const metaParts = [
    ...metaExtras,
    `${songs.length} ${songs.length === 1 ? 'track' : 'tracks'}`,
    formatRuntime(totalSeconds),
  ];

  return (
    <div className="pb-10">
      {(view === 'album-detail' || view === 'artist-detail') && (
        <button
          type="button"
          onClick={() => onBack(view === 'album-detail' ? 'albums' : 'artists')}
          className="font-mono-code mb-4 inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)]/80 px-4 text-[11px] font-semibold tracking-[0.1em] text-[var(--text)] uppercase transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to {view === 'album-detail' ? 'Albums' : 'Artists'}</span>
        </button>
      )}

      {/* Hero Banner */}
      {(() => {
        const hasHeroArtwork =
          view === 'liked' ||
          view === 'playlist' ||
          view === 'album-detail' ||
          view === 'artist-detail';
        return (
          <section className="relative mb-6 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]/80 p-5 shadow-[var(--shadow-md)] backdrop-blur-sm sm:p-7">
            {/* Giant faint background watermark */}
            <div
              aria-hidden="true"
              className="font-display pointer-events-none absolute top-1/2 right-6 -translate-y-1/2 whitespace-nowrap text-[clamp(4rem,11vw,9rem)] leading-none font-extrabold tracking-[-0.04em] text-[var(--watermark)] uppercase select-none"
            >
              {(searchQuery ? 'SEARCH' : heading).split(/[\s,&]+/)[0].slice(0, 9)}
            </div>
            {backdropUrl && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 scale-125 transform-gpu bg-cover bg-center opacity-22 blur-[60px] saturate-150"
                style={{ backgroundImage: `url('${backdropUrl}')` }}
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(125deg, var(--accent-soft) 0%, transparent 55%)',
              }}
            />

            <div
              className={cn(
                'relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:text-left',
                hasHeroArtwork && 'items-center text-center'
              )}
            >
          {/* Dynamic Hero Artwork */}
          {view === 'liked' && (
            <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-2xl border border-[var(--accent-border)] bg-gradient-to-br from-[var(--accent)] to-[var(--accent-deep)] text-white shadow-[0_14px_36px_var(--accent-glow)] sm:h-40 sm:w-40">
              <Heart className="h-14 w-14 fill-current" aria-hidden="true" />
            </div>
          )}

          {view === 'playlist' && (
            <div className="grid h-32 w-32 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-2)] shadow-[var(--shadow-md)] sm:h-40 sm:w-40">
              {playlistCovers.length === 4 ? (
                playlistCovers.map((c, idx) => (
                  <img key={idx} src={c} alt="" className="h-full w-full object-cover" />
                ))
              ) : playlistCovers[0] ? (
                <img
                  src={playlistCovers[0]}
                  alt=""
                  className="col-span-2 row-span-2 h-full w-full object-cover"
                />
              ) : (
                <div className="col-span-2 row-span-2 flex items-center justify-center text-[var(--text-subtle)]">
                  <Music2 className="h-12 w-12" aria-hidden="true" />
                </div>
              )}
            </div>
          )}

          {view === 'album-detail' && (
            <div className="h-32 w-32 shrink-0 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-2)] shadow-[var(--shadow-md)] sm:h-40 sm:w-40">
              {songs[0]?.cover ? (
                <img src={songs[0].cover} alt={heading} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                  <Disc3 className="h-12 w-12" aria-hidden="true" />
                </div>
              )}
            </div>
          )}

          {view === 'artist-detail' && (
            <div className="h-32 w-32 shrink-0 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-2)] shadow-[var(--shadow-md)] sm:h-40 sm:w-40">
              {backdropUrl ? (
                <img src={backdropUrl} alt={heading} className="h-full w-full object-cover object-top" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                  <Mic2 className="h-12 w-12" aria-hidden="true" />
                </div>
              )}
            </div>
          )}

          <div className="w-full min-w-0 flex-1 sm:w-auto">
            <span className="font-mono-code text-[11px] font-bold tracking-[0.16em] text-[var(--accent-bright)] uppercase">
              {badge}
            </span>
            <h1 className="font-display mt-1 pb-0.5 text-2xl font-extrabold text-[var(--text)] sm:text-4xl">
              {heading}
            </h1>
            <p className="font-mono-code mt-1.5 text-xs tracking-wider text-[var(--text-muted)] uppercase">
              {metaParts.join(' • ')}
            </p>

            {songs.length > 0 && (
              <div
                className={cn(
                  'mt-5 flex flex-wrap items-center gap-2.5 sm:justify-start',
                  hasHeroArtwork && 'justify-center'
                )}
              >
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onPlayAll(viewQueue)}
                  className="font-mono-code inline-flex h-11 items-center gap-2 rounded-full bg-[var(--accent)] px-6 text-[11px] font-bold tracking-[0.12em] text-[var(--accent-fg)] uppercase shadow-[0_6px_22px_var(--accent-glow)] hover:brightness-110"
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Play All</span>
                </motion.button>

                <button
                  type="button"
                  onClick={() => onShuffleAll(viewQueue)}
                  className="font-mono-code inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)]/80 px-5 text-[11px] font-semibold tracking-[0.12em] text-[var(--text)] uppercase transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)]"
                >
                  <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Shuffle</span>
                </button>

                {view === 'playlist' && activePlaylist && (
                  <button
                    type="button"
                    onClick={() => onDeletePlaylist(activePlaylist.id)}
                    className="font-mono-code inline-flex h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-2)]/80 px-4 text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase transition-colors hover:border-red-500/40 hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete playlist</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
        );
      })()}

      {/* Empty State vs Tracklist */}
      {songs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-[var(--border)] bg-[var(--surface)]/70 py-16 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--accent-bright)]">
            {searchQuery ? (
              <Search className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Music2 className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <h2 className="font-display text-lg font-bold text-[var(--text)]">
            {searchQuery ? 'No matching tracks' : 'Nothing here yet'}
          </h2>
          <p className="mt-1 max-w-xs text-sm text-[var(--text-muted)]">
            {searchQuery
              ? 'Try searching for another song title, artist, or album.'
              : 'Songs you like or add to this playlist will appear right here.'}
          </p>
        </div>
      ) : (
        <div>
          <div
            aria-hidden="true"
            className="font-mono-code hidden grid-cols-[40px_44px_minmax(0,1.8fr)_minmax(0,1fr)_128px] items-center gap-3 border-b border-[var(--border)] px-3 py-2.5 text-[10px] font-bold tracking-[0.14em] text-[var(--text-subtle)] uppercase md:grid"
          >
            <div className="text-center">#</div>
            <div />
            <div>Title</div>
            <div>Album</div>
            <div className="pr-10 text-right">Duration</div>
          </div>

          <div role="list" className="mt-1.5 flex flex-col gap-1">
            {songs.map((s, i) => {
              const isPlayingRow = currentSong?.id === s.id;
              const isLiked = likedIds.has(s.id);
              return (
                <div
                  key={s.id}
                  role="listitem"
                  tabIndex={0}
                  onClick={() => onPlaySong(s, viewQueue)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPlaySong(s, viewQueue);
                    }
                  }}
                  onContextMenu={(e) => onOpenCtx(e, s)}
                  className={cn(
                    'song-row-perf group grid cursor-pointer grid-cols-[44px_minmax(0,1fr)_88px] items-center gap-2.5 rounded-xl px-2 py-2 transition-colors md:grid-cols-[40px_44px_minmax(0,1.8fr)_minmax(0,1fr)_128px] md:gap-3 md:px-3',
                    isPlayingRow
                      ? 'bg-[var(--accent-soft)]'
                      : 'hover:bg-[var(--surface-hover)]/65'
                  )}
                >
                  {/* Desktop Track # / Hover Play / Equalizer */}
                  <div className="hidden items-center justify-center md:flex" aria-hidden="true">
                    {isPlayingRow ? (
                      <div className="flex h-3.5 items-end gap-[2.5px]">
                        {[0, 0.18, 0.34].map((d, b) => (
                          <span
                            key={b}
                            className={cn(
                              'eq-bar w-[2.5px] rounded-full bg-[var(--accent-bright)]',
                              !playing && 'eq-bar-paused'
                            )}
                            style={{ height: `${[7, 13, 9][b]}px`, animationDelay: `${d}s` }}
                          />
                        ))}
                      </div>
                    ) : (
                      <>
                        <span className="font-mono-code text-xs text-[var(--text-subtle)] group-hover:hidden group-focus-visible:hidden">
                          {i + 1}
                        </span>
                        <Play className="hidden h-3.5 w-3.5 fill-current text-[var(--accent-bright)] group-hover:block group-focus-visible:block" />
                      </>
                    )}
                  </div>

                  {/* Artwork */}
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-2)]">
                    {s.cover ? (
                      <img
                        src={s.cover}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                        <Music2 className="h-4 w-4" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  {/* Title + Artist */}
                  <div className="min-w-0">
                    <div
                      className={cn(
                        'truncate text-sm font-semibold',
                        isPlayingRow ? 'text-[var(--accent-bright)]' : 'text-[var(--text)]'
                      )}
                    >
                      {s.title}
                    </div>
                    <div className="truncate text-xs text-[var(--text-muted)]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onGoArtist(s.artist);
                        }}
                        className="max-w-full truncate text-left hover:text-[var(--accent-bright)] hover:underline"
                      >
                        {s.artist || 'Unknown'}
                      </button>
                    </div>
                  </div>

                  {/* Album */}
                  <div className="hidden min-w-0 text-xs text-[var(--text-subtle)] md:block">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onGoAlbum(s.album);
                      }}
                      className="max-w-full truncate text-left hover:text-[var(--accent-bright)] hover:underline"
                    >
                      {s.album || '-'}
                    </button>
                  </div>

                  {/* Duration + Actions */}
                  <div className="flex items-center justify-end gap-0.5">
                    <span className="font-mono-code mr-1.5 hidden text-xs text-[var(--text-subtle)] md:inline">
                      {fmtTime(s.duration)}
                    </span>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.78 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLike(s.id);
                      }}
                      aria-label={`Like ${s.title}`}
                      aria-pressed={isLiked}
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-full transition-colors md:h-9 md:w-9',
                        isLiked
                          ? 'text-[var(--accent-bright)]'
                          : 'text-[var(--text-subtle)] hover:bg-[var(--surface-2)] hover:text-[var(--accent-bright)]'
                      )}
                    >
                      <Heart
                        className={cn('h-4 w-4', isLiked && 'fill-current')}
                        aria-hidden="true"
                      />
                    </motion.button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenCtx(e, s);
                      }}
                      aria-label={`More options for ${s.title}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-subtle)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text)] md:h-9 md:w-9"
                    >
                      <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});
