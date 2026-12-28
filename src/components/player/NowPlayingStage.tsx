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
import { QueueStrip, QueueWheel } from './QueueWheel';
import { LyricsView } from './LyricsView';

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
  const [isHoveringArt, setIsHoveringArt] = useState(false);
  const [canHover3D, setCanHover3D] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const touchStartY = useRef(0);
  const coverTouchX = useRef(0);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setCanHover3D(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  // 3D Sleeve Tilt + Hover-Only Subtle Specular Reflection (clean cover by default)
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
  const sheenX = useSpring(useTransform(cardX, [-0.5, 0.5], [15, 85]), {
    stiffness: 200,
    damping: 24,
  });
  const sheenY = useSpring(useTransform(cardY, [-0.5, 0.5], [15, 85]), {
    stiffness: 200,
    damping: 24,
  });
  const sleeveSheen = useMotionTemplate`radial-gradient(240px circle at ${sheenX}% ${sheenY}%, rgba(255, 255, 255, 0.16), transparent 68%)`;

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
    setIsHoveringArt(false);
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

          {/* Minimal Top Bar: mobile grab handle + sleek borderless close pill */}
          <div
            onTouchStart={(e) => {
              touchStartY.current = e.touches[0].clientY;
            }}
            onTouchEnd={(e) => {
              if (e.changedTouches[0].clientY - touchStartY.current > 55) onClose();
            }}
            className="relative z-10 flex shrink-0 items-center justify-between px-5 py-3.5 md:px-10"
          >
            <div className="flex items-center gap-3">
              <span className="font-mono-code text-[11px] font-semibold tracking-[0.16em] text-[var(--text-muted)] uppercase">
                Now Playing
              </span>
              <BracketWaveform playing={playing} className="h-7 w-10" />
            </div>

            {/* Subtle centered swipe-down grab handle on touch/mobile */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-[var(--border-strong)] md:hidden"
            />

            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Minimize Now Playing"
              className="group inline-flex h-9 items-center gap-2 rounded-full px-3 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)]/65 hover:text-[var(--text)]"
            >
              <span className="font-mono-code hidden text-[10px] font-semibold tracking-[0.14em] uppercase opacity-75 transition-opacity group-hover:opacity-100 md:inline">
                Close
              </span>
              <ChevronDown className="h-4 w-4 transition-transform duration-200 group-hover:translate-y-0.5" aria-hidden="true" />
            </button>
          </div>

          {/* Main Stage (Option A: Cover / Lyrics / Up Next crossfade inside a fixed-size slot with zero layout jump) */}
          <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-x-hidden overflow-y-auto px-4 pt-1 pb-4 max-[849px]:justify-evenly max-[849px]:py-2 min-[850px]:flex-row min-[850px]:flex-wrap min-[850px]:content-center min-[850px]:gap-x-10 min-[850px]:gap-y-5 min-[850px]:px-8 min-[850px]:py-4 xl:flex-nowrap xl:gap-12 xl:py-6">
            {/* Fixed-height Visual Slot: prevents controls shifting or scrollbar flashing during Cover <-> Lyrics <-> Up Next swaps */}
            <div className="relative flex h-[clamp(210px,min(72vw,34dvh),320px)] w-full max-w-[440px] shrink-0 items-center justify-center min-[850px]:h-[min(360px,50vh)] min-[850px]:w-[min(380px,38vw)] min-[850px]:max-w-none xl:h-[min(430px,62vh)] xl:w-[min(430px,38vw)]">
              <AnimatePresence initial={false}>
                {!sideTab ? (
                  <motion.div
                    key="cover-slot"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94, pointerEvents: 'none' }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    onMouseEnter={() => {
                      if (canHover3D) setIsHoveringArt(true);
                    }}
                    onMouseMove={(e) => {
                      if (canHover3D) handleArtPointer(e);
                    }}
                    onMouseLeave={resetArtPointer}
                    onTouchStart={(e) => {
                      coverTouchX.current = e.touches[0].clientX;
                    }}
                    onTouchEnd={(e) => {
                      const dx = e.changedTouches[0].clientX - coverTouchX.current;
                      if (dx < -48) onNext();
                      else if (dx > 48) onPrev();
                    }}
                    className="absolute inset-0 flex touch-pan-y items-center justify-center min-[850px]:pr-10 lg:pr-12"
                  >
                    <motion.div
                      aria-hidden="true"
                      initial={false}
                      animate={{ x: playing ? 44 : 16 }}
                      transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                      className="absolute right-0 hidden h-[min(250px,28vw)] w-[min(250px,28vw)] items-center justify-center rounded-full border border-white/10 bg-[#0b0b0e] shadow-2xl min-[850px]:flex lg:h-[min(300px,28vw)] lg:w-[min(300px,28vw)]"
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
                            <img
                              src={song.cover}
                              alt=""
                              decoding="async"
                              className="h-full w-full object-cover opacity-85"
                            />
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
                        style={canHover3D ? { rotateX, rotateY } : undefined}
                        className="relative z-10 h-[clamp(186px,min(68vw,32dvh),316px)] w-[clamp(186px,min(68vw,32dvh),316px)] overflow-hidden rounded-2xl border border-white/15 bg-[var(--surface-2)] shadow-[0_28px_72px_rgba(0,0,0,0.68)] min-[850px]:h-[min(280px,31vw)] min-[850px]:w-[min(280px,31vw)] lg:h-[min(330px,31vw)] lg:w-[min(330px,31vw)]"
                      >
                        {song.cover ? (
                          <img
                            src={song.cover}
                            alt={`${song.title} cover`}
                            decoding="async"
                            style={{ transform: 'translateZ(0)', backfaceVisibility: 'hidden' }}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                            <Music2 className="h-20 w-20 opacity-40" aria-hidden="true" />
                          </div>
                        )}

                        <motion.div
                          aria-hidden="true"
                          animate={{ opacity: isHoveringArt ? 1 : 0 }}
                          transition={{ duration: 0.22, ease: 'easeOut' }}
                          className="pointer-events-none absolute inset-0"
                          style={{ background: sleeveSheen }}
                        />
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>
                ) : sideTab === 'lyrics' ? (
                  <motion.div
                    key="lyrics-slot"
                    initial={{ opacity: 0, y: 12, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.985, pointerEvents: 'none' }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 flex flex-col overflow-hidden px-1"
                  >
                    <LyricsView
                      song={song}
                      currentTime={currentTime}
                      duration={duration}
                      onSeekPct={onSeekPct}
                      immersive
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key="queue-slot"
                    initial={{ opacity: 0, y: 12, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.985, pointerEvents: 'none' }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 flex flex-col overflow-hidden px-1"
                  >
                    <div className="mb-2 flex shrink-0 items-center justify-between px-1.5 pb-1">
                      <span className="font-mono-code text-[10px] font-bold tracking-[0.16em] text-[var(--text-muted)] uppercase">
                        Up Next
                      </span>
                      <span className="font-mono-code text-[10px] text-[var(--text-subtle)] uppercase">
                        {upcomingIds.length} queued
                      </span>
                    </div>

                    <div
                      style={{
                        WebkitMaskImage:
                          'linear-gradient(to bottom, transparent 0%, #000 6%, #000 88%, transparent 100%)',
                        maskImage:
                          'linear-gradient(to bottom, transparent 0%, #000 6%, #000 88%, transparent 100%)',
                      }}
                      className="no-scrollbar min-h-0 flex-1 overflow-y-auto pt-2 pb-10 pr-1"
                    >
                      {upcomingIds.length === 0 ? (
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
                                className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-[var(--surface-hover)]/55"
                              >
                                {s.cover ? (
                                  <img
                                    src={s.cover}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    className="h-11 w-11 shrink-0 rounded-xl border border-[var(--border)] object-cover"
                                  />
                                ) : (
                                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-subtle)]">
                                    <Music2 className="h-4 w-4" aria-hidden="true" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-sm font-semibold text-[var(--text)]">
                                    {s.title}
                                  </div>
                                  <div className="truncate text-xs text-[var(--text-muted)]">
                                    {s.artist || 'Unknown'}
                                  </div>
                                </div>
                                <span className="font-mono-code shrink-0 pr-1 text-[11px] text-[var(--text-subtle)]">
                                  {fmtTime(s.duration || 0)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Track Info & Control Console */}
            <div className="glass-chrome flex w-full max-w-[440px] flex-col gap-3 rounded-3xl p-4 min-[850px]:gap-4 min-[850px]:p-6">
              <div className="text-center">
                <h2 className="font-display line-clamp-2 pb-0.5 text-[22px] font-extrabold text-[var(--text)] min-[850px]:text-3xl">
                  {song.title}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoArtist(song.artist);
                  }}
                  className="mt-0.5 text-sm font-semibold hover:underline min-[850px]:text-base"
                  style={{ color: 'var(--cover-accent-2, var(--accent-bright))' }}
                >
                  {song.artist || 'Unknown Artist'}
                </button>
                {song.album && (
                  <div className="mt-0.5 flex items-center justify-center gap-1.5 text-xs text-[var(--text-muted)] min-[850px]:mt-1">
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
              <div className="flex flex-wrap items-center justify-center gap-2">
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

              {/* Transport Controls: sculpted Prev | Play | Next focal trio */}
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleShuffle}
                  aria-label="Shuffle"
                  aria-pressed={shuffle}
                  className={cn(
                    'flex h-9.5 w-9.5 items-center justify-center rounded-full transition-colors',
                    shuffle
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                      : 'text-[var(--text-subtle)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                  )}
                >
                  <Shuffle className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>

                <div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-2)]/55 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={onPrev}
                    aria-label="Previous track"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/80 text-[var(--text)] shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]"
                  >
                    <SkipBack className="h-[18px] w-[18px] fill-current" aria-hidden="true" />
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.93 }}
                    onClick={onTogglePlay}
                    aria-label={playing ? 'Pause' : 'Play'}
                    className="relative flex h-13 w-13 items-center justify-center rounded-full transition-[background,color,box-shadow] duration-500 min-[850px]:h-14 min-[850px]:w-14"
                    style={{
                      background:
                        'linear-gradient(135deg, var(--cover-accent, var(--accent)), var(--cover-accent-2, var(--accent-bright)))',
                      color: 'var(--cover-fg, var(--accent-fg))',
                      boxShadow: '0 10px 28px var(--cover-glow, var(--accent-glow))',
                    }}
                  >
                    {playing && (
                      <motion.span
                        aria-hidden="true"
                        animate={{ scale: [1, 1.32], opacity: [0.45, 0] }}
                        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                        className="pointer-events-none absolute inset-0 rounded-full border-2"
                        style={{ borderColor: 'var(--cover-accent-2, var(--accent-bright))' }}
                      />
                    )}
                    {playing ? (
                      <Pause className="h-6 w-6 fill-current" aria-hidden="true" />
                    ) : (
                      <Play className="h-6 w-6 fill-current pl-0.5" aria-hidden="true" />
                    )}
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={onNext}
                    aria-label="Next track"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)]/80 text-[var(--text)] shadow-[var(--shadow-sm)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]"
                  >
                    <SkipForward className="h-[18px] w-[18px] fill-current" aria-hidden="true" />
                  </motion.button>
                </div>

                <button
                  type="button"
                  onClick={onCycleRepeat}
                  aria-label="Cycle repeat mode"
                  className={cn(
                    'flex h-9.5 w-9.5 items-center justify-center rounded-full transition-colors',
                    repeat !== 'off'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                      : 'text-[var(--text-subtle)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                  )}
                >
                  {repeat === 'one' ? (
                    <Repeat1 className="h-[18px] w-[18px]" aria-hidden="true" />
                  ) : (
                    <Repeat className="h-[18px] w-[18px]" aria-hidden="true" />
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

            {/* Always-available QueueWheel (desktop >=1280px) and QueueStrip (tablet 850px-1279px) */}
            {queue.length > 0 && (
              <>
                <QueueWheel
                  queue={queue}
                  queuePos={queuePos}
                  playing={playing}
                  getSongById={getSongById}
                  onJumpQueue={onJumpQueue}
                  onPrev={onPrev}
                  onNext={onNext}
                  className="hidden xl:flex"
                />
                <div className="hidden basis-full justify-center min-[850px]:flex xl:hidden">
                  <QueueStrip
                    queue={queue}
                    queuePos={queuePos}
                    playing={playing}
                    getSongById={getSongById}
                    onJumpQueue={onJumpQueue}
                    onPrev={onPrev}
                    onNext={onNext}
                  />
                </div>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
