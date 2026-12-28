import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import type {
  AlbumItem,
  ArtistItem,
  DrawerMode,
  GenreItem,
  Song,
  SortKey,
  ToastMessage,
  VaultFile,
  ViewMode,
} from './types/music';
import {
  clearRememberedVaultKey,
  fetchVault,
  tryAutoUnlockVault,
  unlockVaultWithPassphrase,
} from './lib/vault';
import { resolveCoverPalette } from './lib/albumColors';
import { useTheme } from './hooks/useTheme';
import { useAudioPlayer } from './hooks/useAudioPlayer';
import { AmbientCanvas } from './components/layout/AmbientCanvas';
import { VaultLockScreen } from './components/vault/VaultLockScreen';
import { TopNavBar } from './components/layout/TopNavBar';
import { MobileDrawer } from './components/layout/MobileDrawer';
import { MobileNav } from './components/layout/MobileNav';
import { PlayerDock } from './components/player/PlayerDock';
import { HomeView } from './components/views/HomeView';

const NowPlayingStage = lazy(() =>
  import('./components/player/NowPlayingStage').then((m) => ({ default: m.NowPlayingStage }))
);
const SideDrawers = lazy(() =>
  import('./components/player/SideDrawers').then((m) => ({ default: m.SideDrawers }))
);
import { TrackListView } from './components/views/TrackListView';
import { GridCatalogView } from './components/views/GridCatalogView';
import { ContextMenu } from './components/ui/ContextMenu';
import { Modal } from './components/ui/Modal';
import { ToastRegion } from './components/ui/ToastRegion';
import { AlphaFastScroller } from './components/ui/AlphaFastScroller';
import { fmtTime, shuffleArray } from './lib/utils';

interface NavState {
  view: ViewMode;
  album: string | null;
  artist: string | null;
  playlistId: string | null;
  npOpen: boolean;
  drawer: DrawerMode;
}

const ROOT_NAV: NavState = {
  view: 'home',
  album: null,
  artist: null,
  playlistId: null,
  npOpen: false,
  drawer: null,
};

function navEquals(a: NavState, b: NavState): boolean {
  return (
    a.view === b.view &&
    a.album === b.album &&
    a.artist === b.artist &&
    a.playlistId === b.playlistId &&
    a.npOpen === b.npOpen &&
    a.drawer === b.drawer
  );
}

// Distinct URL hash fragments prevent Android Chrome's edge back-swipe from skipping
// same-URL pushState entries (History Manipulation Intervention).
function navToHash(state: NavState): string {
  let base = '#home';
  if (state.view === 'library') base = '#songs';
  else if (state.view === 'albums') base = '#albums';
  else if (state.view === 'artists') base = '#artists';
  else if (state.view === 'liked') base = '#liked';
  else if (state.view === 'album-detail' && state.album) base = `#album/${encodeURIComponent(state.album)}`;
  else if (state.view === 'artist-detail' && state.artist) base = `#artist/${encodeURIComponent(state.artist)}`;
  else if (state.view === 'playlist' && state.playlistId) base = `#playlist/${encodeURIComponent(state.playlistId)}`;

  const extras: string[] = [];
  if (state.npOpen) extras.push('stage=1');
  if (state.drawer) extras.push(`drawer=${state.drawer}`);
  return extras.length ? `${base}?${extras.join('&')}` : base;
}

function parseHashToNav(rawHash: string): NavState {
  const hash = (rawHash || '').replace(/^#/, '');
  if (!hash) return ROOT_NAV;
  const [pathPart, queryPart = ''] = hash.split('?');
  const params = new URLSearchParams(queryPart);
  const npOpen = params.get('stage') === '1';
  const drawerRaw = params.get('drawer');
  const drawer: DrawerMode =
    drawerRaw === 'queue' || drawerRaw === 'lyrics' || drawerRaw === 'details' ? drawerRaw : null;

  let view: ViewMode = 'home';
  let album: string | null = null;
  let artist: string | null = null;
  let playlistId: string | null = null;

  if (pathPart === 'songs') view = 'library';
  else if (pathPart === 'albums') view = 'albums';
  else if (pathPart === 'artists') view = 'artists';
  else if (pathPart === 'liked') view = 'liked';
  else if (pathPart.startsWith('album/')) {
    view = 'album-detail';
    try {
      album = decodeURIComponent(pathPart.slice(6)) || null;
    } catch {
      album = null;
    }
  } else if (pathPart.startsWith('artist/')) {
    view = 'artist-detail';
    try {
      artist = decodeURIComponent(pathPart.slice(7)) || null;
    } catch {
      artist = null;
    }
  } else if (pathPart.startsWith('playlist/')) {
    view = 'playlist';
    try {
      playlistId = decodeURIComponent(pathPart.slice(9)) || null;
    } catch {
      playlistId = null;
    }
  }

  return { view, album, artist, playlistId, npOpen, drawer };
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, variant: 'default' | 'success' | 'error' = 'default') => {
      // Group rapid toggle notifications (e.g. Shuffle/Repeat/Liked) so they swap cleanly instead of stacking
      const groupKey = text.startsWith('Shuffle')
        ? 'shuffle'
        : text.startsWith('Repeat')
        ? 'repeat'
        : text.includes('Liked Songs')
        ? 'liked'
        : text;
      const id = `${groupKey}-${Date.now()}`;
      setToasts((prev) => {
        const filtered = prev.filter((t) => !t.id.startsWith(`${groupKey}-`));
        return [...filtered.slice(-1), { id, text, variant }];
      });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setToasts([]);
      }, 2100);
    },
    []
  );

  // Vault State
  const [vaultFile, setVaultFile] = useState<VaultFile | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState('');
  const [allSongs, setAllSongs] = useState<Song[]>([]);

  // Navigation & Filter State
  const [view, setView] = useState<ViewMode>('home');
  const [sortKey, setSortKey] = useState<SortKey>('title');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [currentAlbum, setCurrentAlbum] = useState<string | null>(null);
  const [currentArtist, setCurrentArtist] = useState<string | null>(null);

  // Overlay & Drawer State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [npOpen, setNpOpen] = useState(false);
  const [npMounted, setNpMounted] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<DrawerMode>(null);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [scrollWarmth, setScrollWarmth] = useState(0);

  useEffect(() => {
    if (npOpen) setNpMounted(true);
  }, [npOpen]);

  useEffect(() => {
    if (activeDrawer) setDrawerMounted(true);
  }, [activeDrawer]);

  // Context Menu & Modal State
  const [ctxState, setCtxState] = useState<{
    song: Song | null;
    position: { x: number; y: number } | null;
  }>({ song: null, position: null });

  const [modalConfig, setModalConfig] = useState<{
    open: boolean;
    title: string;
    helperText?: string;
    placeholder: string;
    confirmLabel: string;
    onConfirm: (val: string) => void;
  }>({
    open: false,
    title: '',
    placeholder: '',
    confirmLabel: 'Confirm',
    onConfirm: () => {},
  });

  const mainScrollRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const historyDepthRef = useRef(0);
  const historyAnchoredRef = useRef(false);
  const navRef = useRef<NavState>(ROOT_NAV);
  navRef.current = {
    view,
    album: currentAlbum,
    artist: currentArtist,
    playlistId: activePlaylistId,
    npOpen,
    drawer: activeDrawer,
  };

  // Anchor root History entry with a real hash fragment once unlocked so Android back-swipe unwinds in-app views
  useEffect(() => {
    if (!unlocked || historyAnchoredRef.current) return;
    historyAnchoredRef.current = true;
    historyDepthRef.current = 0;
    window.history.replaceState({ uaNav: ROOT_NAV }, '', navToHash(ROOT_NAV));
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked) return;
    const onPopState = (e: PopStateEvent) => {
      const incoming =
        (e.state?.uaNav as NavState | undefined) || parseHashToNav(window.location.hash);
      const prev = navRef.current;
      historyDepthRef.current = Math.max(0, historyDepthRef.current - 1);

      setCtxState({ song: null, position: null });
      setMobileMenuOpen(false);
      setModalConfig((m) => (m.open ? { ...m, open: false } : m));

      setView(incoming.view);
      setCurrentAlbum(incoming.album);
      setCurrentArtist(incoming.artist);
      setActivePlaylistId(incoming.playlistId);
      setNpOpen(incoming.npOpen);
      setActiveDrawer(incoming.drawer);
      if (incoming.view !== 'library') {
        setSearch('');
        setDebouncedSearch('');
      }
      if (
        prev.view !== incoming.view ||
        prev.album !== incoming.album ||
        prev.artist !== incoming.artist ||
        prev.playlistId !== incoming.playlistId
      ) {
        setScrollWarmth(0);
        mainScrollRef.current?.scrollTo({ top: 0 });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [unlocked]);

  const applyNav = useCallback((patch: Partial<NavState>, mode: 'push' | 'replace' = 'push') => {
    const prev = navRef.current;
    const next: NavState = { ...prev, ...patch };
    if (navEquals(prev, next)) return;

    navRef.current = next;
    setView(next.view);
    setCurrentAlbum(next.album);
    setCurrentArtist(next.artist);
    setActivePlaylistId(next.playlistId);
    setNpOpen(next.npOpen);
    setActiveDrawer(next.drawer);

    const hash = navToHash(next);
    if (mode === 'push') {
      historyDepthRef.current += 1;
      window.history.pushState({ uaNav: next }, '', hash);
    } else {
      window.history.replaceState({ uaNav: next }, '', hash);
    }
  }, []);

  const openNowPlaying = useCallback(() => {
    applyNav({ npOpen: true }, 'push');
  }, [applyNav]);

  const closeNowPlaying = useCallback(() => {
    if (!navRef.current.npOpen) return;
    if (historyDepthRef.current > 0) {
      window.history.back();
    } else {
      applyNav({ npOpen: false }, 'replace');
    }
  }, [applyNav]);

  const toggleDrawer = useCallback(
    (d: DrawerMode) => {
      const nextDrawer = navRef.current.drawer === d ? null : d;
      if (nextDrawer === null && navRef.current.drawer !== null && historyDepthRef.current > 0) {
        window.history.back();
      } else {
        applyNav({ drawer: nextDrawer }, 'push');
      }
    },
    [applyNav]
  );

  const closeDrawer = useCallback(() => {
    if (navRef.current.drawer === null) return;
    if (historyDepthRef.current > 0) {
      window.history.back();
    } else {
      applyNav({ drawer: null }, 'replace');
    }
  }, [applyNav]);

  const player = useAudioPlayer(allSongs, showToast);

  // Sync subtle dynamic cover-extracted gradient variables with the active song and theme
  useEffect(() => {
    const palette = resolveCoverPalette(player.current, theme);
    const root = document.documentElement;
    root.style.setProperty('--cover-accent', palette.accent1);
    root.style.setProperty('--cover-accent-2', palette.accent2);
    root.style.setProperty('--cover-fg', palette.fg);
    root.style.setProperty('--cover-glow', palette.glow);
    root.style.setProperty('--cover-tint-1', palette.tint1);
    root.style.setProperty('--cover-tint-2', palette.tint2);
  }, [player.current, theme]);

  // Debounce search query smoothly
  useEffect(() => {
    const t = setTimeout(() => {
      const clean = search.trim().toLowerCase();
      setDebouncedSearch(clean);
      if (clean && !['library', 'album-detail', 'artist-detail'].includes(view)) {
        // Use 'replace' inside debounced timer so Android Chrome never flags it as a skippable non-gesture pushState
        applyNav({ view: 'library', playlistId: null, npOpen: false, drawer: null }, 'replace');
      }
    }, 160);
    return () => clearTimeout(t);
  }, [search, view, applyNav]);

  // Initial Vault / Library Load
  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const v = await fetchVault();
        if (!active) return;

        if (v) {
          setVaultFile(v);
          const songs = await tryAutoUnlockVault(v);
          if (!active) return;
          if (songs) {
            setAllSongs(songs);
            setUnlocked(true);
          }
          setBooting(false);
          return;
        }

        // Local dev fallback if only unencrypted library.json exists
        const jsonRes = await fetch('./library.json');
        if (!jsonRes.ok) throw new Error(`HTTP ${jsonRes.status}`);
        const data = await jsonRes.json();
        const songs: Song[] = Array.isArray(data) ? data : data.songs || [];
        if (!active) return;
        setAllSongs(songs);
        setUnlocked(true);
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : 'Failed to load catalog';
        setBootError(`Could not load library: ${msg}`);
      } finally {
        if (active) setBooting(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, []);

  async function handleUnlockPassphrase(passphrase: string, remember: boolean) {
    let v = vaultFile;
    if (!v) {
      v = await fetchVault();
      if (!v) throw new Error('library.vault missing.');
      setVaultFile(v);
    }
    const songs = await unlockVaultWithPassphrase(v, passphrase, remember);
    setAllSongs(songs);
    setUnlocked(true);
    setView('home');
    showToast(`Unlocked ${songs.length} tracks`, 'success');
  }

  const handleLockVault = useCallback(() => {
    clearRememberedVaultKey();
    player.stopAndReset();
    historyAnchoredRef.current = false;
    historyDepthRef.current = 0;
    setAllSongs([]);
    setUnlocked(false);
    setMobileMenuOpen(false);
    setNpOpen(false);
    setActiveDrawer(null);
    showToast('Vault locked');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.stopAndReset, showToast]);

  // Derived Catalog Structures
  const albums = useMemo<AlbumItem[]>(() => {
    const map = new Map<string, AlbumItem>();
    for (const s of allSongs) {
      if (!s.album) continue;
      const existing = map.get(s.album);
      if (!existing) {
        map.set(s.album, {
          name: s.album,
          artist: s.artist || 'Unknown',
          year: s.year,
          cover: s.cover,
          count: 1,
        });
      } else {
        existing.count += 1;
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [allSongs]);

  const artists = useMemo<ArtistItem[]>(() => {
    const map = new Map<string, ArtistItem>();
    for (const s of allSongs) {
      const raw = (s.artist || '').trim();
      if (!raw) continue;
      const key = raw.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { name: raw, cover: s.cover, count: 1 });
      } else {
        if (!existing.cover && s.cover) existing.cover = s.cover;
        existing.count += 1;
      }
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [allSongs]);

  const genres = useMemo<GenreItem[]>(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const s of allSongs) {
      const raw = (s.genre || '').trim();
      if (!raw) continue;
      const key = raw.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { name: raw, count: 1 });
      } else {
        existing.count += 1;
        // Prefer properly capitalized display name (e.g. "Pop" over "pop")
        if (existing.name === existing.name.toLowerCase() && raw !== raw.toLowerCase()) {
          existing.name = raw;
        }
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count).slice(0, 8);
  }, [allSongs]);

  const activePlaylist = useMemo(
    () => player.playlists.find((p) => p.id === activePlaylistId) || null,
    [player.playlists, activePlaylistId]
  );

  // Filtered & Sorted Track List for current view
  const displayedSongs = useMemo<Song[]>(() => {
    let base: Song[] = [];
    if (view === 'liked') {
      base = allSongs.filter((s) => player.likedIds.has(s.id));
    } else if (view === 'playlist') {
      base = activePlaylist
        ? activePlaylist.songIds
            .map((id) => player.getSongById(id))
            .filter((s): s is Song => Boolean(s))
        : [];
    } else if (view === 'album-detail') {
      base = allSongs.filter((s) => s.album === currentAlbum);
      return [...base].sort((a, b) => {
        if (sortKey === 'title' && a.track && b.track) {
          return (parseInt(a.track, 10) || 999) - (parseInt(b.track, 10) || 999);
        }
        if (sortKey === 'duration') return (a.duration || 0) - (b.duration || 0);
        return (a[sortKey] || '').localeCompare(b[sortKey] || '');
      });
    } else if (view === 'artist-detail') {
      const target = (currentArtist || '').trim().toLowerCase();
      base = allSongs.filter((s) => (s.artist || '').trim().toLowerCase() === target);
    } else {
      base = allSongs;
    }

    if (debouncedSearch && view === 'library') {
      base = base.filter(
        (s) =>
          s.title.toLowerCase().includes(debouncedSearch) ||
          (s.artist || '').toLowerCase().includes(debouncedSearch) ||
          (s.album || '').toLowerCase().includes(debouncedSearch)
      );
    }

    return [...base].sort((a, b) => {
      if (sortKey === 'duration') return (a.duration || 0) - (b.duration || 0);
      return (a[sortKey] || '').localeCompare(b[sortKey] || '');
    });
  }, [
    view,
    allSongs,
    player.likedIds,
    player.getSongById,
    activePlaylist,
    currentAlbum,
    currentArtist,
    debouncedSearch,
    sortKey,
  ]);

  const fastScrollLabels = useMemo<string[]>(() => {
    const toLetter = (raw?: string) => {
      const ch = (raw?.trim()[0] || '#').toUpperCase();
      return /^[A-Z]$/.test(ch) ? ch : '#';
    };
    if (view === 'albums') {
      return albums.map((a) => toLetter(a.name));
    }
    if (view === 'artists') {
      return artists.map((a) => toLetter(a.name));
    }
    if (['library', 'liked', 'playlist', 'album-detail', 'artist-detail'].includes(view)) {
      return displayedSongs.map((s) => {
        if (sortKey === 'duration') return fmtTime(s.duration || 0);
        return toLetter(s[sortKey] || s.title);
      });
    }
    return [];
  }, [view, albums, artists, displayedSongs, sortKey]);

  const handleSelectView = useCallback(
    (nextView: ViewMode) => {
      if (nextView !== 'library') {
        setSearch('');
        setDebouncedSearch('');
      }
      applyNav(
        { view: nextView, playlistId: null, npOpen: false, drawer: null },
        nextView === 'home' && historyDepthRef.current === 0 ? 'replace' : 'push'
      );
      setScrollWarmth(0);
      mainScrollRef.current?.scrollTo({ top: 0 });
    },
    [applyNav]
  );

  const handleSelectPlaylist = useCallback(
    (id: string) => {
      applyNav({ view: 'playlist', playlistId: id, npOpen: false, drawer: null }, 'push');
      setScrollWarmth(0);
      mainScrollRef.current?.scrollTo({ top: 0 });
    },
    [applyNav]
  );

  const handleBackFromDetail = useCallback(
    (fallbackView: ViewMode) => {
      if (historyDepthRef.current > 0) {
        window.history.back();
      } else {
        handleSelectView(fallbackView);
      }
    },
    [handleSelectView]
  );

  const handleOpenAlbum = useCallback(
    (name?: string) => {
      if (!name) return;
      const mode = navRef.current.npOpen || navRef.current.drawer ? 'replace' : 'push';
      applyNav({ view: 'album-detail', album: name, playlistId: null, npOpen: false, drawer: null }, mode);
      setScrollWarmth(0);
      mainScrollRef.current?.scrollTo({ top: 0 });
    },
    [applyNav]
  );

  const handleOpenArtist = useCallback(
    (name?: string) => {
      if (!name) return;
      const mode = navRef.current.npOpen || navRef.current.drawer ? 'replace' : 'push';
      applyNav({ view: 'artist-detail', artist: name, playlistId: null, npOpen: false, drawer: null }, mode);
      setScrollWarmth(0);
      mainScrollRef.current?.scrollTo({ top: 0 });
    },
    [applyNav]
  );

  const {
    playSong,
    getSongById,
    setShuffleState,
    createPlaylist,
    addSongToPlaylist,
    deletePlaylist,
    playlists,
  } = player;

  const handlePlayAlbum = useCallback(
    (name: string) => {
      const tracks = allSongs
        .filter((s) => s.album === name)
        .sort((a, b) => (parseInt(a.track || '', 10) || 999) - (parseInt(b.track || '', 10) || 999));
      if (tracks.length > 0) {
        playSong(
          tracks[0],
          tracks.map((t) => t.id)
        );
      }
    },
    [allSongs, playSong]
  );

  const handlePlayArtist = useCallback(
    (name: string) => {
      const target = name.trim().toLowerCase();
      const tracks = allSongs.filter((s) => (s.artist || '').trim().toLowerCase() === target);
      if (tracks.length > 0) {
        playSong(
          tracks[0],
          tracks.map((t) => t.id)
        );
      }
    },
    [allSongs, playSong]
  );

  const handlePlayGenre = useCallback(
    (genre: string) => {
      const target = genre.trim().toLowerCase();
      const list = allSongs.filter((s) => (s.genre || '').trim().toLowerCase() === target);
      if (!list.length) return;
      const shuffled = shuffleArray(list);
      setShuffleState(true);
      playSong(
        shuffled[0],
        shuffled.map((s) => s.id)
      );
      showToast(`Playing ${genre} mix`, 'success');
    },
    [allSongs, playSong, setShuffleState, showToast]
  );

  const handlePlayAll = useCallback(
    (queueList: string[]) => {
      if (!queueList.length) return;
      const first = getSongById(queueList[0]);
      if (first) playSong(first, queueList);
    },
    [getSongById, playSong]
  );

  const handleShuffleAll = useCallback(
    (queueList?: string[]) => {
      const src = queueList && queueList.length ? queueList : allSongs.map((s) => s.id);
      if (!src.length) return;
      const shuffled = shuffleArray(src);
      setShuffleState(true);
      const first = getSongById(shuffled[0]);
      if (first) playSong(first, shuffled);
      showToast('Shuffle playback started');
    },
    [allSongs, getSongById, playSong, setShuffleState, showToast]
  );

  const handleShuffleLibrary = useCallback(() => {
    handleShuffleAll();
  }, [handleShuffleAll]);

  const handleOpenCtx = useCallback((e: React.MouseEvent, song: Song) => {
    e.preventDefault();
    setCtxState({ song, position: { x: e.clientX, y: e.clientY } });
  }, []);

  const handleDeletePlaylistAndGoHome = useCallback(
    (id: string) => {
      deletePlaylist(id);
      handleSelectView('home');
    },
    [deletePlaylist, handleSelectView]
  );

  const handleOpenMobileMenu = useCallback(() => setMobileMenuOpen(true), []);
  const handleCloseMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  const handleViewportScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const next = Math.min(1, e.currentTarget.scrollTop / 520);
    setScrollWarmth((prev) => (Math.abs(prev - next) > 0.015 ? next : prev));
  }, []);

  const openNewPlaylistModal = useCallback(() => {
    setModalConfig({
      open: true,
      title: 'Create Playlist',
      placeholder: 'Playlist name...',
      confirmLabel: 'Create',
      onConfirm: (name) => {
        const pl = createPlaylist(name);
        if (pl) {
          handleSelectPlaylist(pl.id);
        }
        setModalConfig((m) => ({ ...m, open: false }));
      },
    });
  }, [createPlaylist, handleSelectPlaylist]);

  const handleAddToPlaylist = useCallback(
    (songId: string) => {
      if (playlists.length === 0) {
        showToast('Create a playlist first');
        openNewPlaylistModal();
        return;
      }
      if (playlists.length === 1) {
        addSongToPlaylist(playlists[0].id, songId);
        return;
      }
      setModalConfig({
        open: true,
        title: 'Add to Playlist',
        helperText: playlists.map((p, i) => `${i + 1}. ${p.name}`).join('\n'),
        placeholder: 'Enter playlist number...',
        confirmLabel: 'Add',
        onConfirm: (val) => {
          const idx = parseInt(val, 10) - 1;
          if (!Number.isNaN(idx) && playlists[idx]) {
            addSongToPlaylist(playlists[idx].id, songId);
          }
          setModalConfig((m) => ({ ...m, open: false }));
        },
      });
    },
    [playlists, addSongToPlaylist, showToast, openNewPlaylistModal]
  );

  // Global Keyboard Shortcuts
  useEffect(() => {
    if (!unlocked) return;
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') target?.blur();
        return;
      }

      if (e.key === 'Escape') {
        if (modalConfig.open) {
          setModalConfig((m) => ({ ...m, open: false }));
          return;
        }
        if (npOpen) {
          closeNowPlaying();
          return;
        }
        if (activeDrawer) {
          closeDrawer();
          return;
        }
        setCtxState({ song: null, position: null });
        setMobileMenuOpen(false);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.code === 'Space' &&
        tag !== 'BUTTON' &&
        target?.getAttribute('role') !== 'button' &&
        target?.getAttribute('role') !== 'listitem'
      ) {
        e.preventDefault();
        player.togglePlay();
      } else if (e.key === 'ArrowRight' && target?.getAttribute('role') !== 'slider') {
        player.seekRelative(10);
      } else if (e.key === 'ArrowLeft' && target?.getAttribute('role') !== 'slider') {
        player.seekRelative(-10);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        player.setVolume(player.volume + 0.05);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        player.setVolume(player.volume - 0.05);
      } else if (e.key === 'n' || e.key === 'N') {
        player.nextSong();
      } else if (e.key === 'p' || e.key === 'P') {
        player.prevSong();
      } else if (e.key === 's' || e.key === 'S') {
        player.toggleShuffle();
      } else if (e.key === 'm' || e.key === 'M') {
        player.toggleMute();
      } else if (e.key === 'q' || e.key === 'Q') {
        toggleDrawer('queue');
      } else if ((e.key === 'l' || e.key === 'L') && player.current) {
        player.toggleLike(player.current.id);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [unlocked, modalConfig.open, npOpen, activeDrawer, closeNowPlaying, closeDrawer, toggleDrawer, player]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
        <a
          href="#main-viewport"
          className="fixed -top-24 left-4 z-[2000] rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white transition-all focus:top-4"
        >
          Skip to music library
        </a>

        <AmbientCanvas
          coverUrl={unlocked ? player.current?.cover : undefined}
          warmth={unlocked ? scrollWarmth : 0}
        />

        {booting ? (
          <div className="relative z-20 flex h-full w-full flex-col items-center justify-center gap-4 p-6">
            <div className="skeleton-shimmer h-12 w-12 rounded-2xl" />
            <div className="skeleton-shimmer h-4 w-44 rounded-full" />
          </div>
        ) : !unlocked ? (
          <VaultLockScreen
            theme={theme}
            onToggleTheme={toggleTheme}
            onUnlock={handleUnlockPassphrase}
            externalError={bootError}
          />
        ) : (
          <>
            {/* Full-Width Segmented Hardware Top Nav Bar */}
            <TopNavBar
              activeView={view}
              activePlaylistId={activePlaylistId}
              playlists={player.playlists}
              likedCount={player.likedIds.size}
              playing={player.playing}
              hasVault={Boolean(vaultFile)}
              search={search}
              onSearchChange={setSearch}
              sortKey={sortKey}
              onSortChange={setSortKey}
              hasSongs={displayedSongs.length > 0}
              theme={theme}
              onToggleTheme={toggleTheme}
              onSelectView={handleSelectView}
              onSelectPlaylist={handleSelectPlaylist}
              onNewPlaylist={openNewPlaylistModal}
              onLockVault={handleLockVault}
              onShuffleAll={handleShuffleLibrary}
              onOpenMobileMenu={handleOpenMobileMenu}
              searchInputRef={searchInputRef}
            />

            {/* Main Viewport (scrolls beneath floating frosted glass bars) */}
            <main className="relative z-10 h-full min-h-0 flex-1 overflow-hidden">
              <div
                id="main-viewport"
                ref={mainScrollRef}
                tabIndex={-1}
                onScroll={handleViewportScroll}
                className={
                  displayedSongs.length > 0 &&
                  ['library', 'liked', 'playlist', 'album-detail', 'artist-detail'].includes(view)
                    ? 'h-full overflow-x-hidden overflow-y-auto px-3.5 pt-[124px] pb-[158px] md:px-7 md:pt-[126px] md:pb-[184px] lg:px-10 lg:pt-[128px] lg:pb-[124px]'
                    : 'h-full overflow-x-hidden overflow-y-auto px-3.5 pt-[80px] pb-[158px] md:px-7 md:pt-[84px] md:pb-[184px] lg:px-10 lg:pt-[88px] lg:pb-[124px]'
                }
              >
                <div className="mx-auto w-full max-w-[1440px]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${view}-${activePlaylistId || ''}-${currentAlbum || ''}-${currentArtist || ''}`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {view === 'home' && (
                        <HomeView
                          allSongs={allSongs}
                          albums={albums}
                          artistCount={artists.length}
                          genres={genres}
                          recentIds={player.recentIds}
                          currentSong={player.current}
                          playing={player.playing}
                          getSongById={player.getSongById}
                          onPlaySong={player.playSong}
                          onTogglePlay={player.togglePlay}
                          onShuffleAll={handleShuffleLibrary}
                          onPlayAlbum={handlePlayAlbum}
                          onGoAlbum={handleOpenAlbum}
                          onPlayGenre={handlePlayGenre}
                          onSwitchView={handleSelectView}
                          onOpenNowPlaying={openNowPlaying}
                        />
                      )}

                      {(view === 'albums' || view === 'artists') && (
                        <GridCatalogView
                          mode={view}
                          albums={albums}
                          artists={artists}
                          onOpenAlbum={handleOpenAlbum}
                          onPlayAlbum={handlePlayAlbum}
                          onOpenArtist={handleOpenArtist}
                          onPlayArtist={handlePlayArtist}
                        />
                      )}

                      {['library', 'liked', 'playlist', 'album-detail', 'artist-detail'].includes(
                        view
                      ) && (
                        <TrackListView
                          view={view}
                          songs={displayedSongs}
                          searchQuery={debouncedSearch}
                          albumName={currentAlbum}
                          artistName={currentArtist}
                          activePlaylist={activePlaylist}
                          currentSong={player.current}
                          playing={player.playing}
                          likedIds={player.likedIds}
                          onBack={handleBackFromDetail}
                          onPlaySong={player.playSong}
                          onPlayAll={handlePlayAll}
                          onShuffleAll={handleShuffleAll}
                          onToggleLike={player.toggleLike}
                          onOpenCtx={handleOpenCtx}
                          onGoArtist={handleOpenArtist}
                          onGoAlbum={handleOpenAlbum}
                          onDeletePlaylist={handleDeletePlaylistAndGoHome}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </main>

            {/* Mobile Drag-to-Scroll Fast Scrollbar with Floating Alphabet Bubble */}
            <AlphaFastScroller
              scrollRef={mainScrollRef}
              labels={fastScrollLabels}
              active={[
                'library',
                'liked',
                'playlist',
                'album-detail',
                'artist-detail',
                'albums',
                'artists',
              ].includes(view)}
              resetKey={`${view}-${sortKey}-${displayedSongs.length}`}
            />

            {/* Mobile / Tablet Slide-Over Drawer */}
            <MobileDrawer
              open={mobileMenuOpen}
              activeView={view}
              activePlaylistId={activePlaylistId}
              playlists={player.playlists}
              likedCount={player.likedIds.size}
              playing={player.playing}
              hasVault={Boolean(vaultFile)}
              onClose={handleCloseMobileMenu}
              onSelectView={handleSelectView}
              onSelectPlaylist={handleSelectPlaylist}
              onNewPlaylist={openNewPlaylistModal}
              onLockVault={handleLockVault}
            />

            {/* Bottom Floating Player Dock */}
            <PlayerDock
              currentSong={player.current}
              playing={player.playing}
              currentTime={player.currentTime}
              duration={player.duration}
              shuffle={player.shuffle}
              repeat={player.repeat}
              volume={player.volume}
              muted={player.muted}
              isLiked={Boolean(player.current && player.likedIds.has(player.current.id))}
              activeDrawer={activeDrawer}
              onTogglePlay={player.togglePlay}
              onPrev={player.prevSong}
              onNext={player.nextSong}
              onSeekPct={player.seekToPct}
              onSeekRelative={player.seekRelative}
              onToggleShuffle={player.toggleShuffle}
              onCycleRepeat={player.cycleRepeat}
              onVolumeChange={player.setVolume}
              onToggleMute={player.toggleMute}
              onToggleLike={player.toggleLike}
              onToggleDrawer={toggleDrawer}
              onOpenNowPlaying={openNowPlaying}
              onGoArtist={handleOpenArtist}
            />

            {/* Mobile 5-Tab Bottom Nav */}
            <MobileNav activeView={view} onSelectView={handleSelectView} />

            {/* Full-Screen Immersive Now Playing Stage (lazy-loaded on first open, kept mounted for exit animation) */}
            {npMounted && (
              <Suspense fallback={null}>
                <NowPlayingStage
                  open={npOpen}
                  song={player.current}
                  playing={player.playing}
                  currentTime={player.currentTime}
                  duration={player.duration}
                  shuffle={player.shuffle}
                  repeat={player.repeat}
                  volume={player.volume}
                  muted={player.muted}
                  isLiked={Boolean(player.current && player.likedIds.has(player.current.id))}
                  queue={player.queue}
                  queuePos={player.queuePos}
                  getSongById={player.getSongById}
                  onClose={closeNowPlaying}
                  onTogglePlay={player.togglePlay}
                  onPrev={player.prevSong}
                  onNext={player.nextSong}
                  onSeekPct={player.seekToPct}
                  onToggleShuffle={player.toggleShuffle}
                  onCycleRepeat={player.cycleRepeat}
                  onVolumeChange={player.setVolume}
                  onToggleMute={player.toggleMute}
                  onToggleLike={player.toggleLike}
                  onGoArtist={handleOpenArtist}
                  onGoAlbum={handleOpenAlbum}
                  onJumpQueue={player.jumpToQueueIndex}
                />
              </Suspense>
            )}

            {/* Right Slide-Over Drawers (lazy-loaded on first open, kept mounted for exit animation) */}
            {drawerMounted && (
              <Suspense fallback={null}>
                <SideDrawers
                  drawer={activeDrawer}
                  currentSong={player.current}
                  currentTime={player.currentTime}
                  duration={player.duration}
                  queue={player.queue}
                  queuePos={player.queuePos}
                  getSongById={player.getSongById}
                  onClose={closeDrawer}
                  onSeekPct={player.seekToPct}
                  onJumpQueue={player.jumpToQueueIndex}
                  onRemoveQueue={player.removeFromQueue}
                  onGoArtist={handleOpenArtist}
                  onGoAlbum={handleOpenAlbum}
                />
              </Suspense>
            )}
          </>
        )}

        <ContextMenu
          song={ctxState.song}
          position={ctxState.position}
          isLiked={Boolean(ctxState.song && player.likedIds.has(ctxState.song.id))}
          onClose={() => setCtxState({ song: null, position: null })}
          onPlayNow={(s) =>
            player.playSong(
              s,
              displayedSongs.length ? displayedSongs.map((x) => x.id) : allSongs.map((x) => x.id)
            )
          }
          onPlayNext={player.playNextInQueue}
          onToggleLike={player.toggleLike}
          onAddToPlaylist={handleAddToPlaylist}
          onGoArtist={handleOpenArtist}
          onGoAlbum={handleOpenAlbum}
          onOpenDetails={(s) => {
            player.playSong(s);
            setActiveDrawer('details');
          }}
        />

        <Modal
          open={modalConfig.open}
          title={modalConfig.title}
          helperText={modalConfig.helperText}
          placeholder={modalConfig.placeholder}
          confirmLabel={modalConfig.confirmLabel}
          onConfirm={modalConfig.onConfirm}
          onClose={() => setModalConfig((m) => ({ ...m, open: false }))}
        />

        <ToastRegion toasts={toasts} stageOpen={npOpen} />
      </div>
    </MotionConfig>
  );
}

export default App;
