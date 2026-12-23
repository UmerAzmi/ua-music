import { motion } from 'motion/react';
import { Disc3, Music2, Play, Pause, Shuffle, Sparkles } from 'lucide-react';
import type { AlbumItem, GenreItem, Song, ViewMode } from '../../types/music';
import { cn, getGreeting } from '../../lib/utils';
import { SpotlightCard } from '../ui/SpotlightCard';

interface HomeViewProps {
  allSongs: Song[];
  albums: AlbumItem[];
  artistCount: number;
  genres: GenreItem[];
  recentIds: string[];
  currentSong: Song | null;
  playing: boolean;
  getSongById: (id?: string | null) => Song | null;
  onPlaySong: (song: Song, queueList?: string[]) => void;
  onTogglePlay: () => void;
  onShuffleAll: () => void;
  onPlayAlbum: (name: string) => void;
  onGoAlbum: (name: string) => void;
  onPlayGenre: (genre: string) => void;
  onSwitchView: (view: ViewMode) => void;
  onOpenNowPlaying: () => void;
}

export function HomeView({
  allSongs,
  albums,
  artistCount,
  genres,
  recentIds,
  currentSong,
  playing,
  getSongById,
  onPlaySong,
  onTogglePlay,
  onShuffleAll,
  onPlayAlbum,
  onGoAlbum,
  onPlayGenre,
  onSwitchView,
  onOpenNowPlaying,
}: HomeViewProps) {
  const recentSongs = recentIds.map((id) => getSongById(id)).filter((s): s is Song => Boolean(s));
  const quickPool: Song[] = [...recentSongs];
  for (const s of allSongs) {
    if (quickPool.length >= 6) break;
    if (!quickPool.some((q) => q.id === s.id)) quickPool.push(s);
  }

  const allQueue = allSongs.map((s) => s.id);
  const featuredAlbums = albums.slice(0, 12);

  return (
    <div className="space-y-8 pb-8">
      {/* Greeting + Studio Spotlight Card */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono-code mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-[var(--accent-bright)] uppercase">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Personal Sound Vault</span>
          </span>
          <h1 className="font-display pb-0.5 text-3xl font-extrabold text-[var(--text)] sm:text-4xl">
            {getGreeting()}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {allSongs.length} tracks • {albums.length} albums • {artistCount} artists
          </p>
        </div>

        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.96 }}
          onClick={onShuffleAll}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-deep)] px-5 text-sm font-semibold text-[var(--accent-fg)] shadow-[0_8px_24px_var(--accent-glow)]"
        >
          <Shuffle className="h-4 w-4" aria-hidden="true" />
          <span>Quick Shuffle</span>
        </motion.button>
      </div>

      {/* Featured Currently Playing / Studio Deck Card */}
      {currentSong && (
        <SpotlightCard featuredBeam hoverLift={false} className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onOpenNowPlaying}
              className="flex min-w-0 flex-1 items-center gap-4 text-left"
            >
              <div className="relative h-18 w-18 shrink-0 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-2)] shadow-[var(--shadow-md)]">
                {currentSong.cover ? (
                  <img
                    src={currentSong.cover}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Music2 className="m-auto mt-6 h-6 w-6 text-[var(--text-subtle)]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-mono-code text-[11px] font-bold tracking-widest text-[var(--accent-bright)] uppercase">
                  {playing ? 'Now Streaming' : 'Paused Track'}
                </div>
                <div className="font-display mt-0.5 truncate text-xl font-bold text-[var(--text)]">
                  {currentSong.title}
                </div>
                <div className="truncate text-sm text-[var(--text-muted)]">
                  {currentSong.artist || 'Unknown'}
                  {currentSong.album ? ` • ${currentSong.album}` : ''}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenNowPlaying}
                className="h-10 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)]"
              >
                Open Stage
              </button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.94 }}
                onClick={onTogglePlay}
                aria-label={playing ? 'Pause' : 'Play'}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-[0_6px_20px_var(--accent-glow)]"
              >
                {playing ? (
                  <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 fill-current pl-0.5" aria-hidden="true" />
                )}
              </motion.button>
            </div>
          </div>
        </SpotlightCard>
      )}

      {/* Quick Picks Grid */}
      <section aria-label="Quick picks">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quickPool.slice(0, 6).map((s, idx) => {
            const isCurrent = currentSong?.id === s.id;
            return (
              <SpotlightCard
                key={s.id}
                delay={idx * 0.03}
                featuredBeam={isCurrent}
                className="p-0"
              >
                <button
                  type="button"
                  onClick={() => onPlaySong(s, allQueue)}
                  className="flex w-full items-center gap-3.5 pr-3 text-left"
                >
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden bg-[var(--surface-2)]">
                    {s.cover ? (
                      <img
                        src={s.cover}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                        <Music2 className="h-5 w-5" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 py-2">
                    <div
                      className={cn(
                        'truncate text-sm font-semibold',
                        isCurrent ? 'text-[var(--accent-bright)]' : 'text-[var(--text)]'
                      )}
                    >
                      {s.title}
                    </div>
                    <div className="truncate text-xs text-[var(--text-muted)]">
                      {s.artist || 'Unknown'}
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-[0_4px_14px_var(--accent-glow)] transition-all duration-200',
                      isCurrent
                        ? 'opacity-100 scale-100'
                        : 'opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100'
                    )}
                  >
                    {isCurrent && playing ? (
                      <Pause className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Play className="h-3.5 w-3.5 fill-current pl-0.5" />
                    )}
                  </span>
                </button>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {/* Jump Back In */}
      {recentSongs.length > 0 && (
        <section>
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[var(--text)]">Jump Back In</h2>
            <button
              type="button"
              onClick={() => onSwitchView('library')}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--accent-bright)] hover:bg-[var(--accent-soft)]"
            >
              See all {allSongs.length}
            </button>
          </div>
          <div className="grid auto-cols-[164px] grid-flow-col gap-4 overflow-x-auto pb-2 sm:auto-cols-[178px]">
            {recentSongs.slice(0, 12).map((s, idx) => (
              <SpotlightCard key={s.id} delay={idx * 0.025} className="p-3">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onPlaySong(s, allQueue)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPlaySong(s, allQueue);
                    }
                  }}
                  className="flex flex-col text-left"
                >
                  <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-xl bg-[var(--surface-2)]">
                    {s.cover ? (
                      <img
                        src={s.cover}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                        <Music2 className="h-8 w-8" aria-hidden="true" />
                      </div>
                    )}
                    <span
                      aria-hidden="true"
                      className="absolute right-2 bottom-2 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] opacity-0 shadow-[0_6px_18px_var(--accent-glow)] transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100"
                    >
                      <Play className="h-4 w-4 fill-current pl-0.5" />
                    </span>
                  </div>
                  <div className="truncate text-sm font-semibold text-[var(--text)]">{s.title}</div>
                  <div className="truncate text-xs text-[var(--text-muted)]">
                    {s.artist || 'Unknown'}
                  </div>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </section>
      )}

      {/* Featured Albums */}
      {featuredAlbums.length > 0 && (
        <section>
          <div className="mb-3.5 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[var(--text)]">Featured Albums</h2>
            <button
              type="button"
              onClick={() => onSwitchView('albums')}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--accent-bright)] hover:bg-[var(--accent-soft)]"
            >
              Browse all {albums.length}
            </button>
          </div>
          <div className="grid auto-cols-[164px] grid-flow-col gap-4 overflow-x-auto pb-2 sm:auto-cols-[178px]">
            {featuredAlbums.map((a, idx) => (
              <SpotlightCard key={a.name} delay={idx * 0.025} className="p-3">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onGoAlbum(a.name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onGoAlbum(a.name);
                    }
                  }}
                  className="flex flex-col text-left"
                >
                  <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-xl bg-[var(--surface-2)]">
                    {a.cover ? (
                      <img
                        src={a.cover}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                        <Disc3 className="h-8 w-8" aria-hidden="true" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayAlbum(a.name);
                      }}
                      aria-label={`Play ${a.name}`}
                      className="absolute right-2 bottom-2 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] opacity-0 shadow-[0_6px_18px_var(--accent-glow)] transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100"
                    >
                      <Play className="h-4 w-4 fill-current pl-0.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="truncate text-sm font-semibold text-[var(--text)]">{a.name}</div>
                  <div className="truncate text-xs text-[var(--text-muted)]">
                    {a.artist}
                    {a.year ? ` • ${a.year}` : ''}
                  </div>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </section>
      )}

      {/* Quick Mixes by Genre */}
      {genres.length > 0 && (
        <section>
          <h2 className="font-display mb-3.5 text-lg font-bold text-[var(--text)]">
            Quick Mixes by Genre
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {genres.map((g, idx) => (
              <SpotlightCard
                key={g.name}
                delay={idx * 0.03}
                className="bg-gradient-to-br from-[var(--accent-soft)] via-[var(--surface)] to-[var(--surface)] p-4"
              >
                <button
                  type="button"
                  onClick={() => onPlayGenre(g.name)}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <div className="font-display truncate text-base font-bold text-[var(--text)]">
                      {g.name}
                    </div>
                    <div className="mt-1 text-xs text-[var(--text-muted)]">
                      {g.count} tracks • Shuffle
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-bright)] transition-transform group-hover:scale-110"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                  </span>
                </button>
              </SpotlightCard>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
