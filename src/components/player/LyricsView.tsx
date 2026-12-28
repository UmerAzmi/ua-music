import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Song } from '../../types/music';
import {
  fetchLyricsForSong,
  getCachedLyrics,
  saveSelectedLyricsAlternate,
  type LyricsResult,
} from '../../lib/lyrics';
import { cn } from '../../lib/utils';

interface LyricsViewProps {
  song: Song | null;
  currentTime: number;
  duration: number;
  onSeekPct?: (pct: number) => void;
  /** Spacious borderless typography + soft edge fade masks for Stage Cover Swap */
  immersive?: boolean;
}

export function LyricsView({
  song,
  currentTime,
  duration,
  onSeekPct,
  immersive = false,
}: LyricsViewProps) {
  const [result, setResult] = useState<LyricsResult | null>(() =>
    song ? getCachedLyrics(song) : null
  );
  const [loading, setLoading] = useState(false);
  // Always defaults to synced ON (not persisted in localStorage)
  const [syncEnabled, setSyncEnabled] = useState(true);
  const [userScrolling, setUserScrolling] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const resumeTimerRef = useRef<number | null>(null);

  const loadLyrics = useCallback(
    async (target: Song, force = false, signal?: AbortSignal) => {
      if (!force) {
        const cached = getCachedLyrics(target);
        if (cached) {
          setResult(cached);
          setLoading(false);
          return;
        }
      }
      setLoading(true);
      setResult(null);
      try {
        const data = await fetchLyricsForSong(target, { force, signal });
        if (!signal?.aborted) {
          setResult(data);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!signal?.aborted) {
          setResult({
            source: 'none',
            synced: null,
            plain: target.lyrics?.trim() || null,
            fetchedAt: Date.now(),
          });
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!song) {
      setResult(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    lineRefs.current = [];
    setUserScrolling(false);
    scrollRef.current?.scrollTo({ top: 0 });
    loadLyrics(song, false, controller.signal);
    return () => {
      controller.abort();
      if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    };
  }, [song?.id, loadLyrics]);

  const syncedLines = result?.synced || null;
  const activeIdx = useMemo(() => {
    if (!syncEnabled || !syncedLines || syncedLines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (currentTime + 0.15 >= syncedLines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [syncEnabled, syncedLines, currentTime]);

  // Smoothly auto-scroll active synced line inside ONLY the lyrics container
  useEffect(() => {
    if (!syncEnabled || !syncedLines || activeIdx < 0 || userScrolling) return;
    const container = scrollRef.current;
    const el = lineRefs.current[activeIdx];
    if (!container || !el) return;

    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, [syncEnabled, activeIdx, syncedLines, userScrolling]);

  function handleUserScrollIntent() {
    if (!syncEnabled) return;
    setUserScrolling(true);
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = window.setTimeout(() => setUserScrolling(false), 3200);
  }

  function handleLineClick(time: number) {
    if (!syncEnabled || !onSeekPct) return;
    const effective = duration || song?.duration || 0;
    if (effective <= 0) return;
    setUserScrolling(false);
    onSeekPct(Math.max(0, Math.min(100, (time / effective) * 100)));
  }

  function handleSwitchAlternate() {
    if (!song || !result?.alternates || result.alternates.length < 2) return;
    const nextIdx = ((result.activeAltIdx || 0) + 1) % result.alternates.length;
    setResult(saveSelectedLyricsAlternate(song, result, nextIdx));
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const altCount = result?.alternates?.length || 0;
  const activeAltNum = (result?.activeAltIdx || 0) + 1;

  if (!song) {
    return (
      <div className="flex h-full items-center justify-center py-12 text-center text-sm text-[var(--text-subtle)]">
        Play a song to view synced lyrics.
      </div>
    );
  }

  if (loading) {
    return (
      <div
        className={cn(
          'flex h-full flex-col justify-center space-y-3.5',
          immersive ? 'px-2 py-6 max-[849px]:items-center min-[850px]:items-start' : 'py-4'
        )}
        aria-label="Loading lyrics"
      >
        {[78, 56, 88, 62, 74, 52, 82].map((w, i) => (
          <div
            key={i}
            className={cn('skeleton-shimmer rounded-full', immersive ? 'h-5' : 'h-4')}
            style={{ width: `${w}%` }}
          />
        ))}
      </div>
    );
  }

  if (syncedLines && syncedLines.length > 0) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col">
        <div className={cn('mb-2 flex shrink-0 items-center justify-between', immersive && 'px-1.5 pb-1')}>
          <button
            type="button"
            aria-pressed={syncEnabled}
            onClick={() => {
              setSyncEnabled((prev) => {
                const next = !prev;
                if (!next) {
                  setUserScrolling(false);
                }
                return next;
              });
            }}
            title={syncEnabled ? 'Turn off synced lyrics' : 'Turn on synced lyrics'}
            className={cn(
              'font-mono-code inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9.5px] font-bold tracking-[0.14em] uppercase transition-all duration-200',
              syncEnabled
                ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--text)] shadow-[0_2px_12px_var(--accent-soft)]'
                : 'border-[var(--border)] bg-[var(--surface-2)]/40 text-[var(--text-subtle)] opacity-55 hover:border-[var(--border-strong)] hover:opacity-85'
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full transition-all duration-200',
                !syncEnabled && 'bg-[var(--text-subtle)] opacity-55'
              )}
              style={
                syncEnabled
                  ? {
                      background: 'var(--cover-accent-2, var(--accent-bright))',
                      boxShadow: '0 0 8px var(--cover-accent-2, var(--accent-bright))',
                    }
                  : undefined
              }
            />
            <span>Synced</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="font-mono-code text-[9.5px] tracking-[0.1em] text-[var(--text-subtle)] uppercase">
              {syncEnabled ? 'Tap line to seek' : 'Static view'}
            </span>
            {altCount > 1 && (
              <button
                type="button"
                onClick={handleSwitchAlternate}
                title="Wrong lyrics? Switch to another version"
                className="font-mono-code inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)]/65 px-2 py-0.5 text-[9px] font-semibold tracking-[0.08em] text-[var(--text-muted)] uppercase transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)]"
              >
                <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                <span>{activeAltNum}/{altCount}</span>
              </button>
            )}
          </div>
        </div>

        <div
          ref={scrollRef}
          onWheel={handleUserScrollIntent}
          onTouchMove={handleUserScrollIntent}
          style={
            immersive
              ? {
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, #000 12%, #000 84%, transparent 100%)',
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, #000 12%, #000 84%, transparent 100%)',
                }
              : undefined
          }
          className={cn(
            'no-scrollbar relative min-h-0 flex-1 overflow-y-auto scroll-smooth pr-1',
            immersive ? 'pt-7 pb-16' : 'pt-10 pb-20'
          )}
        >
          <div className={cn('flex flex-col', immersive ? 'gap-2.5' : 'gap-3')}>
            {syncedLines.map((line, i) => {
              const isActive = syncEnabled && i === activeIdx;
              const isPast = syncEnabled && activeIdx >= 0 && i < activeIdx;

              if (!syncEnabled) {
                return (
                  <p
                    key={`${i}-${line.time}`}
                    className={cn(
                      'px-1.5 font-medium text-[var(--text)] opacity-88',
                      immersive
                        ? 'py-1 text-[16px] leading-relaxed max-[849px]:text-center min-[850px]:text-left min-[850px]:text-[18px]'
                        : 'py-0.5 text-left text-[14px] leading-relaxed'
                    )}
                  >
                    {line.text}
                  </p>
                );
              }

              return (
                <button
                  key={`${i}-${line.time}`}
                  ref={(el) => {
                    lineRefs.current[i] = el;
                  }}
                  type="button"
                  onClick={() => handleLineClick(line.time)}
                  className={cn(
                    'w-full rounded-xl px-1.5 transition-all duration-300 hover:bg-[var(--surface-hover)]/35 hover:opacity-100',
                    immersive
                      ? 'max-[849px]:origin-center max-[849px]:text-center min-[850px]:origin-left min-[850px]:text-left'
                      : 'origin-left text-left',
                    immersive
                      ? isActive
                        ? 'scale-[1.03] py-1.5 text-[20px] font-extrabold leading-snug min-[850px]:text-[24px]'
                        : isPast
                        ? 'py-1 text-[17px] font-semibold leading-snug text-[var(--text-subtle)] opacity-42 min-[850px]:text-[21px]'
                        : 'py-1 text-[17px] font-semibold leading-snug text-[var(--text-muted)] opacity-62 min-[850px]:text-[21px]'
                      : isActive
                      ? 'scale-[1.03] py-1 text-[15px] font-extrabold leading-snug'
                      : isPast
                      ? 'py-1 text-[13.5px] font-medium leading-snug text-[var(--text-subtle)] opacity-55'
                      : 'py-1 text-[13.5px] font-semibold leading-snug text-[var(--text-muted)] opacity-75'
                  )}
                  style={
                    isActive
                      ? {
                          color: 'var(--text)',
                          textShadow: '0 0 26px var(--cover-glow, rgba(225,29,72,0.28))',
                        }
                      : undefined
                  }
                >
                  {line.text}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (result?.plain) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col">
        <div className={cn('mb-2 flex shrink-0 items-center justify-between', immersive && 'px-1.5 pb-1')}>
          <span className="font-mono-code rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)]/70 px-2.5 py-0.5 text-[9.5px] font-semibold tracking-[0.12em] text-[var(--text-subtle)] uppercase">
            {result.source === 'embedded-plain' ? 'Embedded' : 'Plain Text'}
          </span>
          <button
            type="button"
            onClick={() => loadLyrics(song, true)}
            className="font-mono-code inline-flex items-center gap-1 text-[9.5px] font-semibold text-[var(--text-subtle)] uppercase hover:text-[var(--text)]"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>

        <div
          style={
            immersive
              ? {
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, #000 8%, #000 88%, transparent 100%)',
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, #000 8%, #000 88%, transparent 100%)',
                }
              : undefined
          }
          className={cn(
            'no-scrollbar min-h-0 flex-1 overflow-y-auto pr-1',
            immersive && 'pt-3 pb-10'
          )}
        >
          <p
            className={cn(
              'whitespace-pre-wrap px-1 text-[var(--text)] opacity-90',
              immersive
                ? 'text-[16px] leading-relaxed max-[849px]:text-center min-[850px]:text-left min-[850px]:text-[17.5px]'
                : 'text-sm leading-loose'
            )}
          >
            {result.plain}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 py-10 text-center">
      <p className="text-sm text-[var(--text-subtle)]">No lyrics found on LRCLIB for this track.</p>
      <button
        type="button"
        onClick={() => loadLyrics(song, true)}
        className="font-mono-code inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)]/80 px-3.5 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)]"
      >
        <RefreshCw className="h-3 w-3" aria-hidden="true" />
        <span>Retry</span>
      </button>
    </div>
  );
}
