import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  motion,
  AnimatePresence,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ChevronDown,
  Disc3,
  Heart,
  ListMusic,
  MessageSquareQuote,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RepeatMode, Song } from '../../types/music';
import { cn, fmtTime } from '../../lib/utils';
import { WaveformProgressBar } from '../ui/WaveformProgressBar';
import { VolumeSlider } from '../ui/VolumeSlider';
import { BracketWaveform } from '../ui/BracketWaveform';

interface NowPlayingStageProps {
  open: boolean;
  song: Song | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  muted: boolean;
  isLiked: boolean;
  queue: string[];
  queuePos: number;
  getSongById: (id?: string | null) => Song | null;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekPct: (pct: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleLike: (id?: string) => void;
  onGoArtist: (artist?: string) => void;
  onGoAlbum: (album?: string) => void;
  onJumpQueue: (idx: number) => void;
}

export function NowPlayingStage({
  open,
  song,
  playing,
  currentTime,
  duration,
  shuffle,
  repeat,
  volume,
  muted,
  isLiked,
  queue,
  queuePos,
  getSongById,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeekPct,
  onToggleShuffle,
  onCycleRepeat,
  onVolumeChange,
  onToggleMute,
  onToggleLike,
  onGoArtist,
  onGoAlbum,
  onJumpQueue,
}: NowPlayingStageProps) {
  const [sideTab, setSideTab] = useState<'lyrics' | 'queue' | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const touchStartY = useRef(0);

  // 3D Sleeve Tilt + Directional Glow + Specular Sheen
  const cardX = useMotionValue(0);
  const cardY = useMotionValue(0);
  const rotateY = useSpring(useTransform(cardX, [-0.5, 0.5], [-10, 10]), {
    stiffness: 220,
    damping: 22,
  });
  const rotateX = useSpring(useTransform(cardY, [-0.5, 0.5], [10, -10]), {
    stiffness: 220,
    damping: 22,
  });
  const glowOffsetX = useSpring(useTransform(cardX, [-0.5, 0.5], [-34, 34]), {
    stiffness: 180,
    damping: 22,
  });
  const glowOffsetY = useSpring(useTransform(cardY, [-0.5, 0.5], [-34, 34]), {
    stiffness: 180,
    damping: 22,
  });
  const sheenX = useSpring(useTransform(cardX, [-0.5, 0.5], [15, 85]), {
    stiffness: 200,
    damping: 24,
  });
  const sheenY = useSpring(useTransform(cardY, [-0.5, 0.5], [15, 85]), {
    stiffness: 200,
    damping: 24,
  });
  const sleeveSheen = useMotionTemplate`radial-gradient(240px circle at ${sheenX}% ${sheenY}%, var(--cover-glow, rgba(251, 113, 133, 0.28)), transparent 68%)`;

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => closeBtnRef.current?.focus(), 80);
      return () => clearTimeout(t);
    }
  }, [open]);

  function handleArtPointer(e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    cardX.set((e.clientX - rect.left) / rect.width - 0.5);
    cardY.set((e.clientY - rect.top) / rect.height - 0.5);
  }

  function resetArtPointer() {
    cardX.set(0);
    cardY.set(0);
  }

  const effectiveDuration = duration || song?.duration || 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;
  const upcomingIds = queue.slice(Math.max(0, queuePos + 1), queuePos + 24);
  const watermarkWord = useMemo(() => {
    const raw = (song?.artist || 'SOUND').split(/[\s,&]+/)[0] || 'SOUND';
    return raw.slice(0, 10).toUpperCase();
  }, [song]);

  return (
    <AnimatePresence>
      {open && song && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Now Playing"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          className="fixed inset-0 z-[500] flex flex-col overflow-hidden bg-[var(--bg-deep)]"
        >
          {/* Multi-layered Dynamic Cover Atmosphere */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {song.cover && (
              <div
                className="absolute inset-0 scale-125 bg-cover bg-center opacity-30 blur-[95px] saturate-[1.5] transition-all duration-700"
                style={{ backgroundImage: `url('${song.cover}')` }}
              />
            )}

            {/* Giant background watermark typography (Nike showcase touch) */}
            <AnimatePresence mode="wait">
              <motion.div
                key={watermarkWord}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="font-display absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[clamp(6rem,18vw,16rem)] leading-none font-extrabold tracking-[-0.04em] text-[var(--watermark)] select-none"
              >
                {watermarkWord}
              </motion.div>
            </AnimatePresence>

            {/* Diagonal cover-accent sweep slash triggered on track switch */}
            <div
              key={`stage-slash-${song.id}`}
              className="animate-slash-sweep absolute inset-y-0 left-0 w-[40%]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, var(--cover-glow, rgba(225,29,72,0.34)) 50%, transparent 100%)',
              }}
            />

            <motion.div
              animate={
                playing
                  ? { scale: [1, 1.09, 1], opacity: [0.42, 0.62, 0.42] }
                  : { scale: 1, opacity: 0.3 }
              }
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute top-1/3 left-1/3 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[130px] transition-[background] duration-700"
              style={{
                background:
                  'radial-gradient(circle, var(--cover-tint-1, rgba(225,29,72,0.34)) 0%, transparent 70%)',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, transparent 0%, var(--bg-deep) 92%)',
              }}
            />
          </div>

          {/* Segmented Top Bar */}
          <div
            onTouchStart={(e) => {
              touchStartY.current = e.touches[0].clientY;
            }}
            onTouchEnd={(e) => {
              if (e.changedTouches[0].clientY - touchStartY.current > 55) onClose();
            }}
            className="relative z-10 flex shrink-0 items-center justify-between border-b border-[var(--border)] px-5 py-3.5 md:px-10"
          >
            <div className="flex items-center gap-3">
              <span className="font-mono-code text-[11px] font-semibold tracking-[0.16em] text-[var(--text-muted)] uppercase">
                Now Playing
              </span>
              <BracketWaveform playing={playing} className="h-7 w-10" />
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Minimize Now Playing"
              className="glass-chrome flex h-10 w-10 items-center justify-center rounded-full text-[var(--text)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)]"
            >
              <ChevronDown className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Main Stage */}
          <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-start gap-6 overflow-y-auto px-4 pt-4 pb-8 md:flex-row md:flex-wrap md:content-center md:items-center md:justify-center md:gap-10 md:px-8 xl:flex-nowrap xl:gap-12">
            {/* 3D Album Sleeve + Peeking Spinning Vinyl */}
            <div
              onMouseMove={handleArtPointer}
              onMouseLeave={resetArtPointer}
              className="relative flex shrink-0 items-center justify-center py-1 md:pr-10 lg:pr-12"
            >
              <motion.div
                aria-hidden="true"
                style={{
                  x: glowOffsetX,
                  y: glowOffsetY,
                  background:
                    'linear-gradient(135deg, var(--cover-accent, var(--accent)), var(--cover-accent-2, var(--accent-bright)))',
                }}
                className="pointer-events-none absolute h-[76%] w-[76%] opacity-45 blur-3xl transition-[background] duration-700"
              />

              <motion.div
                aria-hidden="true"
                initial={false}
                animate={{ x: playing ? 44 : 16 }}
                transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                className="absolute right-0 hidden h-[min(250px,28vw)] w-[min(250px,28vw)] items-center justify-center rounded-full border border-white/10 bg-[#0b0b0e] shadow-2xl md:flex lg:h-[min(300px,28vw)] lg:w-[min(300px,28vw)]"
                style={{
                  backgroundImage:
                    'repeating-radial-gradient(circle at center, #141418 0px, #141418 2px, #09090c 3px, #09090c 5px)',
                }}
              >
                <div
                  className={cn(
                    'animate-vinyl flex h-full w-full items-center justify-center',
                    !playing && 'animate-vinyl-paused'
                  )}
                >
                  <div
                    className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-[#18181f] shadow-inner lg:h-24 lg:w-24"
                    style={{ background: 'var(--cover-accent, var(--accent))' }}
                  >
                    {song.cover ? (
                      <img src={song.cover} alt="" className="h-full w-full object-cover opacity-85" />
                    ) : (
                      <Disc3 className="h-8 w-8 text-white/80" />
                    )}
                  </div>
                  <div className="absolute h-4 w-4 rounded-full border border-white/25 bg-[#050507]" />
                </div>
              </motion.div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={song.id}
                  initial={{ opacity: 0, x: 32, scale: 0.94 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -32, scale: 0.94 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                  style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
                  className="relative z-10 h-[min(220px,56vw)] w-[min(220px,56vw)] overflow-hidden rounded-2xl border border-white/15 bg-[var(--surface-2)] shadow-[0_28px_72px_rgba(0,0,0,0.72)] md:h-[min(280px,31vw)] md:w-[min(280px,31vw)] lg:h-[min(330px,31vw)] lg:w-[min(330px,31vw)]"
                >
                  {song.cover ? (
                    <img
                      src={song.cover}
                      alt={`${song.title} cover`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                      <Music2 className="h-20 w-20 opacity-40" aria-hidden="true" />
                    </div>
                  )}

                  <motion.div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{ background: sleeveSheen }}
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Track Info & Control Console */}
            <div className="glass-chrome flex w-full max-w-[440px] flex-col gap-4 rounded-3xl p-5 sm:p-6">
              <div className="text-center md:text-left">
                <h2 className="font-display pb-0.5 text-2xl font-extrabold text-[var(--text)] sm:text-3xl">
                  {song.title}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoArtist(song.artist);
                  }}
                  className="mt-0.5 text-base font-semibold hover:underline"
                  style={{ color: 'var(--cover-accent-2, var(--accent-bright))' }}
                >
                  {song.artist || 'Unknown Artist'}
                </button>
                {song.album && (
                  <div className="mt-1 flex items-center justify-center gap-1.5 text-xs text-[var(--text-muted)] md:justify-start">
                    <Disc3 className="h-3.5 w-3.5 text-[var(--accent-bright)]" aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoAlbum(song.album);
                      }}
                      className="hover:text-[var(--text)] hover:underline"
                    >
                      {song.album}
                    </button>
                  </div>
                )}
              </div>

              {/* Segmented Action Tabs */}
              <div className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => onToggleLike(song.id)}
                  aria-pressed={isLiked}
                  className={cn(
                    'font-mono-code inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-semibold uppercase transition-colors',
                    isLiked
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                      : 'border-[var(--border-strong)] bg-[var(--surface-2)]/70 text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  <Heart className={cn('h-3.5 w-3.5', isLiked && 'fill-current')} aria-hidden="true" />
                  <span>{isLiked ? 'Liked' : 'Like'}</span>
                </motion.button>

                <button
                  type="button"
                  onClick={() => setSideTab((t) => (t === 'lyrics' ? null : 'lyrics'))}
                  aria-pressed={sideTab === 'lyrics'}
                  className={cn(
                    'font-mono-code inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-semibold uppercase transition-colors',
                    sideTab === 'lyrics'
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                      : 'border-[var(--border-strong)] bg-[var(--surface-2)]/70 text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lyrics</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSideTab((t) => (t === 'queue' ? null : 'queue'))}
                  aria-pressed={sideTab === 'queue'}
                  className={cn(
                    'font-mono-code inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-semibold uppercase transition-colors',
                    sideTab === 'queue'
                      ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                      : 'border-[var(--border-strong)] bg-[var(--surface-2)]/70 text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Up Next</span>
                </button>
              </div>

              {/* Samsung-Style Scrubber */}
              <div>
                <WaveformProgressBar
                  progress={pct}
                  duration={effectiveDuration}
                  isPlaying={playing}
                  onSeek={onSeekPct}
                  variant="stage"
                />
                <div className="font-mono-code mt-2 flex justify-between text-xs text-[var(--text-muted)]">
                  <span>{fmtTime(currentTime)}</span>
                  <span>{fmtTime(effectiveDuration)}</span>
                </div>
              </div>

              {/* Transport Controls */}
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onToggleShuffle}
                  aria-label="Shuffle"
                  aria-pressed={shuffle}
                  className={cn(
                    'flex h-11 w-11 items-center justify-center rounded-full transition-colors',
                    shuffle
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                  )}
                >
                  <Shuffle className="h-5 w-5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Previous track"
                  className="flex h-12 w-12 items-center justify-center rounded-full text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]/60"
                >
                  <SkipBack className="h-5 w-5 fill-current" aria-hidden="true" />
                </button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.07 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={onTogglePlay}
                  aria-label={playing ? 'Pause' : 'Play'}
                  className="relative mx-2 flex h-15 w-15 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-[0_10px_32px_var(--accent-glow)]"
                >
                  {playing && (
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: [1, 1.32], opacity: [0.45, 0] }}
                      transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                      className="pointer-events-none absolute inset-0 rounded-full border-2 border-[var(--accent-bright)]"
                    />
                  )}
                  {playing ? (
                    <Pause className="h-6 w-6 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="h-6 w-6 fill-current pl-0.5" aria-hidden="true" />
                  )}
                </motion.button>

                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Next track"
                  className="flex h-12 w-12 items-center justify-center rounded-full text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]/60"
                >
                  <SkipForward className="h-5 w-5 fill-current" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onCycleRepeat}
                  aria-label="Cycle repeat mode"
                  className={cn(
                    'flex h-11 w-11 items-center justify-center rounded-full transition-colors',
                    repeat !== 'off'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                  )}
                >
                  {repeat === 'one' ? (
                    <Repeat1 className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Repeat className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Volume */}
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
                  className="text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <VolumeSlider
                  value={volume}
                  muted={muted}
                  onChange={onVolumeChange}
                  className="flex-1"
                />
              </div>
            </div>

            {/* Expandable Lyrics / Up Next Glass Panel */}
            <AnimatePresence>
              {sideTab ? (
                <motion.div
                  key="side-panel"
                  initial={{ opacity: 0, y: 14, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="glass-chrome flex h-[260px] w-full max-w-[440px] shrink-0 flex-col rounded-3xl p-5 md:max-w-[740px] xl:h-[420px] xl:w-[310px] xl:max-w-none"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                    <span className="font-mono-code text-xs font-bold tracking-widest text-[var(--accent-bright)] uppercase">
                      {sideTab === 'queue' ? 'Up Next' : 'Lyrics'}
                    </span>
                    <span className="text-xs text-[var(--text-subtle)]">
                      {sideTab === 'queue' ? `${upcomingIds.length} queued` : song.title}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto pr-1">
                    {sideTab === 'lyrics' ? (
                      song.lyrics ? (
                        <p className="whitespace-pre-wrap text-sm leading-loose text-[var(--text)]">
                          {song.lyrics}
                        </p>
                      ) : (
                        <div className="flex h-full items-center justify-center text-center text-sm text-[var(--text-subtle)]">
                          No lyrics available for this track.
                        </div>
                      )
                    ) : upcomingIds.length === 0 ? (
                      <div className="flex h-full items-center justify-center text-center text-sm text-[var(--text-subtle)]">
                        End of queue. Play an album or playlist to fill Up Next.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {upcomingIds.map((id, offset) => {
                          const s = getSongById(id);
                          if (!s) return null;
                          const qIndex = queuePos + 1 + offset;
                          return (
                            <button
                              key={`${id}-${qIndex}`}
                              type="button"
                              onClick={() => onJumpQueue(qIndex)}
                              className="flex w-full items-center gap-2.5 p-2 text-left transition-colors hover:bg-[var(--surface-hover)]"
                            >
                              {s.cover ? (
                                <img
                                  src={s.cover}
                                  alt=""
                                  loading="lazy"
                                  className="h-9 w-9 shrink-0 object-cover"
                                />
                              ) : (
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--surface-2)] text-[var(--text-subtle)]">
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
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              ) : (
                upcomingIds.length > 0 && (
                  <div
                    key="arc-preview"
                    aria-label="Up Next Arc"
                    className="hidden flex-col items-end gap-3.5 xl:flex"
                  >
                    <span className="font-mono-code text-[10px] font-semibold tracking-[0.16em] text-[var(--text-subtle)] uppercase">
                      Next Up
                    </span>
                    {upcomingIds.slice(0, 4).map((id, idx) => {
                      const s = getSongById(id);
                      if (!s) return null;
                      const curveX = idx === 1 || idx === 2 ? -14 : 0;
                      return (
                        <motion.button
                          key={`${id}-${idx}`}
                          type="button"
                          title={`${s.title} - ${s.artist || 'Unknown'}`}
                          onClick={() => onJumpQueue(queuePos + 1 + idx)}
                          style={{ x: curveX }}
                          whileHover={{ scale: 1.08, x: curveX - 4 }}
                          className="flex h-13 w-13 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] shadow-xl transition-colors hover:border-[var(--cover-accent,var(--accent))]"
                        >
                          {s.cover ? (
                            <img src={s.cover} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <Music2 className="h-4 w-4 text-[var(--text-subtle)]" />
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                )
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
