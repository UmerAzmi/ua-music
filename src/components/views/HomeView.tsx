import { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Disc3,
  Maximize2,
  Music2,
  Pause,
  Play,
  Shuffle,
} from 'lucide-react';
import type { AlbumItem, GenreItem, Song, ViewMode } from '../../types/music';
import { cn, fmtTime, getGreeting } from '../../lib/utils';
import { SpotlightCard } from '../ui/SpotlightCard';
import { BracketWaveform } from '../ui/BracketWaveform';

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
  onPrev: () => void;
  onNext: () => void;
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
  onPrev,
  onNext,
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

  const allQueue = useMemo(() => allSongs.map((s) => s.id), [allSongs]);
  const featuredAlbums = albums.slice(0, 12);

  // Featured hero track defaults to currently playing, else first recent, else first song
  const heroSong = currentSong ?? recentSongs[0] ?? allSongs[0] ?? null;
  const heroIsActive = Boolean(currentSong && heroSong && currentSong.id === heroSong.id);

  function stepHero(delta: number) {
    if (heroIsActive) {
      if (delta > 0) onNext();
      else onPrev();
      return;
    }
    if (!heroSong || allSongs.length === 0) return;
    const idx = Math.max(0, allSongs.findIndex((s) => s.id === heroSong.id));
    const target = allSongs[(idx + delta + allSongs.length) % allSongs.length];
    if (target) onPlaySong(target, allQueue);
  }

  // 5-track orbital selector centered around heroSong
  const arcSongs = useMemo(() => {
    const pool = recentSongs.length >= 5 ? recentSongs : allSongs;
    if (!heroSong || pool.length === 0) return [];
    const idx = Math.max(0, pool.findIndex((s) => s.id === heroSong.id));
    const offsets = [-2, -1, 0, 1, 2];
    const items: { song: Song; offset: number }[] = [];
    const seen = new Set<string>();
    for (const off of offsets) {
      const target = pool[(idx + off + pool.length * 4) % pool.length];
      if (target && (!seen.has(target.id) || pool.length <= 2)) {
        seen.add(target.id);
        items.push({ song: target, offset: off });
      }
    }
    return items;
  }, [heroSong, recentSongs, allSongs]);

  const watermarkWord = useMemo(() => {
    const raw = (heroSong?.artist || 'SOUND').split(/[\s,&]+/)[0] || 'SOUND';
    return raw.slice(0, 9).toUpperCase();
  }, [heroSong]);

  const swatches = useMemo(() => {
    const list: string[] = [];
    if (heroSong?.palette?.length) {
      list.push(heroSong.palette[0], heroSong.palette[1]);
    } else {
      list.push('#e11d48', '#fb7185');
    }
    list.push('#f5f3ee');
    return list;
  }, [heroSong]);

  return (
    <div className="space-y-12 pb-10">
      {/* =================================================================
          EDITORIAL HERO STAGE (Nike dark configurator + LOOP hardware specs)
          ================================================================= */}
      {heroSong && (
        <section
          aria-label="Featured Track Stage"
          className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]/72 shadow-[var(--shadow-md)] backdrop-blur-sm"
        >
          {/* Giant low-contrast background watermark typography */}
          <AnimatePresence mode="wait">
            <motion.div
              key={watermarkWord}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              aria-hidden="true"
              className="font-display pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[clamp(5.2rem,15vw,13rem)] leading-none font-extrabold tracking-[-0.04em] text-[var(--watermark)] select-none"
            >
              {watermarkWord}
            </motion.div>
          </AnimatePresence>

          {/* Subtle permanent angled cover-accent slash ribbon behind sleeve */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-[36%] h-[170%] w-[220px] -rotate-[24deg] opacity-[0.18] transition-[background] duration-700"
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, var(--cover-accent, var(--accent)) 45%, var(--cover-accent-2, var(--accent-bright)) 72%, transparent 100%)',
            }}
          />

          {/* Animated diagonal sweep beam triggered on every track switch */}
          <div
            key={`slash-${heroSong.id}`}
            aria-hidden="true"
            className="animate-slash-sweep pointer-events-none absolute inset-y-0 left-0 z-10 w-[44%]"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, var(--cover-glow, rgba(225,29,72,0.34)) 50%, transparent 100%)',
            }}
          />

          {/* Right-edge delicate orbital ring line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -right-24 hidden h-[360px] w-[360px] -translate-y-1/2 rounded-full border border-[var(--border-strong)] opacity-60 xl:block"
          />

          <div className="relative z-20 grid grid-cols-1 items-center gap-7 px-4 py-7 sm:px-6 md:px-10 md:py-11 lg:grid-cols-[minmax(0,1.08fr)_auto_auto] lg:gap-10 xl:px-14">
            {/* LEFT: Asymmetric Editorial Copy & LOOP Micro Specs */}
            <div className="flex min-w-0 flex-col items-start">
              <div className="mb-3 flex items-center gap-3">
                <span className="font-mono-code inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-[var(--text-subtle)] uppercase">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      heroIsActive && playing && 'animate-pulse'
                    )}
                    style={{ background: 'var(--cover-accent, var(--accent))' }}
                  />
                  <span>
                    {heroIsActive
                      ? playing
                        ? 'Now Streaming'
                        : 'Paused Track'
                      : getGreeting()}
                  </span>
                </span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={heroSong.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full"
                >
                  <h1 className="font-display line-clamp-2 text-3xl font-extrabold text-[var(--text)] sm:text-4xl xl:text-[2.85rem]">
                    {heroSong.title}
                  </h1>
                  <p className="mt-2 truncate text-base font-medium">
                    <span style={{ color: 'var(--cover-accent-2, var(--accent-bright))' }}>
                      {heroSong.artist || 'Unknown Artist'}
                    </span>
                    {heroSong.album && (
                      <span className="text-[var(--text-muted)]"> • {heroSong.album}</span>
                    )}
                  </p>
                </motion.div>
              </AnimatePresence>

              {/* Extracted Cover Color Swatch Dots (Nike configurator detail) */}
              <div className="mt-5 flex items-center gap-2.5" aria-label="Track cover palette">
                <span className="font-mono-code text-[10px] font-semibold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
                  Tone
                </span>
                <div className="flex items-center gap-1.5">
                  {swatches.map((hex, i) => (
                    <span
                      key={`${hex}-${i}`}
                      title={hex}
                      className={cn(
                        'h-3.5 w-3.5 rounded-full border border-white/25 transition-transform duration-200 hover:scale-125',
                        i === 0 && 'ring-1 ring-[var(--border-strong)] ring-offset-2 ring-offset-[var(--surface)]'
                      )}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Uppercase Industrial Micro Spec Strip (LOOP-inspired tabular-nums) */}
              <dl className="font-mono-code mt-5 grid w-full max-w-[420px] grid-cols-3 gap-3 border-y border-[var(--border)] py-3">
                <div>
                  <dt className="text-[9.5px] font-semibold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
                    Length
                  </dt>
                  <dd className="mt-0.5 text-xs font-bold text-[var(--text)]">
                    {fmtTime(heroSong.duration || 0)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[9.5px] font-semibold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
                    Catalog
                  </dt>
                  <dd className="mt-0.5 text-xs font-bold text-[var(--text)]">
                    {allSongs.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-[9.5px] font-semibold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
                    Albums
                  </dt>
                  <dd className="mt-0.5 text-xs font-bold text-[var(--text)]">
                    {albums.length}
                  </dd>
                </div>
              </dl>

              {/* High-contrast Primary CTA + Secondary + Bracketed Live Curve */}
              <div className="mt-5 flex flex-nowrap items-center gap-2 sm:mt-6 sm:flex-wrap sm:gap-3">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    if (heroIsActive) {
                      onTogglePlay();
                    } else {
                      onPlaySong(heroSong, allQueue);
                    }
                  }}
                  className="font-mono-code inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[var(--accent)] px-4 text-[11px] font-bold tracking-[0.14em] text-[var(--accent-fg)] uppercase shadow-[0_10px_28px_var(--accent-glow)] transition-[filter] hover:brightness-110 sm:px-6"
                >
                  {heroIsActive && playing ? (
                    <>
                      <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current pl-0.5" aria-hidden="true" />
                      <span className="sm:hidden">Play</span>
                      <span className="hidden sm:inline">Play Track</span>
                    </>
                  )}
                </motion.button>

                <button
                  type="button"
                  onClick={() => {
                    if (!heroIsActive) onPlaySong(heroSong, allQueue);
                    onOpenNowPlaying();
                  }}
                  className="font-mono-code inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)]/70 px-3.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--text)] uppercase transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)] sm:px-5"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sm:hidden">Stage</span>
                  <span className="hidden sm:inline">Full Stage</span>
                </button>

                <button
                  type="button"
                  onClick={onShuffleAll}
                  aria-label="Shuffle all tracks"
                  className="font-mono-code inline-flex h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)]/70 text-[11px] font-semibold tracking-[0.12em] text-[var(--text)] uppercase transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)] sm:w-auto sm:px-4 lg:hidden"
                >
                  <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Shuffle</span>
                </button>

                <BracketWaveform playing={heroIsActive && playing} className="ml-1 hidden sm:flex" />
              </div>
            </div>

            {/* CENTER: Tilted Floating Album Sleeve + Peeking Vinyl + Quick Stepper */}
            <div className="flex items-center justify-center lg:px-4">
              <div className="relative inline-flex items-center justify-center">
                {/* Atmospheric cover glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-[84%] w-[84%] rounded-full opacity-45 blur-3xl transition-[background] duration-700"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--cover-accent, var(--accent)), var(--cover-accent-2, var(--accent-bright)))',
                  }}
                />

                {/* Peeking vinyl disc anchored tightly to the sleeve container */}
                <motion.div
                  aria-hidden="true"
                  animate={{ x: heroIsActive && playing ? 42 : 20 }}
                  transition={{ type: 'spring', stiffness: 190, damping: 24 }}
                  className="hidden h-[205px] w-[205px] rounded-full border border-white/10 bg-[#0b0b0e] shadow-2xl sm:absolute sm:right-0 sm:flex md:h-[230px] md:w-[230px]"
                  style={{
                    backgroundImage:
                      'repeating-radial-gradient(circle at center, #15151a 0px, #15151a 2px, #09090d 3px, #09090d 5px)',
                  }}
                >
                  <div
                    className={cn(
                      'animate-vinyl m-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-4 border-[#181820]',
                      !(heroIsActive && playing) && 'animate-vinyl-paused'
                    )}
                    style={{ background: 'var(--cover-accent, var(--accent))' }}
                  >
                    {heroSong.cover && (
                      <img src={heroSong.cover} alt="" className="h-full w-full object-cover opacity-80" />
                    )}
                  </div>
                </motion.div>

                <AnimatePresence mode="wait">
                  <motion.button
                    key={heroSong.id}
                    type="button"
                    onClick={() => {
                      if (!heroIsActive) onPlaySong(heroSong, allQueue);
                      onOpenNowPlaying();
                    }}
                    aria-label={`Open stage for ${heroSong.title}`}
                    initial={{ opacity: 0, x: 30, rotate: 4, scale: 0.94 }}
                    animate={{ opacity: 1, x: 0, rotate: -3, scale: 1 }}
                    exit={{ opacity: 0, x: -30, rotate: -8, scale: 0.94 }}
                    whileHover={{ rotate: 0, scale: 1.03 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 26 }}
                    className="relative z-10 h-[220px] w-[220px] overflow-hidden rounded-2xl border border-white/15 bg-[var(--surface-2)] shadow-[0_32px_70px_rgba(0,0,0,0.52)] sm:mr-8 md:h-[268px] md:w-[268px]"
                  >
                    {heroSong.cover ? (
                      <img
                        src={heroSong.cover}
                        alt={`${heroSong.title} cover`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                        <Music2 className="h-16 w-16 opacity-40" />
                      </div>
                    )}
                  </motion.button>
                </AnimatePresence>

                {/* Inline Prev / Next pill anchored to the sleeve container */}
                <div className="glass-chrome absolute -bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center overflow-hidden rounded-full sm:-translate-x-[62%]">
                  <button
                    type="button"
                    onClick={() => stepHero(-1)}
                    aria-label="Previous track"
                    className="flex h-8.5 w-10 items-center justify-center text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]/65"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="h-4 w-px bg-[var(--border)]" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => stepHero(1)}
                    aria-label="Next track"
                    className="flex h-8.5 w-10 items-center justify-center text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]/65"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT: Orbital Arc Track Selector (Nike right-edge curve rail) */}
            {arcSongs.length > 1 && (
              <div
                aria-label="Quick track switcher"
                className="hidden flex-col items-end justify-center gap-3 xl:flex"
              >
                {arcSongs.map(({ song, offset }) => {
                  const active = offset === 0;
                  const curveX = offset === 0 ? -18 : Math.abs(offset) === 1 ? -6 : 12;
                  return (
                    <motion.button
                      key={`${song.id}-${offset}`}
                      type="button"
                      title={`${song.title} - ${song.artist || 'Unknown'}`}
                      onClick={() => onPlaySong(song, allQueue)}
                      animate={{ x: curveX, scale: active ? 1.16 : 0.92, opacity: active ? 1 : 0.62 }}
                      whileHover={{ scale: active ? 1.2 : 1.05, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                      className={cn(
                        'relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border bg-[var(--surface-2)] shadow-[var(--shadow-sm)]',
                        active
                          ? 'border-[var(--cover-accent,var(--accent))] ring-2 ring-[var(--cover-glow,var(--accent-glow))]'
                          : 'border-[var(--border-strong)]'
                      )}
                    >
                      {song.cover ? (
                        <img src={song.cover} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Music2 className="h-4 w-4 text-[var(--text-subtle)]" />
                      )}
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* =================================================================
          01 / QUICK PICKS (Tactile 1px segmented bento grid)
          ================================================================= */}
      <section aria-label="Quick picks">
        <div className="mb-4 flex items-baseline justify-between border-b border-[var(--border)] pb-2.5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono-code text-[11px] font-bold text-[var(--accent-bright)]">
              01
            </span>
            <h2 className="font-display text-lg font-bold text-[var(--text)]">Quick Picks</h2>
          </div>
          <span className="font-mono-code text-[11px] text-[var(--text-subtle)]">
            {artistCount} ARTISTS
          </span>
        </div>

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
                        ? 'scale-100 opacity-100'
                        : 'scale-90 opacity-0 group-hover:scale-100 group-hover:opacity-100'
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

      {/* =================================================================
          02 / JUMP BACK IN
          ================================================================= */}
      {recentSongs.length > 0 && (
        <section>
          <div className="mb-4 flex items-baseline justify-between border-b border-[var(--border)] pb-2.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono-code text-[11px] font-bold text-[var(--accent-bright)]">
                02
              </span>
              <h2 className="font-display text-lg font-bold text-[var(--text)]">Jump Back In</h2>
            </div>
            <button
              type="button"
              onClick={() => onSwitchView('library')}
              className="font-mono-code text-[11px] font-semibold tracking-wider text-[var(--accent-bright)] uppercase hover:underline"
            >
              See all {allSongs.length}
            </button>
          </div>
          <div className="grid auto-cols-[164px] grid-flow-col gap-4 overflow-x-auto pb-2 sm:auto-cols-[182px]">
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
                      className="absolute right-2.5 bottom-2.5 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] opacity-0 shadow-[0_6px_18px_var(--accent-glow)] transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100"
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

      {/* =================================================================
          03 / FEATURED ALBUMS
          ================================================================= */}
      {featuredAlbums.length > 0 && (
        <section>
          <div className="mb-4 flex items-baseline justify-between border-b border-[var(--border)] pb-2.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono-code text-[11px] font-bold text-[var(--accent-bright)]">
                03
              </span>
              <h2 className="font-display text-lg font-bold text-[var(--text)]">Featured Albums</h2>
            </div>
            <button
              type="button"
              onClick={() => onSwitchView('albums')}
              className="font-mono-code text-[11px] font-semibold tracking-wider text-[var(--accent-bright)] uppercase hover:underline"
            >
              Browse all {albums.length}
            </button>
          </div>
          <div className="grid auto-cols-[164px] grid-flow-col gap-4 overflow-x-auto pb-2 sm:auto-cols-[182px]">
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
                      className="absolute right-2.5 bottom-2.5 flex h-10 w-10 translate-y-2 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] opacity-0 shadow-[0_6px_18px_var(--accent-glow)] transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100"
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

      {/* =================================================================
          04 / GENRE MIXES
          ================================================================= */}
      {genres.length > 0 && (
        <section>
          <div className="mb-4 flex items-baseline justify-between border-b border-[var(--border)] pb-2.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono-code text-[11px] font-bold text-[var(--accent-bright)]">
                04
              </span>
              <h2 className="font-display text-lg font-bold text-[var(--text)]">Mixes by Genre</h2>
            </div>
          </div>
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
                    <div className="font-mono-code mt-1 text-[11px] text-[var(--text-muted)] uppercase">
                      {g.count} tracks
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
