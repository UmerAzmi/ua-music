import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Playlist, RepeatMode, Song } from '../types/music';
import { shuffleArray } from '../lib/utils';

const STORAGE_KEYS = {
  liked: 'liked',
  playlists: 'playlists',
  recent: 'ua_recent_songs',
  volume: 'ua_volume',
};

// Tiny valid 0.05s silent PCM WAV used once to bless the standby audio deck with user activation on Android Chrome
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function getCoverArtwork(cover?: string): MediaImage[] {
  if (!cover) return [];
  let mimeType: string | undefined;
  try {
    const path = new URL(cover, window.location.href).pathname.toLowerCase();
    if (path.endsWith('.jpg') || path.endsWith('.jpeg')) mimeType = 'image/jpeg';
    else if (path.endsWith('.png')) mimeType = 'image/png';
    else if (path.endsWith('.webp')) mimeType = 'image/webp';
  } catch {
    mimeType = undefined;
  }
  const sizes = ['96x96', '256x256', '512x512'];
  return sizes.map((sz) =>
    mimeType ? { src: cover, sizes: sz, type: mimeType } : { src: cover, sizes: sz }
  );
}

function syncPositionState(audio: HTMLAudioElement) {
  if (
    !('mediaSession' in navigator) ||
    typeof navigator.mediaSession.setPositionState !== 'function'
  ) {
    return;
  }
  const dur = audio.duration;
  if (!Number.isFinite(dur) || dur <= 0) return;
  const pos = Math.max(0, Math.min(dur, Number.isFinite(audio.currentTime) ? audio.currentTime : 0));
  try {
    navigator.mediaSession.setPositionState({
      duration: dur,
      playbackRate: audio.playbackRate || 1,
      position: pos,
    });
  } catch {
    // Some browsers reject positionState while transitioning streams
  }
}

function updateMediaMetadata(song: Song) {
  if (!('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title,
      artist: song.artist || 'Unknown Artist',
      album: song.album || 'UA Music',
      artwork: getCoverArtwork(song.cover),
    });
  } catch {
    // Ignore metadata errors safely
  }
}

function getOrCreateAudioElement(id: string): HTMLAudioElement {
  const existing = document.getElementById(id) as HTMLAudioElement | null;
  if (existing) return existing;
  const el = document.createElement('audio');
  el.id = id;
  el.preload = 'auto';
  el.setAttribute('playsinline', '');
  el.style.display = 'none';
  document.body.appendChild(el);
  return el;
}

export function useAudioPlayer(
  allSongs: Song[],
  showToast: (text: string, variant?: 'default' | 'success' | 'error') => void
) {
  // Dual-deck A/B HTML5 <audio> pool keeps active audio count >= 1 during auto-advance on Android Chrome
  // so the OS never tears down the MediaSession notification or revokes AudioFocus between tracks!
  const deckARef = useRef<HTMLAudioElement | null>(null);
  const deckBRef = useRef<HTMLAudioElement | null>(null);
  const activeDeckRef = useRef<HTMLAudioElement | null>(null);
  const standbyDeckRef = useRef<HTMLAudioElement | null>(null);
  const standbyPrimedRef = useRef(false);
  const preloadedSongRef = useRef<{ id: string; url: string } | null>(null);
  const lastMetaSongIdRef = useRef<string | null>(null);

  const queueRef = useRef<string[]>([]);
  const originalQueueRef = useRef<string[]>([]);
  const queuePosRef = useRef<number>(-1);
  const currentRef = useRef<Song | null>(null);
  const shuffleRef = useRef(false);
  const repeatRef = useRef<RepeatMode>('off');
  const isSwitchingRef = useRef(false);
  const switchTimerRef = useRef<number | null>(null);
  const lastPosSyncRef = useRef(0);
  const pendingRetryRef = useRef(false);
  const volumeRef = useRef(0.85);
  const mutedRef = useRef(false);

  const [current, setCurrent] = useState<Song | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [queuePos, setQueuePos] = useState<number>(-1);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [volume, setVolumeState] = useState<number>(() => {
    const v = parseFloat(localStorage.getItem(STORAGE_KEYS.volume) || '0.85');
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.85;
  });
  const [muted, setMuted] = useState(false);
  const prevVolRef = useRef(0.85);

  const [likedIds, setLikedIds] = useState<Set<string>>(
    () => new Set(readJson<string[]>(STORAGE_KEYS.liked, []))
  );
  const [playlists, setPlaylists] = useState<Playlist[]>(() =>
    readJson<Playlist[]>(STORAGE_KEYS.playlists, [])
  );
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.recent, [])
  );

  currentRef.current = current;
  queueRef.current = queue;
  queuePosRef.current = queuePos;
  shuffleRef.current = shuffle;
  repeatRef.current = repeat;
  volumeRef.current = volume;
  mutedRef.current = muted;

  const songMap = useMemo(() => {
    const map = new Map<string, Song>();
    for (const s of allSongs) map.set(s.id, s);
    return map;
  }, [allSongs]);
  const songMapRef = useRef(songMap);
  songMapRef.current = songMap;

  const getSongById = useCallback(
    (id?: string | null): Song | null => (id ? songMapRef.current.get(id) || null : null),
    []
  );

  // Initialize singleton dual decks mounted inside document.body
  if (!deckARef.current && typeof document !== 'undefined') {
    const a = getOrCreateAudioElement('ua-music-audio-a');
    const b = getOrCreateAudioElement('ua-music-audio-b');
    deckARef.current = a;
    deckBRef.current = b;
    activeDeckRef.current = a;
    standbyDeckRef.current = b;
  }

  // Sync volume with active deck
  useEffect(() => {
    const audio = activeDeckRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const markSwitching = useCallback(() => {
    isSwitchingRef.current = true;
    if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
    switchTimerRef.current = window.setTimeout(() => {
      isSwitchingRef.current = false;
    }, 4500);
  }, []);

  const clearSwitching = useCallback(() => {
    isSwitchingRef.current = false;
    if (switchTimerRef.current) {
      window.clearTimeout(switchTimerRef.current);
      switchTimerRef.current = null;
    }
  }, []);

  const setSongMetadataOnce = useCallback((song: Song, force = false) => {
    if (!force && lastMetaSongIdRef.current === song.id) return;
    lastMetaSongIdRef.current = song.id;
    updateMediaMetadata(song);
  }, []);

  const primeStandbyDeck = useCallback(() => {
    if (standbyPrimedRef.current) return;
    const standby = standbyDeckRef.current;
    if (!standby || preloadedSongRef.current) return;
    standbyPrimedRef.current = true;
    try {
      standby.volume = 0;
      standby.src = SILENT_WAV_DATA_URI;
      const pr = standby.play();
      if (pr !== undefined) {
        pr.then(() => {
          // Only pause if standby wasn't already promoted to active
          if (standby === standbyDeckRef.current && !preloadedSongRef.current) {
            standby.pause();
            standby.currentTime = 0;
          }
        }).catch(() => {
          standbyPrimedRef.current = false;
        });
      }
    } catch {
      standbyPrimedRef.current = false;
    }
  }, []);

  const getNextQueueEntry = useCallback((): { song: Song; pos: number } | null => {
    const q = queueRef.current;
    const pos = queuePosRef.current;
    if (q.length === 0) return null;

    if (repeatRef.current === 'one' && currentRef.current) {
      return { song: currentRef.current, pos };
    }

    let nextPos = -1;
    const candidate = pos + 1;
    if (candidate < q.length) {
      nextPos = candidate;
    } else if (repeatRef.current === 'all') {
      nextPos = 0;
    }
    if (nextPos === -1) return null;

    const song = songMapRef.current.get(q[nextPos]);
    return song ? { song, pos: nextPos } : null;
  }, []);

  // Preload the exact upcoming track onto the standby deck ~25s before current finishes
  const maybePreloadNext = useCallback(() => {
    const active = activeDeckRef.current;
    const standby = standbyDeckRef.current;
    if (!active || !standby || !standbyPrimedRef.current) return;
    if (!Number.isFinite(active.duration) || active.duration <= 0) return;
    const remaining = active.duration - active.currentTime;
    if (remaining > 25 && active.duration > 30) return;

    const nextEntry = getNextQueueEntry();
    if (!nextEntry) return;
    if (
      preloadedSongRef.current &&
      preloadedSongRef.current.id === nextEntry.song.id &&
      preloadedSongRef.current.url === nextEntry.song.url
    ) {
      return;
    }

    // Load quietly into standby without affecting the active playing deck or MediaSession
    preloadedSongRef.current = { id: nextEntry.song.id, url: nextEntry.song.url };
    standby.volume = 0;
    standby.preload = 'auto';
    standby.src = nextEntry.song.url;
  }, [getNextQueueEntry]);

  const playSong = useCallback(
    (
      song: Song | null,
      queueList?: string[],
      explicitQueuePos?: number,
      fromAutoAdvance = false
    ) => {
      const currentActive = activeDeckRef.current;
      const standby = standbyDeckRef.current;
      if (!song || !currentActive || !standby) return;

      // Guard against spurious pause events while handing off audio decks
      markSwitching();
      pendingRetryRef.current = false;

      // Determine whether the standby deck already buffered this exact track
      const canUsePreloadedStandby = Boolean(
        preloadedSongRef.current &&
          preloadedSongRef.current.id === song.id &&
          preloadedSongRef.current.url === song.url &&
          standby.readyState >= 2
      );

      // On auto-advance (or whenever preloaded standby is ready), swap to standby WITHOUT pausing/clearing
      // old deck first so Chromium's active-player count stays >= 1 and Android keeps the notification alive!
      let targetDeck = currentActive;
      let oldDeckToStop: HTMLAudioElement | null = null;

      if (fromAutoAdvance || canUsePreloadedStandby) {
        activeDeckRef.current = standby;
        standbyDeckRef.current = currentActive;
        targetDeck = standby;
        oldDeckToStop = currentActive;
        if (!canUsePreloadedStandby) {
          targetDeck.src = song.url;
        }
        preloadedSongRef.current = null;
      } else {
        // Manual switch: also bless standby deck during this user gesture
        primeStandbyDeck();
        if (
          preloadedSongRef.current &&
          preloadedSongRef.current.id === song.id &&
          preloadedSongRef.current.url === song.url
        ) {
          preloadedSongRef.current = null;
        }
        targetDeck.src = song.url;
      }

      currentRef.current = song;
      setCurrent(song);
      setCurrentTime(0);
      setDuration(song.duration || 0);

      setRecentIds((prev) => {
        const next = [song.id, ...prev.filter((id) => id !== song.id)].slice(0, 20);
        localStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(next));
        return next;
      });

      if (queueList && queueList.length > 0) {
        const unshuffled = [...queueList];
        originalQueueRef.current = unshuffled;
        if (shuffleRef.current && unshuffled.length > 1) {
          const rest = shuffleArray(unshuffled.filter((id) => id !== song.id));
          const nextQueue = [song.id, ...rest];
          queueRef.current = nextQueue;
          queuePosRef.current = 0;
          setQueue(nextQueue);
          setQueuePos(0);
        } else {
          const nextIdx =
            typeof explicitQueuePos === 'number' && explicitQueuePos >= 0
              ? explicitQueuePos
              : unshuffled.indexOf(song.id);
          queueRef.current = unshuffled;
          queuePosRef.current = nextIdx;
          setQueue(unshuffled);
          setQueuePos(nextIdx);
        }
      } else if (typeof explicitQueuePos === 'number' && explicitQueuePos >= 0) {
        queuePosRef.current = explicitQueuePos;
        setQueuePos(explicitQueuePos);
      } else {
        const existingIdx = queueRef.current.indexOf(song.id);
        if (existingIdx !== -1) {
          queuePosRef.current = existingIdx;
          setQueuePos(existingIdx);
        } else {
          const single = [song.id];
          originalQueueRef.current = single;
          queueRef.current = single;
          queuePosRef.current = 0;
          setQueue(single);
          setQueuePos(0);
        }
      }

      // Update MediaSession metadata once per song ID (prevents Samsung One UI double-reset on switch)
      setSongMetadataOnce(song, true);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }

      targetDeck.volume = mutedRef.current ? 0 : volumeRef.current;
      // Avoid extra synchronous .load() reset to HAVE_NOTHING on Android Chrome!
      if (canUsePreloadedStandby) {
        try {
          targetDeck.currentTime = 0;
        } catch {
          // Ignore seek errors on unbuffered streams
        }
      }

      const playPromise = targetDeck.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (targetDeck !== activeDeckRef.current) return;
            setPlaying(true);
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
            syncPositionState(targetDeck);
            // Only quiet the previous deck AFTER the new deck has actually started audible playback
            if (oldDeckToStop && oldDeckToStop !== activeDeckRef.current) {
              try {
                oldDeckToStop.pause();
                oldDeckToStop.currentTime = 0;
              } catch {
                // Ignore cleanup error
              }
            }
          })
          .catch((err: unknown) => {
            if (targetDeck !== activeDeckRef.current) return;
            const isAbort = err instanceof DOMException && err.name === 'AbortError';
            if (!isAbort) {
              console.warn('Playback interrupted:', err);
              pendingRetryRef.current = true;
            }
          });
      }
    },
    [markSwitching, primeStandbyDeck, setSongMetadataOnce]
  );

  const togglePlay = useCallback(() => {
    const audio = activeDeckRef.current;
    if (!audio) return;
    if (!currentRef.current) {
      if (allSongs.length > 0) {
        playSong(
          allSongs[0],
          allSongs.map((s) => s.id),
          0
        );
      }
      return;
    }
    if (audio.paused) {
      primeStandbyDeck();
      audio.play().catch((err) => {
        console.warn('Resume interrupted:', err);
      });
    } else {
      clearSwitching();
      audio.pause();
    }
  }, [allSongs, playSong, clearSwitching, primeStandbyDeck]);

  const nextSong = useCallback(
    (fromAutoAdvance = false) => {
      const audio = activeDeckRef.current;
      const q = queueRef.current;
      if (!audio || q.length === 0) return;

      if (repeatRef.current === 'one') {
        markSwitching();
        audio.currentTime = 0;
        audio.play().catch(console.warn);
        return;
      }

      const nextEntry = getNextQueueEntry();
      if (!nextEntry) {
        clearSwitching();
        audio.pause();
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
        return;
      }

      playSong(nextEntry.song, undefined, nextEntry.pos, fromAutoAdvance);
    },
    [getNextQueueEntry, playSong, markSwitching, clearSwitching]
  );

  const nextSongManual = useCallback(() => nextSong(false), [nextSong]);

  const prevSong = useCallback(() => {
    const audio = activeDeckRef.current;
    const q = queueRef.current;
    const pos = queuePosRef.current;
    if (!audio) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      syncPositionState(audio);
      return;
    }
    if (q.length === 0) return;

    let prevPos = pos - 1;
    if (prevPos < 0) {
      prevPos = repeatRef.current === 'all' ? q.length - 1 : 0;
    }
    const prevTrack = songMapRef.current.get(q[prevPos]);
    if (prevTrack) {
      playSong(prevTrack, undefined, prevPos, false);
    }
  }, [playSong]);

  const seekToPct = useCallback((pct: number) => {
    const audio = activeDeckRef.current;
    if (!audio || !audio.duration) return;
    const clamped = Math.max(0, Math.min(100, pct));
    const target = (clamped / 100) * audio.duration;
    audio.currentTime = target;
    setCurrentTime(target);
    syncPositionState(audio);
  }, []);

  const seekRelative = useCallback((secs: number) => {
    const audio = activeDeckRef.current;
    if (!audio) return;
    const maxDur = audio.duration || 0;
    const next = Math.max(0, Math.min(maxDur, audio.currentTime + secs));
    audio.currentTime = next;
    setCurrentTime(next);
    syncPositionState(audio);
  }, []);

  const setVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    setMuted(clamped === 0);
    if (clamped > 0) prevVolRef.current = clamped;
    localStorage.setItem(STORAGE_KEYS.volume, String(clamped));
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      if (prev) {
        if (volume === 0) {
          setVolumeState(prevVolRef.current || 0.85);
        }
        return false;
      }
      prevVolRef.current = volume || 0.85;
      return true;
    });
  }, [volume]);

  const toggleShuffle = useCallback(() => {
    const next = !shuffleRef.current;
    shuffleRef.current = next;
    setShuffle(next);
    // Queue order changed, invalidate any stale preloaded standby track
    preloadedSongRef.current = null;

    const activeQueue = queueRef.current;
    const currentId = currentRef.current?.id;

    if (activeQueue.length > 1) {
      if (next) {
        originalQueueRef.current = [...activeQueue];
        const rest = shuffleArray(
          currentId ? activeQueue.filter((id) => id !== currentId) : activeQueue
        );
        const shuffled = currentId ? [currentId, ...rest] : rest;
        const nextPos = currentId ? 0 : Math.max(0, queuePosRef.current);
        queueRef.current = shuffled;
        queuePosRef.current = nextPos;
        setQueue(shuffled);
        setQueuePos(nextPos);
      } else if (originalQueueRef.current.length > 0) {
        const restored = [...originalQueueRef.current];
        const restoredIdx = currentId ? restored.indexOf(currentId) : 0;
        const safeIdx = restoredIdx >= 0 ? restoredIdx : 0;
        queueRef.current = restored;
        queuePosRef.current = safeIdx;
        setQueue(restored);
        setQueuePos(safeIdx);
      }
    }

    showToast(next ? 'Shuffle enabled' : 'Shuffle disabled');
  }, [showToast]);

  const setShuffleState = useCallback((enabled: boolean) => {
    shuffleRef.current = enabled;
    preloadedSongRef.current = null;
    setShuffle(enabled);
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => {
      const order: RepeatMode[] = ['off', 'all', 'one'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      repeatRef.current = next;
      preloadedSongRef.current = null;
      showToast(
        next === 'one'
          ? 'Repeat: Single track'
          : next === 'all'
          ? 'Repeat: All tracks'
          : 'Repeat: Off'
      );
      return next;
    });
  }, [showToast]);

  const toggleLike = useCallback(
    (id?: string | null) => {
      if (!id) return;
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
          showToast('Removed from Liked Songs');
        } else {
          next.add(id);
          showToast('Saved to Liked Songs', 'success');
        }
        localStorage.setItem(STORAGE_KEYS.liked, JSON.stringify([...next]));
        return next;
      });
    },
    [showToast]
  );

  const createPlaylist = useCallback(
    (name: string): Playlist | null => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const pl: Playlist = { id: Date.now().toString(), name: trimmed, songIds: [] };
      setPlaylists((prev) => {
        const next = [...prev, pl];
        localStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(next));
        return next;
      });
      showToast(`Playlist "${trimmed}" created`, 'success');
      return pl;
    },
    [showToast]
  );

  const deletePlaylist = useCallback(
    (id: string) => {
      setPlaylists((prev) => {
        const next = prev.filter((p) => p.id !== id);
        localStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(next));
        return next;
      });
      showToast('Playlist deleted');
    },
    [showToast]
  );

  const addSongToPlaylist = useCallback(
    (playlistId: string, songId: string) => {
      setPlaylists((prev) => {
        let targetName = '';
        const next = prev.map((p) => {
          if (p.id !== playlistId) return p;
          targetName = p.name;
          if (p.songIds.includes(songId)) return p;
          return { ...p, songIds: [...p.songIds, songId] };
        });
        localStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(next));
        if (targetName) showToast(`Added to "${targetName}"`, 'success');
        return next;
      });
    },
    [showToast]
  );

  const playNextInQueue = useCallback(
    (song: Song) => {
      preloadedSongRef.current = null;
      setQueue((prev) => {
        const copy = [...prev];
        copy.splice(Math.max(0, queuePosRef.current + 1), 0, song.id);
        queueRef.current = copy;
        return copy;
      });
      showToast(`"${song.title}" queued next`);
    },
    [showToast]
  );

  const jumpToQueueIndex = useCallback(
    (idx: number) => {
      const q = queueRef.current;
      if (idx < 0 || idx >= q.length) return;
      const target = songMapRef.current.get(q[idx]);
      if (target) {
        playSong(target, undefined, idx, false);
      }
    },
    [playSong]
  );

  const removeFromQueue = useCallback((idx: number) => {
    if (idx <= queuePosRef.current || idx >= queueRef.current.length) return;
    if (idx === queuePosRef.current + 1) preloadedSongRef.current = null;
    setQueue((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      queueRef.current = next;
      return next;
    });
  }, []);

  const stopAndReset = useCallback(() => {
    clearSwitching();
    pendingRetryRef.current = false;
    preloadedSongRef.current = null;
    lastMetaSongIdRef.current = null;
    for (const el of [deckARef.current, deckBRef.current]) {
      if (!el) continue;
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    currentRef.current = null;
    queueRef.current = [];
    originalQueueRef.current = [];
    queuePosRef.current = -1;
    setCurrent(null);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setQueue([]);
    setQueuePos(-1);
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';
    }
  }, [clearSwitching]);

  const nextSongRef = useRef(nextSong);
  const prevSongRef = useRef(prevSong);
  const togglePlayRef = useRef(togglePlay);
  const showToastRef = useRef(showToast);
  const maybePreloadNextRef = useRef(maybePreloadNext);
  nextSongRef.current = nextSong;
  prevSongRef.current = prevSong;
  togglePlayRef.current = togglePlay;
  showToastRef.current = showToast;
  maybePreloadNextRef.current = maybePreloadNext;

  useEffect(() => {
    const a = deckARef.current;
    const b = deckBRef.current;
    if (!a || !b) return;

    const bindDeck = (el: HTMLAudioElement) => {
      const isActive = () => el === activeDeckRef.current;

      const onTime = () => {
        if (!isActive()) return;
        const t = el.currentTime || 0;
        setCurrentTime(t);
        maybePreloadNextRef.current();
        const now = performance.now();
        if (now - lastPosSyncRef.current > 1000) {
          lastPosSyncRef.current = now;
          syncPositionState(el);
        }
      };

      const onMeta = () => {
        if (!isActive()) return;
        setDuration(el.duration || 0);
        syncPositionState(el);
      };

      const onCanPlay = () => {
        if (!isActive()) return;
        if (pendingRetryRef.current && currentRef.current) {
          pendingRetryRef.current = false;
          el.play().catch(() => {});
        }
      };

      const onPlaying = () => {
        if (!isActive()) return;
        clearSwitching();
        pendingRetryRef.current = false;
        setPlaying(true);
        if (currentRef.current) setSongMetadataOnce(currentRef.current, false);
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
        syncPositionState(el);
        // Ensure the inactive standby deck is quiet after a handover
        const standby = standbyDeckRef.current;
        if (standby && standby !== el && !standby.paused) {
          try {
            standby.pause();
            standby.currentTime = 0;
          } catch {
            // Ignore cleanup error
          }
        }
      };

      const onPlay = () => {
        if (!isActive()) return;
        setPlaying(true);
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
      };

      const onPause = () => {
        if (!isActive()) return;
        if (el.ended || isSwitchingRef.current) return;
        setPlaying(false);
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
        syncPositionState(el);
      };

      const onSeeked = () => {
        if (!isActive()) return;
        setCurrentTime(el.currentTime || 0);
        syncPositionState(el);
      };

      const onEnded = () => {
        if (!isActive()) return;
        markSwitching();
        nextSongRef.current(true);
      };

      const onError = () => {
        if (!isActive()) return;
        clearSwitching();
        pendingRetryRef.current = false;
        showToastRef.current('Could not load audio stream', 'error');
      };

      el.addEventListener('timeupdate', onTime);
      el.addEventListener('loadedmetadata', onMeta);
      el.addEventListener('canplay', onCanPlay);
      el.addEventListener('playing', onPlaying);
      el.addEventListener('play', onPlay);
      el.addEventListener('pause', onPause);
      el.addEventListener('seeked', onSeeked);
      el.addEventListener('ended', onEnded);
      el.addEventListener('error', onError);

      return () => {
        el.removeEventListener('timeupdate', onTime);
        el.removeEventListener('loadedmetadata', onMeta);
        el.removeEventListener('canplay', onCanPlay);
        el.removeEventListener('playing', onPlaying);
        el.removeEventListener('play', onPlay);
        el.removeEventListener('pause', onPause);
        el.removeEventListener('seeked', onSeeked);
        el.removeEventListener('ended', onEnded);
        el.removeEventListener('error', onError);
      };
    };

    const unbindA = bindDeck(a);
    const unbindB = bindDeck(b);

    const onVisibility = () => {
      const active = activeDeckRef.current;
      if (document.visibilityState === 'visible' && active && currentRef.current) {
        setCurrentTime(active.currentTime || 0);
        setDuration(active.duration || currentRef.current.duration || 0);
        setPlaying(!active.paused);
        if ('mediaSession' in navigator) {
          setSongMetadataOnce(currentRef.current, true);
          navigator.mediaSession.playbackState = active.paused ? 'paused' : 'playing';
          syncPositionState(active);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    if ('mediaSession' in navigator) {
      const safeHandle = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
        try {
          navigator.mediaSession.setActionHandler(action, handler);
        } catch {
          // Ignore unsupported actions
        }
      };
      safeHandle('play', () => {
        const active = activeDeckRef.current;
        if (active && active.paused) togglePlayRef.current();
      });
      safeHandle('pause', () => {
        const active = activeDeckRef.current;
        if (active && !active.paused) {
          clearSwitching();
          active.pause();
        }
      });
      safeHandle('previoustrack', () => prevSongRef.current());
      safeHandle('nexttrack', () => nextSongRef.current(false));
      safeHandle('seekto', (details) => {
        const active = activeDeckRef.current;
        if (active && details.seekTime !== undefined && Number.isFinite(active.duration) && active.duration > 0) {
          active.currentTime = Math.max(0, Math.min(active.duration, details.seekTime));
          setCurrentTime(active.currentTime);
          syncPositionState(active);
        }
      });
    }

    return () => {
      if (switchTimerRef.current) window.clearTimeout(switchTimerRef.current);
      unbindA();
      unbindB();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [markSwitching, clearSwitching, setSongMetadataOnce]);

  return {
    current,
    queue,
    queuePos,
    playing,
    currentTime,
    duration,
    shuffle,
    repeat,
    volume: muted ? 0 : volume,
    muted,
    likedIds,
    playlists,
    recentIds,
    getSongById,
    playSong,
    togglePlay,
    nextSong: nextSongManual,
    prevSong,
    seekToPct,
    seekRelative,
    setVolume,
    toggleMute,
    toggleShuffle,
    setShuffleState,
    cycleRepeat,
    toggleLike,
    createPlaylist,
    deletePlaylist,
    addSongToPlaylist,
    playNextInQueue,
    jumpToQueueIndex,
    removeFromQueue,
    stopAndReset,
  };
}
