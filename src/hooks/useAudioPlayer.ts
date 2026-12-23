import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Playlist, RepeatMode, Song } from '../types/music';

const STORAGE_KEYS = {
  liked: 'liked',
  playlists: 'playlists',
  recent: 'ua_recent_songs',
  volume: 'ua_volume',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function useAudioPlayer(
  allSongs: Song[],
  showToast: (text: string, variant?: 'default' | 'success' | 'error') => void
) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  if (!audioRef.current) {
    const el = new Audio();
    el.preload = 'metadata';
    audioRef.current = el;
  }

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

  const songMap = useMemo(() => {
    const map = new Map<string, Song>();
    for (const s of allSongs) map.set(s.id, s);
    return map;
  }, [allSongs]);

  const getSongById = useCallback(
    (id?: string | null): Song | null => (id ? songMap.get(id) || null : null),
    [songMap]
  );

  // Sync volume with audio element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const playSong = useCallback(
    (song: Song | null, queueList?: string[]) => {
      if (!song || !audioRef.current) return;
      const audio = audioRef.current;

      setCurrent(song);
      setCurrentTime(0);
      setDuration(song.duration || 0);

      setRecentIds((prev) => {
        const next = [song.id, ...prev.filter((id) => id !== song.id)].slice(0, 20);
        localStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(next));
        return next;
      });

      if (queueList && queueList.length > 0) {
        setQueue([...queueList]);
        setQueuePos(queueList.indexOf(song.id));
      } else {
        setQueue((prev) => {
          const idx = prev.indexOf(song.id);
          if (idx !== -1) {
            setQueuePos(idx);
            return prev;
          }
          setQueuePos(0);
          return [song.id];
        });
      }

      audio.src = song.url;
      audio.play().catch((err) => {
        console.warn('Playback interrupted:', err);
      });

      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: song.title,
          artist: song.artist || 'Unknown Artist',
          album: song.album || 'UA Music',
          artwork: song.cover
            ? [
                { src: song.cover, sizes: '96x96', type: 'image/jpeg' },
                { src: song.cover, sizes: '256x256', type: 'image/jpeg' },
                { src: song.cover, sizes: '512x512', type: 'image/jpeg' },
              ]
            : [],
        });
      }
    },
    []
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!current) {
      if (allSongs.length > 0) {
        playSong(
          allSongs[0],
          allSongs.map((s) => s.id)
        );
      }
      return;
    }
    if (audio.paused) {
      audio.play().catch(console.warn);
    } else {
      audio.pause();
    }
  }, [current, allSongs, playSong]);

  const nextSong = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || queue.length === 0) return;

    if (repeat === 'one') {
      audio.currentTime = 0;
      audio.play().catch(console.warn);
      return;
    }

    let nextPos = -1;
    if (shuffle) {
      nextPos = Math.floor(Math.random() * queue.length);
    } else {
      const candidate = queuePos + 1;
      if (candidate < queue.length) {
        nextPos = candidate;
      } else if (repeat === 'all') {
        nextPos = 0;
      }
    }

    if (nextPos === -1) {
      audio.pause();
      return;
    }

    const nextTrack = getSongById(queue[nextPos]);
    if (nextTrack) {
      setQueuePos(nextPos);
      playSong(nextTrack);
    }
  }, [queue, queuePos, repeat, shuffle, getSongById, playSong]);

  const prevSong = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (queue.length === 0) return;

    let prevPos = queuePos - 1;
    if (prevPos < 0) {
      prevPos = repeat === 'all' ? queue.length - 1 : 0;
    }
    const prevTrack = getSongById(queue[prevPos]);
    if (prevTrack) {
      setQueuePos(prevPos);
      playSong(prevTrack);
    }
  }, [queue, queuePos, repeat, getSongById, playSong]);

  const seekToPct = useCallback((pct: number) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    const clamped = Math.max(0, Math.min(100, pct));
    const target = (clamped / 100) * audio.duration;
    audio.currentTime = target;
    setCurrentTime(target);
  }, []);

  const seekRelative = useCallback((secs: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const maxDur = audio.duration || 0;
    const next = Math.max(0, Math.min(maxDur, audio.currentTime + secs));
    audio.currentTime = next;
    setCurrentTime(next);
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
    setShuffle((prev) => {
      const next = !prev;
      showToast(next ? 'Shuffle enabled' : 'Shuffle disabled');
      return next;
    });
  }, [showToast]);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => {
      const order: RepeatMode[] = ['off', 'all', 'one'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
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
      setQueue((prev) => {
        const copy = [...prev];
        copy.splice(Math.max(0, queuePos + 1), 0, song.id);
        return copy;
      });
      showToast(`"${song.title}" queued next`);
    },
    [queuePos, showToast]
  );

  const jumpToQueueIndex = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= queue.length) return;
      const target = getSongById(queue[idx]);
      if (target) {
        setQueuePos(idx);
        playSong(target);
      }
    },
    [queue, getSongById, playSong]
  );

  const removeFromQueue = useCallback(
    (idx: number) => {
      if (idx <= queuePos || idx >= queue.length) return;
      setQueue((prev) => prev.filter((_, i) => i !== idx));
    },
    [queuePos, queue.length]
  );

  const stopAndReset = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
    }
    setCurrent(null);
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setQueue([]);
    setQueuePos(-1);
  }, []);

  // Wire audio DOM events + Media Session handlers
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onMeta = () => setDuration(audio.duration || 0);
    const onPlay = () => {
      setPlaying(true);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
    };
    const onPause = () => {
      setPlaying(false);
      if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    };
    const onEnded = () => nextSong();
    const onError = () => showToast('Could not load audio stream', 'error');

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', togglePlay);
      navigator.mediaSession.setActionHandler('pause', togglePlay);
      navigator.mediaSession.setActionHandler('previoustrack', prevSong);
      navigator.mediaSession.setActionHandler('nexttrack', nextSong);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime !== undefined && audio.duration) {
          audio.currentTime = details.seekTime;
          setCurrentTime(details.seekTime);
        }
      });
    }

    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [nextSong, prevSong, togglePlay, showToast]);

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
    nextSong,
    prevSong,
    seekToPct,
    seekRelative,
    setVolume,
    toggleMute,
    toggleShuffle,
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
