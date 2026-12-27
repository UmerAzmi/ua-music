import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Song } from '../../types/music';
import { fetchLyricsForSong, getCachedLyrics, type LyricsResult } from '../../lib/lyrics';
import { cn } from '../../lib/utils';

interface LyricsViewProps {
  song: Song | null;
  currentTime: number;
  duration: number;
  onSeekPct?: (pct: number) => void;
}

export function LyricsView({ song, currentTime, duration, onSeekPct }: LyricsViewProps) {
  const [result, setResult] = useState<LyricsResult | null>(() =>
    song ? getCachedLyrics(song) : null
  );
  const [loading, setLoading] = useState(false);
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
    if (!syncedLines || syncedLines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (currentTime + 0.15 >= syncedLines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [syncedLines, currentTime]);

  // Smoothly auto-scroll active synced line inside ONLY the lyrics container
  useEffect(() => {
    if (!syncedLines || activeIdx < 0 || userScrolling) return;
    const container = scrollRef.current;
    const el = lineRefs.current[activeIdx];
    if (!container || !el) return;

    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
  }, [activeIdx, syncedLines, userScrolling]);

  function handleUserScrollIntent() {
    setUserScrolling(true);
    if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = window.setTimeout(() => setUserScrolling(false), 3200);
  }

  function handleLineClick(time: number) {
    if (!onSeekPct) return;
    const effective = duration || song?.duration || 0;
    if (effective <= 0) return;
    setUserScrolling(false);
    onSeekPct(Math.max(0, Math.min(100, (time / effective) * 100)));
  }

  if (!song) {
    return (
      <div className="flex h-full items-center justify-center py-12 text-center text-sm text-[var(--text-subtle)]">
        Play a song to view synced lyrics.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-3 py-4" aria-label="Loading lyrics">
        {[82, 64, 90, 58, 76, 68, 84, 52].map((w, i) => (
          <div
            key={i}
            className="skeleton-shimmer h-4 rounded-full"
            style={{ width: `${w}%` }}
          />
        ))}
      </div>
    );
  }

  if (syncedLines && syncedLines.length > 0) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[9.5px] font-bold tracking-[0.12em] text-[var(--accent-bright)] uppercase">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: 'var(--cover-accent, var(--accent))' }}
            />
            Synced
          </span>
          <span className="font-mono-code text-[9.5px] text-[var(--text-subtle)] uppercase">
            Tap line to seek
          </span>
        </div>

        <div
          ref={scrollRef}
          onWheel={handleUserScrollIntent}
          onTouchMove={handleUserScrollIntent}
          className="relative flex-1 overflow-y-auto scroll-smooth pr-1 pb-24 pt-12"
        >
          <div className="flex flex-col gap-3">
            {syncedLines.map((line, i) => {
              const isActive = i === activeIdx;
              const isPast = activeIdx >= 0 && i < activeIdx;
              return (
                <button
                  key={`${i}-${line.time}`}
                  ref={(el) => {
                    lineRefs.current[i] = el;
                  }}
                  type="button"
                  onClick={() => handleLineClick(line.time)}
                  className={cn(
                    'w-full rounded-xl px-2 py-1 text-left transition-all duration-300 hover:bg-[var(--surface-hover)]/45 hover:opacity-100',
                    isActive
                      ? 'origin-left scale-[1.03] text-[15px] font-extrabold leading-snug'
                      : isPast
                      ? 'text-[13.5px] font-medium leading-snug text-[var(--text-subtle)] opacity-55'
                      : 'text-[13.5px] font-semibold leading-snug text-[var(--text-muted)] opacity-75'
                  )}
                  style={
                    isActive
                      ? { color: 'var(--cover-accent-2, var(--accent-bright))' }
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
      <div className="flex h-full min-h-0 flex-col">
        <div className="mb-2 flex items-center justify-between">
          <span className="font-mono-code rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] px-2 py-0.5 text-[9.5px] font-semibold tracking-[0.12em] text-[var(--text-subtle)] uppercase">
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

        <div className="flex-1 overflow-y-auto pr-1">
          <p className="whitespace-pre-wrap text-sm leading-loose text-[var(--text)]">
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
