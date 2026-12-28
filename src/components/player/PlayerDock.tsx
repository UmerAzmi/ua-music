import { motion } from 'motion/react';
import {
  Shuffle,
  SkipBack,
  RotateCcw,
  RotateCw,
  Play,
  Pause,
  SkipForward,
  Repeat,
  Repeat1,
  Heart,
  ListMusic,
  MessageSquareQuote,
  Info,
  Maximize2,
  Volume2,
  VolumeX,
  Music2,
} from 'lucide-react';
import type { DrawerMode, RepeatMode, Song } from '../../types/music';
import { cn, fmtTime } from '../../lib/utils';
import { Tooltip } from '../ui/Tooltip';
import { WaveformProgressBar } from '../ui/WaveformProgressBar';
import { VolumeSlider } from '../ui/VolumeSlider';
import { BracketWaveform } from '../ui/BracketWaveform';

interface PlayerDockProps {
  currentSong: Song | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  muted: boolean;
  isLiked: boolean;
  activeDrawer: DrawerMode;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekPct: (pct: number) => void;
  onSeekRelative: (secs: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleLike: (id?: string) => void;
  onToggleDrawer: (drawer: Exclude<DrawerMode, null>) => void;
  onOpenNowPlaying: () => void;
  onGoArtist: (artist?: string) => void;
}

export function PlayerDock({
  currentSong,
  playing,
  currentTime,
  duration,
  shuffle,
  repeat,
  volume,
  muted,
  isLiked,
  activeDrawer,
  onTogglePlay,
  onPrev,
  onNext,
  onSeekPct,
  onSeekRelative,
  onToggleShuffle,
  onCycleRepeat,
  onVolumeChange,
  onToggleMute,
  onToggleLike,
  onToggleDrawer,
  onOpenNowPlaying,
  onGoArtist,
}: PlayerDockProps) {
  const effectiveDuration = duration || currentSong?.duration || 0;
  const pct = effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <footer
      aria-label="Audio player controls"
      className="pointer-events-none fixed inset-x-0 bottom-[74px] z-40 px-3 lg:bottom-3 lg:px-6"
    >
      <div className="glass-chrome pointer-events-auto relative mx-auto w-full max-w-[1440px] overflow-hidden rounded-2xl lg:rounded-full">
        {/* Mobile subtle top live line */}
        <div className="pointer-events-none absolute top-0 right-0 left-0 h-[2.5px] bg-[var(--border)] lg:hidden">
          <div
            className="h-full transition-[width,background] duration-150"
            style={{
              width: `${pct}%`,
              background:
                'linear-gradient(90deg, var(--cover-accent, var(--accent)), var(--cover-accent-2, var(--accent-bright)))',
            }}
          />
        </div>

        <div className="grid h-[64px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 md:h-[88px] md:grid-cols-[minmax(220px,1.05fr)_minmax(300px,1.8fr)_minmax(200px,1.05fr)] md:gap-4 md:px-5 md:py-2">
          {/* Left: Current Track Card */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (currentSong) onOpenNowPlaying();
              }}
              aria-label={currentSong ? 'Expand Now Playing' : 'No song selected'}
              className="group flex min-w-0 flex-1 items-center gap-3 rounded-full p-1 pr-3 text-left transition-colors hover:bg-[var(--surface-hover)]/45"
            >
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] md:h-12 md:w-12">
                {currentSong?.cover ? (
                  <img
                    src={currentSong.cover}
                    alt=""
                    decoding="async"
                    className={cn(
                      'h-full w-full object-cover transition-transform duration-500 group-hover:scale-105',
                      playing && 'scale-[1.03]'
                    )}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                    <Music2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-[var(--text)]">
                  {currentSong ? currentSong.title : 'Select a track'}
                </div>
                <div className="truncate text-xs text-[var(--text-muted)]">
                  {currentSong ? (
                    <span
                      role="link"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onGoArtist(currentSong.artist);
                      }}
                      className="hover:text-[var(--accent-bright)] hover:underline"
                    >
                      {currentSong.artist || 'Unknown'}
                    </span>
                  ) : (
                    'Ready to stream'
                  )}
                </div>
              </div>
            </button>

            {currentSong && (
              <Tooltip content={isLiked ? 'Unlike song' : 'Like song'} position="top">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.8 }}
                  animate={isLiked ? { scale: [1, 1.25, 1] } : { scale: 1 }}
                  transition={{ duration: 0.25 }}
                  onClick={() => onToggleLike(currentSong.id)}
                  aria-label="Like current song"
                  aria-pressed={isLiked}
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors',
                    isLiked
                      ? 'text-[var(--accent-bright)]'
                      : 'text-[var(--text-subtle)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--accent-bright)]'
                  )}
                >
                  <Heart className={cn('h-[18px] w-[18px]', isLiked && 'fill-current')} aria-hidden="true" />
                </motion.button>
              </Tooltip>
            )}
          </div>

          {/* Center: Controls + Samsung-style Line + Wave Scrubber */}
          <div className="flex flex-col items-center justify-center gap-1.5">
            <div className="flex items-center gap-1 md:gap-1.5">
              <div className="hidden md:inline-flex">
                <Tooltip content="Shuffle (S)" position="top">
                  <button
                    type="button"
                    onClick={onToggleShuffle}
                    aria-label="Shuffle"
                    aria-pressed={shuffle}
                    className={cn(
                      'flex h-8.5 w-8.5 items-center justify-center rounded-full transition-colors',
                      shuffle
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                    )}
                  >
                    <Shuffle className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>

              <div className="hidden sm:inline-flex">
                <Tooltip content="Previous (P)" position="top">
                  <button
                    type="button"
                    onClick={onPrev}
                    aria-label="Previous track"
                    className="flex h-8.5 w-8.5 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]"
                  >
                    <SkipBack className="h-4 w-4 fill-current" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>

              <div className="hidden lg:inline-flex">
                <Tooltip content="Rewind 10s" position="top">
                  <button
                    type="button"
                    onClick={() => onSeekRelative(-10)}
                    aria-label="Rewind 10 seconds"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-subtle)] transition-colors hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>

              <motion.button
                type="button"
                whileHover={{ scale: 1.07 }}
                whileTap={{ scale: 0.94 }}
                onClick={onTogglePlay}
                aria-label={playing ? 'Pause' : 'Play'}
                className="relative mx-1 flex h-10 w-10 items-center justify-center rounded-full transition-[background,color,box-shadow] duration-500 md:h-9.5 md:w-9.5"
                style={{
                  background:
                    'linear-gradient(135deg, var(--cover-accent, var(--accent)), var(--cover-accent-2, var(--accent-bright)))',
                  color: 'var(--cover-fg, var(--accent-fg))',
                  boxShadow: '0 6px 22px var(--cover-glow, var(--accent-glow))',
                }}
              >
                {playing ? (
                  <Pause className="h-[17px] w-[17px] fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-[17px] w-[17px] fill-current pl-0.5" aria-hidden="true" />
                )}
              </motion.button>

              <div className="hidden lg:inline-flex">
                <Tooltip content="Forward 10s" position="top">
                  <button
                    type="button"
                    onClick={() => onSeekRelative(10)}
                    aria-label="Forward 10 seconds"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-subtle)] transition-colors hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>

              <Tooltip content="Next (N)" position="top">
                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Next track"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)] md:h-8.5 md:w-8.5"
                >
                  <SkipForward className="h-4 w-4 fill-current" aria-hidden="true" />
                </button>
              </Tooltip>

              <div className="hidden md:inline-flex">
                <Tooltip content={`Repeat: ${repeat}`} position="top">
                  <button
                    type="button"
                    onClick={onCycleRepeat}
                    aria-label="Cycle repeat mode"
                    className={cn(
                      'flex h-8.5 w-8.5 items-center justify-center rounded-full transition-colors',
                      repeat !== 'off'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                    )}
                  >
                    {repeat === 'one' ? (
                      <Repeat1 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Repeat className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </Tooltip>
              </div>
            </div>

            {/* Desktop Progress Bar */}
            <div className="hidden w-full max-w-[540px] items-center gap-2.5 md:flex">
              <span className="font-mono-code w-9 text-[11px] text-[var(--text-subtle)]">
                {fmtTime(currentTime)}
              </span>
              <WaveformProgressBar
                progress={pct}
                duration={effectiveDuration}
                isPlaying={playing}
                onSeek={onSeekPct}
                variant="dock"
              />
              <span className="font-mono-code w-9 text-right text-[11px] text-[var(--text-subtle)]">
                {fmtTime(effectiveDuration)}
              </span>
            </div>
          </div>

          {/* Right: Bracketed Live Indicator + Drawers + Volume */}
          <div className="hidden items-center justify-end gap-1 md:flex">
            <BracketWaveform playing={playing} className="mr-1.5 hidden xl:flex scale-90" />

            <Tooltip content="Up Next Queue (Q)" position="top" disabled={activeDrawer === 'queue'}>
              <button
                type="button"
                onClick={() => onToggleDrawer('queue')}
                aria-label="Toggle Queue"
                aria-expanded={activeDrawer === 'queue'}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-full transition-colors',
                  activeDrawer === 'queue'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                )}
              >
                <ListMusic className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>

            <Tooltip content="Lyrics" position="top" disabled={activeDrawer === 'lyrics'}>
              <button
                type="button"
                onClick={() => onToggleDrawer('lyrics')}
                aria-label="Toggle Lyrics"
                aria-expanded={activeDrawer === 'lyrics'}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-full transition-colors',
                  activeDrawer === 'lyrics'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                )}
              >
                <MessageSquareQuote className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>

            <Tooltip content="Track info" position="top" disabled={activeDrawer === 'details'}>
              <button
                type="button"
                onClick={() => onToggleDrawer('details')}
                aria-label="Toggle Track Info"
                aria-expanded={activeDrawer === 'details'}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-full transition-colors',
                  activeDrawer === 'details'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]'
                )}
              >
                <Info className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>

            {currentSong && (
              <Tooltip content="Immersive Stage" position="top" align="end">
                <button
                  type="button"
                  onClick={onOpenNowPlaying}
                  aria-label="Open Now Playing"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]"
                >
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </Tooltip>
            )}

            <div className="ml-2 hidden items-center gap-2 border-l border-[var(--border)] pl-3 lg:flex">
              <Tooltip content="Mute / Unmute (M)" position="top">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-hover)]/60 hover:text-[var(--text)]"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </Tooltip>

              <VolumeSlider
                value={volume}
                muted={muted}
                onChange={onVolumeChange}
                className="w-20"
              />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
