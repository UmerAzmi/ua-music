/**
 * ═══════════════════════════════════════════════════════════════
 * UA MUSIC — CORE ENGINE (app.js)
 * Web Crypto AES-256-GCM Vault • Home & Hero Views • Queue Drawer • Media Session
 * ═══════════════════════════════════════════════════════════════
 */

// ═══ 1. VECTOR ICONS (Zero Emoji) ═══
const ICONS = {
  musicNote: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20" aria-hidden="true"><path d="M9 18V5l12-3v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="15" r="3"/></svg>`,
  musicNoteLg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" width="52" height="52" aria-hidden="true"><path d="M9 18V5l12-3v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="15" r="3"/></svg>`,
  disc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="28" height="28" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>`,
  discSm: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="28" height="28" aria-hidden="true"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>`,
  heartFilled: `<svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>`,
  heartLg: `<svg viewBox="0 0 24 24" fill="currentColor" width="48" height="48" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>`,
  more: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true"><polygon points="7,4 20,12 7,20"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="14" height="14" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="26" height="26" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="26" height="26" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  listMusic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14" aria-hidden="true"><path d="M21 15V6"/><path d="M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  eyeOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
};

// ═══ 2. STATE & INDEXING ═══
const STORAGE_KEYS = {
  liked: 'liked',
  playlists: 'playlists',
  recent: 'ua_recent_songs',
  volume: 'ua_volume',
  vaultJwk: 'ua_vault_jwk'
};

const state = {
  vaultData: null,
  library: null,
  allSongs: [],
  songs: [],
  current: null,
  queue: [],
  queuePos: -1,
  playing: false,
  shuffle: false,
  repeat: 'off', // 'off' | 'all' | 'one'
  volume: parseFloat(localStorage.getItem(STORAGE_KEYS.volume) || '0.85'),
  muted: false,
  prevVolume: 0.85,
  view: 'home', // 'home' | 'library' | 'albums' | 'artists' | 'liked' | 'playlist' | 'album-detail' | 'artist-detail'
  sort: 'title',
  search: '',
  liked: new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.liked) || '[]')),
  playlists: JSON.parse(localStorage.getItem(STORAGE_KEYS.playlists) || '[]'),
  recent: JSON.parse(localStorage.getItem(STORAGE_KEYS.recent) || '[]'),
  activePlaylist: null,
  currentAlbum: null,
  currentArtist: null,
  npSideTab: null, // null | 'lyrics' | 'queue'
  currentViewQueue: []
};

const songIndex = new Map();
function buildSongIndex() {
  songIndex.clear();
  for (const s of state.allSongs) {
    songIndex.set(s.id, s);
  }
}
function getSongById(id) {
  return songIndex.get(id) || null;
}

// ═══ 3. CRYPTO VAULT ENGINE (PBKDF2-SHA256 + AES-256-GCM) ═══
function b64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function deriveVaultKey(passphrase, saltBytes, iterations) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    true,
    ['decrypt']
  );
}

async function decryptVaultWithKey(vault, aesKey) {
  const iv = b64ToBytes(vault.iv);
  const ciphertext = b64ToBytes(vault.data);
  const plainBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    ciphertext
  );
  const jsonStr = new TextDecoder().decode(plainBuffer);
  return JSON.parse(jsonStr);
}

async function tryAutoUnlockVault(vault) {
  const savedJwk = localStorage.getItem(STORAGE_KEYS.vaultJwk);
  if (!savedJwk || !window.crypto?.subtle) return false;
  try {
    const jwk = JSON.parse(savedJwk);
    const aesKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    const songs = await decryptVaultWithKey(vault, aesKey);
    unlockSucceeded(songs);
    return true;
  } catch {
    localStorage.removeItem(STORAGE_KEYS.vaultJwk);
    return false;
  }
}

async function submitVaultUnlock(e) {
  e.preventDefault();
  const input = document.getElementById('vaultPassInput');
  const errEl = document.getElementById('vaultError');
  const btn = document.getElementById('vaultSubmitBtn');
  const btnText = document.getElementById('vaultSubmitText');
  const remember = document.getElementById('vaultRemember')?.checked;

  const passphrase = input?.value || '';
  if (!passphrase) {
    if (errEl) errEl.textContent = 'Please enter your access passphrase.';
    input?.focus();
    return;
  }

  if (!window.crypto?.subtle) {
    if (errEl) errEl.textContent = 'Web Crypto requires HTTPS or localhost.';
    return;
  }

  if (btn) btn.disabled = true;
  if (btnText) btnText.textContent = 'Unlocking…';
  if (errEl) errEl.textContent = '';

  try {
    if (!state.vaultData) {
      const res = await fetch('library.vault');
      if (!res.ok) throw new Error(`Could not load library.vault (HTTP ${res.status})`);
      state.vaultData = await res.json();
    }

    const salt = b64ToBytes(state.vaultData.salt);
    const aesKey = await deriveVaultKey(passphrase, salt, state.vaultData.iter || 250000);
    const songs = await decryptVaultWithKey(state.vaultData, aesKey);

    if (remember) {
      const exported = await crypto.subtle.exportKey('jwk', aesKey);
      localStorage.setItem(STORAGE_KEYS.vaultJwk, JSON.stringify(exported));
    } else {
      localStorage.removeItem(STORAGE_KEYS.vaultJwk);
    }

    if (input) input.value = '';
    unlockSucceeded(songs);
    showToast(`Unlocked ${state.allSongs.length} tracks`);
  } catch (err) {
    console.warn('Vault unlock failed:', err);
    if (errEl) errEl.textContent = 'Incorrect passphrase. Please check and try again.';
    input?.focus();
    input?.select();
  } finally {
    if (btn) btn.disabled = false;
    if (btnText) btnText.textContent = 'Unlock Library';
  }
}

function toggleVaultPassVisibility() {
  const input = document.getElementById('vaultPassInput');
  const btn = document.getElementById('vaultEyeBtn');
  if (!input || !btn) return;
  const showing = input.type === 'text';
  input.type = showing ? 'password' : 'text';
  btn.innerHTML = showing ? ICONS.eye : ICONS.eyeOff;
  btn.setAttribute('aria-label', showing ? 'Show passphrase' : 'Hide passphrase');
  btn.setAttribute('aria-pressed', String(!showing));
}

function unlockSucceeded(data) {
  state.allSongs = Array.isArray(data) ? data : (data.songs || []);
  buildSongIndex();
  state.library = {
    songs: state.allSongs,
    albums: buildAlbums(),
    artists: buildArtists(),
    genres: buildGenres()
  };
  state.songs = [...state.allSongs];
  applySort();
  document.body.classList.remove('vault-locked');
  renderSidebar();
  switchView('home');
}

function lockVault() {
  localStorage.removeItem(STORAGE_KEYS.vaultJwk);
  audio.pause();
  audio.removeAttribute('src');
  state.current = null;
  state.playing = false;
  state.allSongs = [];
  state.songs = [];
  state.library = null;
  songIndex.clear();
  closeSidebar();
  closeNowPlaying();
  closeAllDrawers();
  document.body.classList.add('vault-locked');
  const passInput = document.getElementById('vaultPassInput');
  const errEl = document.getElementById('vaultError');
  if (errEl) errEl.textContent = '';
  if (passInput) {
    passInput.value = '';
    setTimeout(() => passInput.focus(), 60);
  }
  showToast('Vault locked');
}

// ═══ 4. AUDIO ENGINE ═══
const audio = new Audio();
audio.preload = 'metadata';
audio.volume = state.volume;

audio.addEventListener('timeupdate', () => {
  if (!audio.duration || isScrubbing) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  syncProgressUI(pct, audio.currentTime);
});

audio.addEventListener('loadedmetadata', () => {
  const durStr = fmtTime(audio.duration);
  const durTime = document.getElementById('durTime');
  const npDurTime = document.getElementById('npDurTime');
  if (durTime) durTime.textContent = durStr;
  if (npDurTime) npDurTime.textContent = durStr;
});

audio.addEventListener('ended', () => {
  if (state.repeat === 'one') {
    audio.currentTime = 0;
    audio.play().catch(console.warn);
  } else {
    nextSong();
  }
});

audio.addEventListener('play', () => {
  state.playing = true;
  updatePlayBtn();
  updateRowPlaying();
  updateNPPlayState();
  updateMediaSessionState();
});

audio.addEventListener('pause', () => {
  state.playing = false;
  updatePlayBtn();
  updateRowPlaying();
  updateNPPlayState();
  updateMediaSessionState();
});

audio.addEventListener('error', () => {
  showToast('Could not load audio stream');
});

function syncProgressUI(pct, currentSecs) {
  const pctStr = `${pct}%`;
  const fill = document.getElementById('progressFill');
  const thumb = document.getElementById('progressThumb');
  const miniFill = document.getElementById('miniProgressFill');
  const curTime = document.getElementById('curTime');
  const bar = document.getElementById('progressBar');

  if (fill) fill.style.width = pctStr;
  if (thumb) thumb.style.left = pctStr;
  if (miniFill) miniFill.style.width = pctStr;
  if (curTime) curTime.textContent = fmtTime(currentSecs);
  if (bar) bar.setAttribute('aria-valuenow', String(Math.round(pct)));

  const npFill = document.getElementById('npProgressFill');
  const npThumb = document.getElementById('npProgressThumb');
  const npCurTime = document.getElementById('npCurTime');
  const npBar = document.getElementById('npProgressBar');

  if (npFill) npFill.style.width = pctStr;
  if (npThumb) npThumb.style.left = pctStr;
  if (npCurTime) npCurTime.textContent = fmtTime(currentSecs);
  if (npBar) npBar.setAttribute('aria-valuenow', String(Math.round(pct)));
}

// ═══ 5. INITIALIZATION ═══
async function init() {
  initScrubbing();
  initVolumeScrubbing();
  initNowPlayingSwipe();
  syncVolumeUI();

  try {
    const res = await fetch('library.vault');
    if (res.ok) {
      state.vaultData = await res.json();
      const autoUnlocked = await tryAutoUnlockVault(state.vaultData);
      if (!autoUnlocked) {
        document.body.classList.add('vault-locked');
        setTimeout(() => document.getElementById('vaultPassInput')?.focus(), 80);
      }
      return;
    }

    // Fallback only when library.vault is absent (local unencrypted dev)
    const jsonRes = await fetch('library.json');
    if (!jsonRes.ok) throw new Error(`HTTP ${jsonRes.status}`);
    const data = await jsonRes.json();
    const lockBtn = document.getElementById('lockVaultBtn');
    if (lockBtn) lockBtn.style.display = 'none';
    unlockSucceeded(data);
  } catch (e) {
    console.error('Initialization failed:', e);
    const errEl = document.getElementById('vaultError');
    if (errEl) errEl.textContent = `Could not load library: ${e.message}`;
  }
}

function buildAlbums() {
  const map = new Map();
  for (const s of state.allSongs) {
    if (!s.album) continue;
    if (!map.has(s.album)) {
      map.set(s.album, { name: s.album, artist: s.artist, year: s.year, cover: s.cover, count: 0 });
    }
    map.get(s.album).count += 1;
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function buildArtists() {
  const map = new Map();
  for (const s of state.allSongs) {
    if (!s.artist) continue;
    if (!map.has(s.artist)) {
      map.set(s.artist, { name: s.artist, cover: s.cover, count: 0 });
    }
    const item = map.get(s.artist);
    if (!item.cover && s.cover) item.cover = s.cover;
    item.count += 1;
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function buildGenres() {
  const map = new Map();
  for (const s of state.allSongs) {
    const g = (s.genre || '').trim();
    if (!g) continue;
    map.set(g, (map.get(g) || 0) + 1);
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

// ═══ 6. NAVIGATION & VIEWS ═══
function switchView(viewName, el) {
  state.view = viewName;
  state.activePlaylist = null;
  if (viewName !== 'library') {
    state.search = '';
    const searchInput = document.getElementById('searchInput');
    if (searchInput) searchInput.value = '';
    updateSearchClearBtn();
  }

  document.querySelectorAll('.nav-item, .mob-nav-item').forEach(b => {
    const isMatch = b.dataset.view === viewName;
    b.classList.toggle('active', isMatch);
    if (isMatch) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });

  if (el && el.dataset?.view) {
    el.classList.add('active');
  }

  const sortPills = document.getElementById('sortPills');
  if (sortPills) {
    const showSort = ['library', 'liked', 'playlist', 'album-detail', 'artist-detail'].includes(viewName);
    sortPills.classList.toggle('hidden', !showSort);
  }

  closeSidebar();
  applyFilter();
  renderView();
  document.getElementById('view')?.scrollTo({ top: 0, behavior: 'auto' });
}

function renderView() {
  const view = document.getElementById('view');
  if (!view || !state.library) return;

  if (state.view === 'home') { renderHome(); return; }
  if (state.view === 'albums') { renderAlbums(); return; }
  if (state.view === 'artists') { renderArtists(); return; }

  let songs = [], heading = '', badge = 'Library', heroArtHtml = '', metaParts = [];

  if (state.view === 'liked') {
    songs = state.allSongs.filter(s => state.liked.has(s.id));
    heading = 'Liked Songs';
    badge = 'Favorites';
    heroArtHtml = `<div class="hero-art-ph">${ICONS.heartLg}</div>`;
  } else if (state.view === 'playlist') {
    const pl = state.playlists.find(p => p.id === state.activePlaylist);
    songs = pl ? pl.songIds.map(id => getSongById(id)).filter(Boolean) : [];
    heading = pl ? pl.name : 'Playlist';
    badge = 'Playlist';
    heroArtHtml = renderPlaylistCollage(songs);
  } else if (state.view === 'album-detail') {
    songs = [...state.allSongs.filter(s => s.album === state.currentAlbum)];
    songs.sort((a, b) => (parseInt(a.track, 10) || 999) - (parseInt(b.track, 10) || 999));
    heading = state.currentAlbum || 'Album';
    badge = 'Album';
    const first = songs[0];
    if (first?.artist) metaParts.push(escHtml(first.artist));
    if (first?.year) metaParts.push(escHtml(first.year));
    if (first?.genre) metaParts.push(escHtml(first.genre));
    heroArtHtml = first?.cover
      ? `<img class="hero-art" src="${first.cover}" alt="${escHtml(heading)} cover">`
      : `<div class="hero-art-ph">${ICONS.disc}</div>`;
  } else if (state.view === 'artist-detail') {
    songs = [...state.songs];
    heading = state.currentArtist || 'Artist';
    badge = 'Artist';
    const firstWithCover = songs.find(s => s.cover);
    heroArtHtml = firstWithCover?.cover
      ? `<img class="hero-art round" src="${firstWithCover.cover}" alt="${escHtml(heading)}">`
      : `<div class="hero-art-ph round">${ICONS.mic}</div>`;
  } else {
    songs = state.songs;
    heading = state.search ? `Results for "${state.search}"` : 'All Songs';
    badge = state.search ? 'Search Results' : 'Complete Catalog';
    heroArtHtml = '';
  }

  const backBtn = ['album-detail', 'artist-detail'].includes(state.view)
    ? `<button type="button" class="back-btn" onclick="switchView('${state.view === 'album-detail' ? 'albums' : 'artists'}',null)">${ICONS.back} Back to ${state.view === 'album-detail' ? 'Albums' : 'Artists'}</button>`
    : '';

  if (songs.length === 0) {
    view.innerHTML = `
      ${backBtn}
      <div class="hero-banner">
        <div class="hero-inner">
          ${heroArtHtml}
          <div class="hero-copy">
            <div class="hero-badge">${badge}</div>
            <h1 class="hero-title">${escHtml(heading)}</h1>
            <div class="hero-meta">0 tracks</div>
          </div>
        </div>
      </div>
      <div id="emptyState">
        <div class="empty-icon-wrap">${state.search ? ICONS.search : ICONS.musicNote}</div>
        <div class="empty-title">${state.search ? 'No matching tracks' : 'Nothing here yet'}</div>
        <div class="empty-sub">${state.search ? 'Try another song title, artist, or album.' : 'Tracks you like or add will appear right here.'}</div>
      </div>`;
    return;
  }

  state.currentViewQueue = songs.map(s => s.id);
  const totalSeconds = songs.reduce((acc, s) => acc + (s.duration || 0), 0);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const durLabel = hrs > 0 ? `${hrs} hr ${mins} min` : `${mins} min`;
  metaParts.push(`${songs.length} tracks`, durLabel);

  const backdropUrl = songs.find(s => s.cover)?.cover || '';
  const backdropHtml = backdropUrl
    ? `<div class="hero-backdrop" style="background-image:url('${backdropUrl}')"></div><div class="hero-backdrop-scrim"></div>`
    : '';

  const rowsHtml = songs.map((s, i) => renderSongRow(s, i)).join('');

  view.innerHTML = `
    ${backBtn}
    <section class="hero-banner">
      ${backdropHtml}
      <div class="hero-inner">
        ${heroArtHtml}
        <div class="hero-copy">
          <div class="hero-badge">${badge}</div>
          <h1 class="hero-title">${escHtml(heading)}</h1>
          <div class="hero-meta">${metaParts.join(' &bull; ')}</div>
          <div class="hero-actions">
            <button type="button" class="btn-play-all" onclick="playAllSongs()">${ICONS.play} <span>Play All</span></button>
            <button type="button" class="btn-shuffle-all" onclick="shuffleAllSongs()">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16" aria-hidden="true"><path d="M16 3h5v5"/><path d="m21 3-7 7"/><path d="M16 21h5v-5"/><path d="m21 21-7-7"/><path d="M4 4l4 4"/><path d="M4 20l4-4"/><path d="M4 12h4"/></svg>
              <span>Shuffle</span>
            </button>
            ${state.view === 'playlist' ? `<button type="button" class="btn-ghost" onclick="deletePlaylist('${state.activePlaylist}')">Delete playlist</button>` : ''}
          </div>
        </div>
      </div>
    </section>

    <div class="track-header" aria-hidden="true">
      <div style="text-align:center">#</div>
      <div></div>
      <div>Title</div>
      <div>Album</div>
      <div class="track-header-dur">Duration</div>
    </div>
    <div class="track-list" id="songTableBody" role="list">${rowsHtml}</div>`;

  updateRowPlaying();
}

function renderPlaylistCollage(songs) {
  const covers = [...new Set(songs.map(s => s.cover).filter(Boolean))].slice(0, 4);
  if (covers.length === 4) {
    return `<div class="hero-collage">${covers.map(c => `<img src="${c}" alt="">`).join('')}</div>`;
  }
  if (covers.length >= 1) {
    return `<img class="hero-art" src="${covers[0]}" alt="Playlist cover">`;
  }
  return `<div class="hero-art-ph">${ICONS.musicNoteLg}</div>`;
}

// ═══ 7. HOME DISCOVERY VIEW ═══
function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 18) return 'Good afternoon';
  return 'Good evening';
}

function renderHome() {
  const view = document.getElementById('view');
  if (!view) return;

  const recentSongs = state.recent.map(id => getSongById(id)).filter(Boolean);
  const quickPool = [...recentSongs];
  for (const s of state.allSongs) {
    if (quickPool.length >= 6) break;
    if (!quickPool.some(q => q.id === s.id)) quickPool.push(s);
  }

  state.currentViewQueue = state.allSongs.map(s => s.id);

  const quickCardsHtml = quickPool.slice(0, 6).map(s => `
    <button type="button" class="quick-card" onclick="playSongById('${s.id}')">
      ${s.cover ? `<img class="quick-art" src="${s.cover}" alt="" loading="lazy">` : `<div class="quick-art cover-ph">${ICONS.musicNote}</div>`}
      <div class="quick-info">
        <div class="quick-title">${escHtml(s.title)}</div>
        <div class="quick-artist">${escHtml(s.artist || 'Unknown')}</div>
      </div>
      <div class="quick-play-dot" aria-hidden="true">${ICONS.play}</div>
    </button>`).join('');

  const recentShelfHtml = recentSongs.length
    ? `
      <div class="section-head">
        <h2 class="section-title">Jump Back In</h2>
        <button type="button" class="section-link" onclick="switchView('library')">See all ${state.allSongs.length}</button>
      </div>
      <div class="h-shelf">
        ${recentSongs.slice(0, 12).map(s => `
          <div class="grid-card" role="button" tabindex="0" onclick="playSongById('${s.id}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();playSongById('${s.id}');}">
            <div class="gc-cover-wrap">
              ${s.cover ? `<img class="gc-cover" src="${s.cover}" alt="" loading="lazy" decoding="async">` : `<div class="gc-cover-ph">${ICONS.musicNoteLg}</div>`}
              <span class="gc-play-overlay" aria-hidden="true">${ICONS.play}</span>
            </div>
            <div class="gc-name">${escHtml(s.title)}</div>
            <div class="gc-sub">${escHtml(s.artist || 'Unknown')}</div>
          </div>`).join('')}
      </div>`
    : '';

  const featuredAlbums = (state.library.albums || []).slice(0, 12);
  const albumShelfHtml = featuredAlbums.length
    ? `
      <div class="section-head">
        <h2 class="section-title">Featured Albums</h2>
        <button type="button" class="section-link" onclick="switchView('albums')">Browse all ${state.library.albums.length}</button>
      </div>
      <div class="h-shelf">
        ${featuredAlbums.map(a => renderAlbumCard(a)).join('')}
      </div>`
    : '';

  const genresHtml = (state.library.genres || []).length
    ? `
      <div class="section-head">
        <h2 class="section-title">Quick Mixes by Genre</h2>
      </div>
      <div class="genre-pills">
        ${state.library.genres.map(g => `
          <button type="button" class="genre-card" onclick="playGenreMix('${escAttr(g.name)}')">
            <div class="genre-name">${escHtml(g.name)}</div>
            <div class="genre-count">${g.count} tracks &bull; Tap to shuffle</div>
          </button>`).join('')}
      </div>`
    : '';

  view.innerHTML = `
    <div class="home-header">
      <div>
        <h1 class="home-greeting">${getGreeting()}</h1>
        <div class="home-sub">${state.allSongs.length} tracks &bull; ${state.library.albums.length} albums &bull; ${state.library.artists.length} artists</div>
      </div>
      <div class="hero-actions" style="margin-top:0">
        <button type="button" class="btn-play-all" onclick="shuffleAllSongs()">
          ${ICONS.play}
          <span>Quick Shuffle</span>
        </button>
      </div>
    </div>

    <div class="quick-grid">${quickCardsHtml}</div>
    ${recentShelfHtml}
    ${albumShelfHtml}
    ${genresHtml}`;
}

function playGenreMix(genre) {
  const list = state.allSongs.filter(s => (s.genre || '').trim() === genre);
  if (!list.length) return;
  const shuffled = [...list].sort(() => Math.random() - 0.5);
  state.shuffle = true;
  syncShuffleButtons();
  playSong(shuffled[0], shuffled.map(s => s.id));
  showToast(`Playing ${genre} mix`);
}

// ═══ 8. SONG ROW & ALBUM/ARTIST GRIDS ═══
function renderSongRow(s, i) {
  const isLiked = state.liked.has(s.id);
  const isPlaying = state.current?.id === s.id;
  const isPaused = isPlaying && !state.playing;
  const rowClasses = `song-row${isPlaying ? ' playing' : ''}${isPaused ? ' paused' : ''}`;

  return `
    <div
      class="${rowClasses}"
      role="listitem"
      tabindex="0"
      data-id="${s.id}"
      onclick="handleSongClick(event, '${s.id}')"
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();playSongById('${s.id}');}"
      oncontextmenu="openCtx(event,'${s.id}')"
    >
      <div class="sr-num" aria-hidden="true">
        <span class="sr-num-text">${i + 1}</span>
        <span class="sr-hover-play">${ICONS.play}</span>
        <div class="sr-bars"><div class="sr-bar"></div><div class="sr-bar"></div><div class="sr-bar"></div></div>
      </div>
      <div class="sr-cover">
        ${s.cover ? `<img src="${s.cover}" alt="" loading="lazy" decoding="async">` : `<div class="cover-ph">${ICONS.musicNote}</div>`}
      </div>
      <div class="sr-info">
        <div class="sr-title">${escHtml(s.title)}</div>
        <div class="sr-artist">
          <button type="button" class="sr-inline-link" onclick="event.stopPropagation();goToArtist('${escAttr(s.artist)}')">${escHtml(s.artist || 'Unknown')}</button>
        </div>
      </div>
      <div class="sr-album">
        <button type="button" class="sr-inline-link" onclick="event.stopPropagation();goToAlbum('${escAttr(s.album)}')">${escHtml(s.album || '—')}</button>
      </div>
      <div class="sr-actions">
        <span class="sr-dur">${fmtTime(s.duration)}</span>
        <button type="button" class="like-btn${isLiked ? ' liked' : ''}" data-id="${s.id}" onclick="event.stopPropagation();toggleLike('${s.id}')" title="Like song" aria-label="Like ${escHtml(s.title)}" aria-pressed="${isLiked}">
          ${isLiked ? ICONS.heartFilled : ICONS.heart}
        </button>
        <button type="button" class="more-btn" onclick="event.stopPropagation();openCtx(event,'${s.id}')" title="More options" aria-label="More options for ${escHtml(s.title)}">
          ${ICONS.more}
        </button>
      </div>
    </div>`;
}

function renderAlbumCard(a) {
  return `
    <div class="grid-card" role="button" tabindex="0" onclick="goToAlbum('${escAttr(a.name)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();goToAlbum('${escAttr(a.name)}');}">
      <div class="gc-cover-wrap">
        ${a.cover ? `<img class="gc-cover" src="${a.cover}" alt="" loading="lazy" decoding="async">` : `<div class="gc-cover-ph">${ICONS.disc}</div>`}
        <button type="button" class="gc-play-overlay" onclick="event.stopPropagation();playFirstFromAlbum('${escAttr(a.name)}')" title="Play album" aria-label="Play ${escHtml(a.name)}">
          ${ICONS.play}
        </button>
      </div>
      <div class="gc-name">${escHtml(a.name)}</div>
      <div class="gc-sub">${escHtml(a.artist || '')}${a.year ? ' • ' + a.year : ''}</div>
    </div>`;
}

function renderAlbums() {
  const albums = state.library?.albums || buildAlbums();
  const view = document.getElementById('view');
  if (!view) return;

  view.innerHTML = `
    <div class="home-header">
      <div>
        <h1 class="home-greeting">Albums</h1>
        <div class="home-sub">${albums.length} albums in your vault</div>
      </div>
    </div>
    <div class="grid-view">${albums.map(renderAlbumCard).join('')}</div>`;
}

function renderArtists() {
  const artists = state.library?.artists || buildArtists();
  const view = document.getElementById('view');
  if (!view) return;

  const cards = artists.map(a => `
    <div class="grid-card" role="button" tabindex="0" onclick="goToArtist('${escAttr(a.name)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();goToArtist('${escAttr(a.name)}');}">
      <div class="gc-cover-wrap round">
        ${a.cover ? `<img class="gc-cover" src="${a.cover}" alt="" loading="lazy" decoding="async">` : `<div class="gc-cover-ph">${ICONS.mic}</div>`}
        <button type="button" class="gc-play-overlay" onclick="event.stopPropagation();playFirstFromArtist('${escAttr(a.name)}')" title="Play artist" aria-label="Play ${escHtml(a.name)}">
          ${ICONS.play}
        </button>
      </div>
      <div class="gc-name" style="text-align:center">${escHtml(a.name)}</div>
      <div class="gc-sub" style="text-align:center">${a.count} ${a.count === 1 ? 'track' : 'tracks'}</div>
    </div>`).join('');

  view.innerHTML = `
    <div class="home-header">
      <div>
        <h1 class="home-greeting">Artists</h1>
        <div class="home-sub">${artists.length} artists in your vault</div>
      </div>
    </div>
    <div class="grid-view">${cards}</div>`;
}

function goToAlbum(album) {
  if (!album) return;
  state.view = 'album-detail';
  state.currentAlbum = album;
  state.songs = state.allSongs.filter(s => s.album === album);
  document.querySelectorAll('.nav-item, .mob-nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById('sortPills')?.classList.remove('hidden');
  renderView();
  document.getElementById('view')?.scrollTo({ top: 0 });
}

function goToArtist(artist) {
  if (!artist) return;
  state.view = 'artist-detail';
  state.currentArtist = artist;
  state.songs = state.allSongs.filter(s => s.artist === artist);
  document.querySelectorAll('.nav-item, .mob-nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById('sortPills')?.classList.remove('hidden');
  renderView();
  document.getElementById('view')?.scrollTo({ top: 0 });
}

function playFirstFromAlbum(name) {
  const albumSongs = state.allSongs.filter(s => s.album === name);
  if (albumSongs.length > 0) playSong(albumSongs[0], albumSongs.map(s => s.id));
}

function playFirstFromArtist(name) {
  const artistSongs = state.allSongs.filter(s => s.artist === name);
  if (artistSongs.length > 0) playSong(artistSongs[0], artistSongs.map(s => s.id));
}

// ═══ 9. PLAYBACK CONTROLS ═══
function handleSongClick(e, songId) {
  if (e.target.closest('button, a')) return;
  playSongById(songId);
}

function playSongById(songId) {
  const song = getSongById(songId);
  if (song) playSong(song, state.currentViewQueue?.length ? state.currentViewQueue : [songId]);
}

function recordRecent(songId) {
  state.recent = [songId, ...state.recent.filter(id => id !== songId)].slice(0, 20);
  localStorage.setItem(STORAGE_KEYS.recent, JSON.stringify(state.recent));
}

function playSong(song, queueList) {
  if (!song) return;
  state.current = song;
  recordRecent(song.id);

  if (queueList && queueList.length > 0) {
    state.queue = [...queueList];
    state.queuePos = state.queue.indexOf(song.id);
  } else if (!state.queue.includes(song.id)) {
    state.queue = [song.id];
    state.queuePos = 0;
  }

  audio.src = song.url;
  audio.play().catch(e => console.warn('Playback interrupted:', e));

  updatePlayerUI(song);
  updateNPOverlay(song);
  updateRowPlaying();
  updateMediaSession(song);
  if (queueOpen) renderQueuePanel();
  if (state.npSideTab === 'queue') renderNPSidePanel();
}

function playAllSongs() {
  if (state.currentViewQueue.length > 0) {
    const firstSong = getSongById(state.currentViewQueue[0]);
    if (firstSong) playSong(firstSong, state.currentViewQueue);
  }
}

function shuffleAllSongs() {
  const source = state.currentViewQueue.length ? state.currentViewQueue : state.allSongs.map(s => s.id);
  if (!source.length) return;
  state.shuffle = true;
  syncShuffleButtons();
  const shuffled = [...source].sort(() => Math.random() - 0.5);
  const firstSong = getSongById(shuffled[0]);
  if (firstSong) playSong(firstSong, shuffled);
  showToast('Shuffle playback started');
}

function togglePlay() {
  if (!state.current) {
    if (state.currentViewQueue.length > 0) {
      playSong(getSongById(state.currentViewQueue[0]), state.currentViewQueue);
    } else if (state.allSongs.length > 0) {
      playSong(state.allSongs[0], state.allSongs.map(s => s.id));
    }
    return;
  }
  if (audio.paused) audio.play().catch(console.warn);
  else audio.pause();
}

function prevSong() {
  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }
  const pos = getPrevPos();
  if (pos === -1) return;
  state.queuePos = pos;
  playSong(getSongById(state.queue[pos]));
}

function nextSong() {
  if (state.repeat === 'one') {
    audio.currentTime = 0;
    audio.play().catch(console.warn);
    return;
  }
  const pos = getNextPos();
  if (pos === -1) {
    audio.pause();
    return;
  }
  state.queuePos = pos;
  playSong(getSongById(state.queue[pos]));
}

function getNextPos() {
  if (!state.queue.length) return -1;
  if (state.shuffle) return Math.floor(Math.random() * state.queue.length);
  const next = state.queuePos + 1;
  if (next >= state.queue.length) return state.repeat === 'all' ? 0 : -1;
  return next;
}

function getPrevPos() {
  if (!state.queue.length) return -1;
  const prev = state.queuePos - 1;
  if (prev < 0) return state.repeat === 'all' ? state.queue.length - 1 : 0;
  return prev;
}

function seekRelative(secs) {
  audio.currentTime = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + secs));
}

function toggleShuffle() {
  state.shuffle = !state.shuffle;
  syncShuffleButtons();
  showToast(state.shuffle ? 'Shuffle enabled' : 'Shuffle disabled');
}

function syncShuffleButtons() {
  const btn = document.getElementById('shuffleBtn');
  const npBtn = document.getElementById('npShuffleBtn');
  if (btn) {
    btn.classList.toggle('active', state.shuffle);
    btn.setAttribute('aria-pressed', String(state.shuffle));
  }
  if (npBtn) npBtn.classList.toggle('active', state.shuffle);
}

function cycleRepeat() {
  const modes = ['off', 'all', 'one'];
  state.repeat = modes[(modes.indexOf(state.repeat) + 1) % modes.length];
  const active = state.repeat !== 'off';
  document.getElementById('repeatBtn')?.classList.toggle('active', active);
  document.getElementById('npRepeatBtn')?.classList.toggle('active', active);
  const label = state.repeat === 'one' ? 'Repeat: Single track' : (state.repeat === 'all' ? 'Repeat: All tracks' : 'Repeat: Off');
  showToast(label);
}

// ═══ 10. PLAYER UI UPDATES ═══
function updatePlayerUI(song) {
  if (!song) return;
  const title = document.getElementById('playerTitle');
  const artist = document.getElementById('playerArtist');
  const durTime = document.getElementById('durTime');
  const wrap = document.getElementById('playerCoverWrap');

  if (title) title.textContent = song.title;
  if (artist) artist.textContent = song.artist || 'Unknown';
  if (durTime) durTime.textContent = fmtTime(song.duration);

  if (wrap) {
    wrap.innerHTML = song.cover
      ? `<img src="${song.cover}" alt="" class="player-cover">`
      : ICONS.musicNote;
  }

  updateLikeUI(song.id);

  const lyricsContent = document.getElementById('lyricsContent');
  if (lyricsContent) {
    lyricsContent.innerHTML = song.lyrics
      ? `<div class="lyrics-text">${escHtml(song.lyrics)}</div>`
      : `<div class="no-lyrics">No lyrics found for this track.</div>`;
  }

  const dTitle = document.getElementById('detailsTitle');
  const dArtist = document.getElementById('detailsArtist');
  const dAlbum = document.getElementById('detailsAlbum');
  const dYear = document.getElementById('detailsYear');
  const dGenre = document.getElementById('detailsGenre');
  const dDur = document.getElementById('detailsDuration');
  const dTrack = document.getElementById('detailsTrack');
  const dCoverWrap = document.getElementById('detailsCoverWrap');

  if (dTitle) dTitle.textContent = song.title;
  if (dArtist) dArtist.textContent = song.artist || '—';
  if (dAlbum) dAlbum.textContent = song.album || '—';
  if (dYear) dYear.textContent = song.year || '—';
  if (dGenre) dGenre.textContent = song.genre || '—';
  if (dDur) dDur.textContent = fmtTime(song.duration);
  if (dTrack) dTrack.textContent = song.track || '—';

  if (dCoverWrap) {
    dCoverWrap.innerHTML = song.cover
      ? `<img class="details-cover-img" src="${song.cover}" alt="">`
      : `<div class="details-cover-ph">${ICONS.musicNoteLg}</div>`;
  }
}

function updatePlayBtn() {
  const shapes = state.playing
    ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'
    : '<polygon points="7,4 20,12 7,20"/>';
  const icon = document.getElementById('playIcon');
  const npIcon = document.getElementById('npPlayIcon');
  if (icon) icon.innerHTML = shapes;
  if (npIcon) npIcon.innerHTML = shapes;
}

function updateRowPlaying() {
  document.querySelectorAll('.song-row').forEach(r => {
    const isCurrent = state.current && r.dataset.id === state.current.id;
    r.classList.toggle('playing', !!isCurrent);
    r.classList.toggle('paused', !!(isCurrent && !state.playing));
  });
}

function updateLikeUI(id) {
  if (!id) return;
  const isLiked = state.liked.has(id);

  const playerLike = document.getElementById('playerLike');
  if (playerLike) {
    playerLike.classList.toggle('liked', isLiked);
    playerLike.setAttribute('aria-pressed', String(isLiked));
    playerLike.innerHTML = isLiked ? ICONS.heartFilled : ICONS.heart;
  }

  const npLike = document.getElementById('npLikeBtn');
  if (npLike) {
    npLike.classList.toggle('liked', isLiked);
    npLike.setAttribute('aria-pressed', String(isLiked));
    npLike.innerHTML = isLiked ? ICONS.heartFilled : ICONS.heart;
  }

  document.querySelectorAll(`.like-btn[data-id="${id}"]`).forEach(btn => {
    btn.classList.toggle('liked', isLiked);
    btn.setAttribute('aria-pressed', String(isLiked));
    btn.innerHTML = isLiked ? ICONS.heartFilled : ICONS.heart;
  });
}

function toggleLike(id) {
  if (!id) return;
  if (state.liked.has(id)) {
    state.liked.delete(id);
    showToast('Removed from Liked Songs');
  } else {
    state.liked.add(id);
    showToast('Saved to Liked Songs');
  }
  localStorage.setItem(STORAGE_KEYS.liked, JSON.stringify([...state.liked]));
  updateLikeUI(id);
  if (state.view === 'liked') renderView();
}

// ═══ 11. NOW PLAYING OVERLAY ═══
let npOpen = false;
let npOpener = null;

function openNowPlaying() {
  if (!state.current) return;
  npOpener = document.activeElement;
  npOpen = true;
  const overlay = document.getElementById('nowPlayingOverlay');
  if (overlay) {
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    setTimeout(() => document.getElementById('npCloseBtn')?.focus(), 80);
  }
}

function closeNowPlaying() {
  npOpen = false;
  const overlay = document.getElementById('nowPlayingOverlay');
  if (overlay) {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
  }
  if (npOpener && typeof npOpener.focus === 'function') {
    npOpener.focus();
  }
}

function updateNPOverlay(song) {
  if (!song) return;
  const bg = document.getElementById('npBg');
  if (bg) bg.style.backgroundImage = song.cover ? `url('${song.cover}')` : 'none';

  const artWrap = document.getElementById('npArtWrap');
  if (artWrap) {
    artWrap.innerHTML = song.cover
      ? `<img id="npArt" src="${song.cover}" alt="${escHtml(song.title)} cover">`
      : `<div id="npArtPh">${ICONS.musicNoteLg}</div>`;
  }

  const title = document.getElementById('npTitle');
  const artist = document.getElementById('npArtist');
  const album = document.getElementById('npAlbum');
  const durTime = document.getElementById('npDurTime');

  if (title) title.textContent = song.title;
  if (artist) artist.textContent = song.artist || 'Unknown';
  if (album) album.innerHTML = song.album ? `${ICONS.discSm} <span>${escHtml(song.album)}</span>` : '';
  if (durTime) durTime.textContent = fmtTime(song.duration);

  renderNPSidePanel();
  updateNPPlayState();
}

function updateNPPlayState() {
  document.getElementById('npEqBars')?.classList.toggle('np-eq-paused', !state.playing);
  syncShuffleButtons();
}

function toggleNPSideTab(tab) {
  state.npSideTab = state.npSideTab === tab ? null : tab;
  const panel = document.getElementById('npSidePanel');
  const lyricsBtn = document.getElementById('npLyricsToggle');
  const queueBtn = document.getElementById('npQueueToggle');

  if (panel) panel.classList.toggle('visible', !!state.npSideTab);
  if (lyricsBtn) lyricsBtn.classList.toggle('active', state.npSideTab === 'lyrics');
  if (queueBtn) queueBtn.classList.toggle('active', state.npSideTab === 'queue');

  renderNPSidePanel();
}

function renderNPSidePanel() {
  const heading = document.getElementById('npSideHeading');
  const content = document.getElementById('npSideContent');
  if (!heading || !content) return;

  if (state.npSideTab === 'queue') {
    heading.textContent = 'Up Next';
    const nextIds = state.queue.slice(Math.max(0, state.queuePos + 1), state.queuePos + 25);
    if (!nextIds.length) {
      content.innerHTML = '<div style="opacity:0.65;font-size:13px">End of queue</div>';
      return;
    }
    content.innerHTML = nextIds.map((id, offset) => {
      const s = getSongById(id);
      if (!s) return '';
      const qIndex = state.queuePos + 1 + offset;
      return `
        <div class="queue-item" onclick="jumpToQueueIndex(${qIndex})">
          ${s.cover ? `<img src="${s.cover}" alt="" loading="lazy">` : `<div class="cover-ph" style="width:40px;height:40px">${ICONS.musicNote}</div>`}
          <div class="queue-meta">
            <div class="queue-title">${escHtml(s.title)}</div>
            <div class="queue-artist">${escHtml(s.artist || 'Unknown')}</div>
          </div>
        </div>`;
    }).join('');
    return;
  }

  heading.textContent = 'Lyrics';
  content.innerHTML = state.current?.lyrics
    ? escHtml(state.current.lyrics)
    : '<span style="opacity:0.65;font-size:13px">No lyrics available for this track.</span>';
}

function initNowPlayingSwipe() {
  const topBar = document.getElementById('npTopBar');
  if (!topBar) return;
  let startY = 0;
  topBar.addEventListener('touchstart', (e) => {
    startY = e.touches[0].clientY;
  }, { passive: true });
  topBar.addEventListener('touchend', (e) => {
    const dy = e.changedTouches[0].clientY - startY;
    if (dy > 55) closeNowPlaying();
  }, { passive: true });
}

// ═══ 12. SCRUBBING & VOLUME ═══
let isScrubbing = false;

function initScrubbing() {
  setupScrubBar('progressBar');
  setupScrubBar('npProgressBar');
}

function setupScrubBar(barId) {
  const bar = document.getElementById(barId);
  if (!bar) return;

  const seek = (e) => {
    if (!audio.duration) return;
    const rect = bar.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    audio.currentTime = pct * audio.duration;
    syncProgressUI(pct * 100, audio.currentTime);
  };

  bar.addEventListener('mousedown', (e) => {
    isScrubbing = true;
    seek(e);
    const onMove = (ev) => { if (isScrubbing) seek(ev); };
    const onUp = () => {
      isScrubbing = false;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });

  bar.addEventListener('touchstart', (e) => {
    isScrubbing = true;
    seek(e);
    const onTouchMove = (ev) => { if (isScrubbing) seek(ev); };
    const onTouchEnd = () => {
      isScrubbing = false;
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
    };
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd);
  }, { passive: true });

  bar.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); seekRelative(5); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); seekRelative(-5); }
  });
}

function initVolumeScrubbing() {
  setupVolBar('volBar');
  setupVolBar('npVolBar');
}

function setupVolBar(barId) {
  const bar = document.getElementById(barId);
  if (!bar) return;

  const setVol = (e) => {
    const rect = bar.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    state.volume = pct;
    state.muted = pct === 0;
    audio.volume = state.volume;
    localStorage.setItem(STORAGE_KEYS.volume, String(state.volume));
    syncVolumeUI();
  };

  bar.addEventListener('mousedown', (e) => {
    setVol(e);
    const onMove = (ev) => setVol(ev);
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });

  bar.addEventListener('touchstart', (e) => {
    setVol(e);
    const onTouchMove = (ev) => setVol(ev);
    const onTouchEnd = () => {
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
    };
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd);
  }, { passive: true });
}

function toggleMute() {
  if (state.muted) {
    state.muted = false;
    state.volume = state.prevVolume || 0.85;
  } else {
    state.prevVolume = state.volume || 0.85;
    state.muted = true;
    state.volume = 0;
  }
  audio.volume = state.volume;
  syncVolumeUI();
}

function syncVolumeUI() {
  const pct = Math.round(state.volume * 100);
  const pctStr = `${pct}%`;
  const fill = document.getElementById('volFill');
  const npFill = document.getElementById('npVolFill');
  const icon = document.getElementById('volIcon');
  const bar = document.getElementById('volBar');

  if (fill) fill.style.width = pctStr;
  if (npFill) npFill.style.width = pctStr;
  if (bar) bar.setAttribute('aria-valuenow', String(pct));
  if (icon) {
    icon.innerHTML = state.muted || state.volume === 0
      ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
      : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
  }
}

// ═══ 13. SIDEBAR & PLAYLISTS ═══
function toggleSidebar() {
  document.getElementById('sidebar')?.classList.toggle('open');
  document.getElementById('sidebarOverlay')?.classList.toggle('show');
}

function closeSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarOverlay')?.classList.remove('show');
}

function renderSidebar() {
  const container = document.getElementById('sidebarPlaylists');
  if (!container) return;
  if (!state.playlists.length) {
    container.innerHTML = '<div style="font-size:12px;color:var(--text3);padding:6px 12px">No playlists yet</div>';
    return;
  }

  container.innerHTML = state.playlists.map(pl => `
    <button type="button" class="pl-item${state.activePlaylist === pl.id ? ' active' : ''}" onclick="openPlaylist('${pl.id}')">
      <div class="pl-icon">${ICONS.listMusic}</div>
      <span class="pl-name">${escHtml(pl.name)}</span>
      <span class="pl-count">${pl.songIds.length}</span>
    </button>`).join('');
}

function openPlaylist(id) {
  state.view = 'playlist';
  state.activePlaylist = id;
  document.querySelectorAll('.nav-item, .mob-nav-item').forEach(b => b.classList.remove('active'));
  document.getElementById('sortPills')?.classList.remove('hidden');
  closeSidebar();
  renderView();
  renderSidebar();
}

function openNewPlaylist() {
  openModal('Create Playlist', 'Playlist name…', name => {
    if (!name || !name.trim()) return;
    const pl = { id: Date.now().toString(), name: name.trim(), songIds: [] };
    state.playlists.push(pl);
    savePlaylists();
    renderSidebar();
    showToast(`Playlist "${pl.name}" created`);
    openPlaylist(pl.id);
  });
}

function deletePlaylist(id) {
  state.playlists = state.playlists.filter(p => p.id !== id);
  savePlaylists();
  state.activePlaylist = null;
  switchView('home');
  renderSidebar();
  showToast('Playlist deleted');
}

function addToPlaylist(songId) {
  if (!state.playlists.length) {
    showToast('Create a playlist first');
    openNewPlaylist();
    return;
  }
  if (state.playlists.length === 1) {
    const pl = state.playlists[0];
    if (!pl.songIds.includes(songId)) {
      pl.songIds.push(songId);
      savePlaylists();
      renderSidebar();
    }
    showToast(`Added to "${pl.name}"`);
    return;
  }
  openModal(
    'Add to Playlist',
    'Enter playlist number…',
    input => {
      const idx = parseInt(input, 10) - 1;
      if (isNaN(idx) || !state.playlists[idx]) return;
      const pl = state.playlists[idx];
      if (!pl.songIds.includes(songId)) {
        pl.songIds.push(songId);
        savePlaylists();
        renderSidebar();
      }
      showToast(`Added to "${pl.name}"`);
    },
    'Confirm',
    state.playlists.map((p, i) => `${i + 1}. ${p.name}`).join('\n')
  );
}

function savePlaylists() {
  localStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(state.playlists));
}

// ═══ 14. SEARCH & SORT ═══
let searchTimer = null;

function onSearch(q) {
  clearTimeout(searchTimer);
  updateSearchClearBtn();

  searchTimer = setTimeout(() => {
    state.search = q.trim().toLowerCase();
    if (state.search && !['library', 'album-detail', 'artist-detail'].includes(state.view)) {
      state.view = 'library';
      document.querySelectorAll('.nav-item, .mob-nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === 'library'));
      document.getElementById('sortPills')?.classList.remove('hidden');
    }
    applyFilter();
    renderView();
  }, 180);
}

function clearSearch() {
  const input = document.getElementById('searchInput');
  if (input) {
    input.value = '';
    onSearch('');
    input.focus();
  }
}

function updateSearchClearBtn() {
  const input = document.getElementById('searchInput');
  const btn = document.getElementById('searchClearBtn');
  if (input && btn) btn.classList.toggle('visible', input.value.length > 0);
}

function applyFilter() {
  let list = state.allSongs;
  if (state.search) {
    list = list.filter(s =>
      s.title.toLowerCase().includes(state.search) ||
      (s.artist || '').toLowerCase().includes(state.search) ||
      (s.album || '').toLowerCase().includes(state.search)
    );
  }
  state.songs = list;
  applySort();
}

function setSort(key, el) {
  state.sort = key;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  applySort();
  renderView();
}

function applySort() {
  state.songs.sort((a, b) => {
    if (state.sort === 'duration') return (a.duration || 0) - (b.duration || 0);
    return (a[state.sort] || '').localeCompare(b[state.sort] || '');
  });
}

// ═══ 15. SIDE DRAWERS (QUEUE, LYRICS, DETAILS) & CONTEXT MENU ═══
let queueOpen = false;
let lyricsOpen = false;
let detailsOpen = false;

function closeAllDrawers(except = null) {
  if (except !== 'queue') {
    queueOpen = false;
    setDrawerState('queuePanel', 'queueBtn', false);
  }
  if (except !== 'lyrics') {
    lyricsOpen = false;
    setDrawerState('lyricsPanel', 'lyricsBtn', false);
  }
  if (except !== 'details') {
    detailsOpen = false;
    setDrawerState('detailsPanel', 'detailsBtn', false);
  }
}

function setDrawerState(panelId, btnId, isOpen) {
  const panel = document.getElementById(panelId);
  const btn = document.getElementById(btnId);
  if (panel) {
    panel.classList.toggle('open', isOpen);
    panel.setAttribute('aria-hidden', String(!isOpen));
  }
  if (btn) {
    btn.classList.toggle('active', isOpen);
    btn.setAttribute('aria-expanded', String(isOpen));
  }
}

function toggleQueue() {
  queueOpen = !queueOpen;
  closeAllDrawers('queue');
  setDrawerState('queuePanel', 'queueBtn', queueOpen);
  if (queueOpen) renderQueuePanel();
}

function toggleLyrics() {
  lyricsOpen = !lyricsOpen;
  closeAllDrawers('lyrics');
  setDrawerState('lyricsPanel', 'lyricsBtn', lyricsOpen);
}

function toggleDetails() {
  detailsOpen = !detailsOpen;
  closeAllDrawers('details');
  setDrawerState('detailsPanel', 'detailsBtn', detailsOpen);
}

function renderQueuePanel() {
  const el = document.getElementById('queueContent');
  if (!el) return;

  const currentHtml = state.current
    ? `
      <div class="queue-section-label">Now Playing</div>
      <div class="queue-item current">
        ${state.current.cover ? `<img src="${state.current.cover}" alt="">` : `<div class="cover-ph" style="width:40px;height:40px">${ICONS.musicNote}</div>`}
        <div class="queue-meta">
          <div class="queue-title">${escHtml(state.current.title)}</div>
          <div class="queue-artist">${escHtml(state.current.artist || 'Unknown')}</div>
        </div>
      </div>`
    : '';

  const upcomingIds = state.queue.slice(Math.max(0, state.queuePos + 1), state.queuePos + 40);
  const upcomingHtml = upcomingIds.length
    ? upcomingIds.map((id, idx) => {
        const s = getSongById(id);
        if (!s) return '';
        const qIndex = state.queuePos + 1 + idx;
        return `
          <div class="queue-item" onclick="jumpToQueueIndex(${qIndex})">
            ${s.cover ? `<img src="${s.cover}" alt="" loading="lazy">` : `<div class="cover-ph" style="width:40px;height:40px">${ICONS.musicNote}</div>`}
            <div class="queue-meta">
              <div class="queue-title">${escHtml(s.title)}</div>
              <div class="queue-artist">${escHtml(s.artist || 'Unknown')}</div>
            </div>
            <button type="button" class="queue-rm-btn" onclick="event.stopPropagation();removeFromQueue(${qIndex})" title="Remove from queue" aria-label="Remove ${escHtml(s.title)} from queue">${ICONS.close}</button>
          </div>`;
      }).join('')
    : '<div style="font-size:13px;color:var(--text3);padding:8px 0">Queue is empty. Play a song or album to build a queue.</div>';

  el.innerHTML = `${currentHtml}<div class="queue-section-label">Up Next</div>${upcomingHtml}`;
}

function jumpToQueueIndex(idx) {
  if (idx < 0 || idx >= state.queue.length) return;
  state.queuePos = idx;
  playSong(getSongById(state.queue[idx]));
}

function removeFromQueue(idx) {
  if (idx <= state.queuePos || idx >= state.queue.length) return;
  state.queue.splice(idx, 1);
  renderQueuePanel();
  if (state.npSideTab === 'queue') renderNPSidePanel();
}

let ctxSongId = null;

function openCtx(e, songId) {
  e.preventDefault();
  e.stopPropagation();
  ctxSongId = songId;
  const menu = document.getElementById('ctxMenu');
  if (!menu) return;

  const likeLabel = document.getElementById('ctxLikeLabel');
  if (likeLabel) {
    likeLabel.innerHTML = state.liked.has(ctxSongId)
      ? `${ICONS.heartFilled}<span>Unlike</span>`
      : `${ICONS.heart}<span>Like</span>`;
  }

  menu.classList.add('show');
  const x = Math.min(e.clientX || 120, window.innerWidth - 200);
  const y = Math.min(e.clientY || 120, window.innerHeight - 250);
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
}

function closeCtx() {
  document.getElementById('ctxMenu')?.classList.remove('show');
}

function ctxAction(action) {
  const song = getSongById(ctxSongId);
  closeCtx();
  if (!song) return;

  if (action === 'play') {
    playSong(song, state.currentViewQueue?.length ? state.currentViewQueue : [song.id]);
  } else if (action === 'next') {
    state.queue.splice(Math.max(0, state.queuePos + 1), 0, song.id);
    if (queueOpen) renderQueuePanel();
    showToast('Added to Play Next');
  } else if (action === 'like') {
    toggleLike(ctxSongId);
  } else if (action === 'addPl') {
    addToPlaylist(ctxSongId);
  } else if (action === 'goArtist') {
    goToArtist(song.artist);
  } else if (action === 'goAlbum') {
    goToAlbum(song.album);
  } else if (action === 'details') {
    playSong(song);
    if (!detailsOpen) toggleDetails();
  }
}

document.addEventListener('click', closeCtx);

// ═══ 16. ACCESSIBLE MODAL & TOAST ═══
let modalCallback = null;
let modalOpener = null;

function openModal(title, placeholder, callback, confirmLabel = 'Create', helperText = '') {
  modalOpener = document.activeElement;
  modalCallback = callback;

  const titleEl = document.getElementById('modalTitle');
  const helperEl = document.getElementById('modalHelper');
  const inputEl = document.getElementById('modalInput');
  const confirmEl = document.getElementById('modalConfirmBtn');
  const modalEl = document.getElementById('modal');

  if (titleEl) titleEl.textContent = title;
  if (helperEl) {
    helperEl.textContent = helperText;
    helperEl.style.display = helperText ? 'block' : 'none';
  }
  if (confirmEl) confirmEl.textContent = confirmLabel;
  if (inputEl) {
    inputEl.placeholder = placeholder;
    inputEl.value = '';
  }
  if (modalEl) {
    modalEl.classList.add('show');
    modalEl.setAttribute('aria-hidden', 'false');
  }
  setTimeout(() => inputEl?.focus(), 60);
}

function confirmModal() {
  const val = document.getElementById('modalInput')?.value;
  closeModal();
  if (modalCallback) modalCallback(val);
}

function closeModal() {
  const modalEl = document.getElementById('modal');
  if (!modalEl?.classList.contains('show')) return;
  modalEl.classList.remove('show');
  modalEl.setAttribute('aria-hidden', 'true');
  if (modalOpener && typeof modalOpener.focus === 'function') modalOpener.focus();
}

document.getElementById('modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'modal') closeModal();
});

document.getElementById('modal')?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeModal(); return; }
  if (e.key !== 'Tab') return;
  const focusables = [...e.currentTarget.querySelectorAll('input, button')].filter(el => !el.disabled);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

document.getElementById('modalInput')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') confirmModal();
});

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// ═══ 17. KEYBOARD SHORTCUTS ═══
document.addEventListener('keydown', (e) => {
  if (document.body.classList.contains('vault-locked')) return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    if (e.key === 'Escape') e.target.blur();
    return;
  }

  if (e.key === 'Escape') {
    if (document.getElementById('modal')?.classList.contains('show')) { closeModal(); return; }
    if (npOpen) { closeNowPlaying(); return; }
    closeCtx();
    closeAllDrawers();
    closeSidebar();
    return;
  }

  if (e.key === '/') {
    e.preventDefault();
    document.getElementById('searchInput')?.focus();
  } else if (e.code === 'Space' && tag !== 'BUTTON' && e.target.getAttribute('role') !== 'button' && e.target.getAttribute('role') !== 'listitem') {
    e.preventDefault();
    togglePlay();
  } else if (e.key === 'ArrowRight' && e.target.getAttribute('role') !== 'slider') {
    seekRelative(10);
  } else if (e.key === 'ArrowLeft' && e.target.getAttribute('role') !== 'slider') {
    seekRelative(-10);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    state.volume = Math.min(1, state.volume + 0.05);
    state.muted = false;
    audio.volume = state.volume;
    syncVolumeUI();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    state.volume = Math.max(0, state.volume - 0.05);
    state.muted = state.volume === 0;
    audio.volume = state.volume;
    syncVolumeUI();
  } else if (e.key === 'n' || e.key === 'N') {
    nextSong();
  } else if (e.key === 'p' || e.key === 'P') {
    prevSong();
  } else if (e.key === 's' || e.key === 'S') {
    toggleShuffle();
  } else if (e.key === 'q' || e.key === 'Q') {
    toggleQueue();
  } else if (e.key === 'm' || e.key === 'M') {
    toggleMute();
  } else if ((e.key === 'l' || e.key === 'L') && state.current) {
    toggleLike(state.current.id);
  }
});

// ═══ 18. MEDIA SESSION API ═══
function updateMediaSession(song) {
  if (!('mediaSession' in navigator) || !song) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: song.title,
    artist: song.artist || 'Unknown Artist',
    album: song.album || 'UA Music',
    artwork: song.cover ? [
      { src: song.cover, sizes: '96x96', type: 'image/jpeg' },
      { src: song.cover, sizes: '256x256', type: 'image/jpeg' },
      { src: song.cover, sizes: '512x512', type: 'image/jpeg' }
    ] : []
  });
  navigator.mediaSession.setActionHandler('play', () => togglePlay());
  navigator.mediaSession.setActionHandler('pause', () => togglePlay());
  navigator.mediaSession.setActionHandler('previoustrack', () => prevSong());
  navigator.mediaSession.setActionHandler('nexttrack', () => nextSong());
  navigator.mediaSession.setActionHandler('seekto', (details) => {
    if (details.seekTime !== undefined) audio.currentTime = details.seekTime;
  });
}

function updateMediaSessionState() {
  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = state.playing ? 'playing' : 'paused';
  }
}

// ═══ 19. UTILITIES & BOOT ═══
function fmtTime(secs) {
  if (!secs || isNaN(secs)) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function escHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function escAttr(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
