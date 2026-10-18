/**
 * ═══════════════════════════════════════════════════════════════
 * UA MUSIC — HIGH-PERFORMANCE AUDIO PLAYER CORE (app.js)
 * Clean Architecture • Native Rendering • Media Session • Full Responsiveness
 * ═══════════════════════════════════════════════════════════════
 */

// ═══ 1. ICONS ═══
const ICONS = {
  musicNote: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><path d="M9 18V5l12-3v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="15" r="3"/></svg>`,
  disc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="32" height="32"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="32" height="32"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>`,
  heartFilled: `<svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>`,
  more: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><polygon points="6,3 20,12 6,21"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="14" height="14"><polyline points="15 18 9 12 15 6"/></svg>`,
  volHigh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  volMute: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
};

// ═══ 2. STATE & CONFIGURATION ═══
const state = {
  library: null,
  allSongs: [],
  songs: [],
  current: null,
  queue: [],
  queuePos: -1,
  playing: false,
  shuffle: false,
  repeat: 'off', // 'off' | 'all' | 'one'
  volume: parseFloat(localStorage.getItem('ua_volume') || '0.85'),
  muted: false,
  prevVolume: 0.85,
  view: 'library', // 'library' | 'albums' | 'artists' | 'liked' | 'playlist' | 'album-detail' | 'artist-detail'
  sort: 'title',
  search: '',
  liked: new Set(JSON.parse(localStorage.getItem('liked') || '[]')),
  playlists: JSON.parse(localStorage.getItem('playlists') || '[]'),
  activePlaylist: null,
  currentAlbum: null,
  currentArtist: null,
  npLyricsVisible: false,
  currentViewQueue: []
};

// O(1) Fast Song Index Map
const songIndex = new Map();
function buildSongIndex() {
  songIndex.clear();
  state.allSongs.forEach(s => songIndex.set(s.id, s));
}
function getSongById(id) {
  return songIndex.get(id) || null;
}

// ═══ 3. AUDIO ENGINE ═══
const audio = new Audio();
audio.preload = 'metadata';
audio.volume = state.volume;

audio.addEventListener('timeupdate', () => {
  if (!audio.duration || isScrubbing) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  
  // Bar player
  const fill = document.getElementById('progressFill');
  const thumb = document.getElementById('progressThumb');
  const curTime = document.getElementById('curTime');
  if (fill) fill.style.width = pct + '%';
  if (thumb) thumb.style.left = pct + '%';
  if (curTime) curTime.textContent = fmtTime(audio.currentTime);

  // Now Playing overlay
  const npFill = document.getElementById('npProgressFill');
  const npThumb = document.getElementById('npProgressThumb');
  const npCurTime = document.getElementById('npCurTime');
  if (npFill) npFill.style.width = pct + '%';
  if (npThumb) npThumb.style.left = pct + '%';
  if (npCurTime) npCurTime.textContent = fmtTime(audio.currentTime);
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
    audio.play();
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

audio.addEventListener('error', (e) => {
  console.error('Audio element error:', e);
  showToast('Playback error: Could not load song file');
});

// ═══ 4. INITIALIZATION ═══
async function init() {
  showSkeletonLoading();

  try {
    const res = await fetch('library.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.allSongs = Array.isArray(data) ? data : (data.songs || []);
    buildSongIndex();
    state.library = {
      songs: state.allSongs,
      albums: buildAlbums(),
      artists: buildArtists()
    };
    state.songs = [...state.allSongs];
    applySort();
    renderView();
    renderSidebar();
    showToast(`${state.allSongs.length} songs ready`);
  } catch (e) {
    console.error('Failed to load library.json:', e);
    const view = document.getElementById('view');
    if (view) {
      view.innerHTML = `
        <div id="emptyState">
          <div class="empty-icon">⚠️</div>
          <div class="empty-title">Could not load library</div>
          <div class="empty-sub">${escHtml(e.message)}<br><br>Make sure library.json exists and is reachable.</div>
        </div>`;
    }
  }

  initScrubbing();
  initVolumeScrubbing();
}

function showSkeletonLoading() {
  const view = document.getElementById('view');
  if (!view) return;
  const skeletonRows = Array(12).fill('').map(() => `
    <tr class="song-row">
      <td class="sr-num"><div class="skeleton" style="width:16px;height:14px;margin:auto"></div></td>
      <td class="sr-cover"><div class="skeleton" style="width:40px;height:40px;border-radius:6px"></div></td>
      <td class="sr-info">
        <div class="skeleton" style="width:60%;height:14px;margin-bottom:6px"></div>
        <div class="skeleton" style="width:35%;height:11px"></div>
      </td>
      <td class="sr-album"><div class="skeleton" style="width:50%;height:13px"></div></td>
      <td class="sr-actions"><div class="skeleton" style="width:36px;height:13px;margin-left:auto"></div></td>
    </tr>`).join('');

  view.innerHTML = `
    <div class="view-hero">
      <div class="hero-badge">Loading Library</div>
      <div class="hero-title-row">
        <h1 class="hero-title">UA Music</h1>
      </div>
    </div>
    <table class="song-table">
      <thead>
        <tr>
          <th style="width:40px">#</th>
          <th style="width:48px"></th>
          <th>Title</th>
          <th style="width:28%">Album</th>
          <th style="width:100px;text-align:right">Duration</th>
        </tr>
      </thead>
      <tbody>${skeletonRows}</tbody>
    </table>`;
}

function buildAlbums() {
  const map = new Map();
  state.allSongs.forEach(s => {
    if (!s.album) return;
    if (!map.has(s.album)) {
      map.set(s.album, {
        name: s.album,
        artist: s.artist,
        year: s.year,
        cover: s.cover
      });
    }
  });
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function buildArtists() {
  const set = new Set();
  state.allSongs.forEach(s => {
    if (s.artist) set.add(s.artist);
  });
  return [...set].sort((a, b) => a.localeCompare(b));
}

// ═══ 5. VIEW RENDERING ═══
function switchView(viewName, el) {
  state.view = viewName;
  state.activePlaylist = null;
  state.search = '';
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.value = '';
  updateSearchClearBtn();

  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  if (el) {
    el.classList.add('active');
  } else {
    const match = document.querySelector(`.nav-item[data-view="${viewName}"]`);
    if (match) match.classList.add('active');
  }

  // Close mobile sidebar on navigation
  closeSidebar();

  applyFilter();
  renderView();
}

function renderView() {
  const view = document.getElementById('view');
  if (!view || !state.library) return;

  if (state.view === 'albums') {
    renderAlbums();
    return;
  }
  if (state.view === 'artists') {
    renderArtists();
    return;
  }

  let songs = [], heading = '', badge = 'Curated Library';

  if (state.view === 'liked') {
    songs = state.allSongs.filter(s => state.liked.has(s.id));
    heading = 'Liked Songs';
    badge = 'Favorites';
  } else if (state.view === 'playlist') {
    const pl = state.playlists.find(p => p.id === state.activePlaylist);
    songs = pl ? pl.songIds.map(id => getSongById(id)).filter(Boolean) : [];
    heading = pl ? pl.name : 'Playlist';
    badge = 'Custom Playlist';
  } else if (state.view === 'album-detail') {
    songs = state.songs;
    heading = state.currentAlbum || 'Album';
    badge = 'Album';
  } else if (state.view === 'artist-detail') {
    songs = state.songs;
    heading = state.currentArtist || 'Artist';
    badge = 'Artist';
  } else {
    songs = state.songs;
    heading = state.search ? `Results for "${state.search}"` : 'All Songs';
    badge = state.search ? 'Search' : 'Curated Library';
  }

  const backBtn = ['album-detail', 'artist-detail'].includes(state.view)
    ? `<button class="back-btn" onclick="switchView('${state.view === 'album-detail' ? 'albums' : 'artists'}',null)">${ICONS.back} Back</button>`
    : '';

  if (songs.length === 0) {
    view.innerHTML = `
      <div class="view-hero">
        ${backBtn}
        <div class="hero-badge">${badge}</div>
        <h1 class="hero-title">${escHtml(heading)}</h1>
        <div class="hero-meta">0 songs found</div>
      </div>
      <div id="emptyState" style="height:35vh">
        <div class="empty-icon">🔍</div>
        <div class="empty-title">No songs found</div>
        <div class="empty-sub">Try searching for a different title, artist, or album.</div>
      </div>`;
    return;
  }

  // Cache current view queue
  state.currentViewQueue = songs.map(s => s.id);

  // Total duration calculation
  const totalSeconds = songs.reduce((acc, s) => acc + (s.duration || 0), 0);
  const totalHrs = Math.floor(totalSeconds / 3600);
  const totalMins = Math.floor((totalSeconds % 3600) / 60);
  const durationText = totalHrs > 0 ? `${totalHrs} hr ${totalMins} min` : `${totalMins} min`;

  const rows = songs.map((s, i) => renderSongRow(s, i)).join('');

  view.innerHTML = `
    <div class="view-hero">
      ${backBtn}
      <div class="hero-badge">${badge}</div>
      <div class="hero-title-row">
        <h1 class="hero-title">${escHtml(heading)}</h1>
      </div>
      <div class="hero-meta">
        <span>${songs.length} tracks</span>
        <span>•</span>
        <span>${durationText}</span>
      </div>
      <div class="hero-actions">
        <button class="btn-play-all" onclick="playAllSongs()">
          ${ICONS.play} Play All
        </button>
        <button class="btn-shuffle-all" onclick="shuffleAllSongs()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M16 3h5v5"/><path d="m21 3-7 7"/><path d="M16 21h5v-5"/><path d="m21 21-7-7"/><path d="M4 4l4 4"/><path d="M4 20l4-4"/><path d="M4 12h4"/></svg>
          Shuffle
        </button>
        ${state.view === 'playlist' ? `<button class="btn-ghost" style="font-size:12px;padding:8px 14px;border-radius:20px" onclick="deletePlaylist('${state.activePlaylist}')">Delete playlist</button>` : ''}
      </div>
    </div>

    <div class="table-container">
      <table class="song-table">
        <thead>
          <tr>
            <th style="width:40px;text-align:center">#</th>
            <th style="width:48px"></th>
            <th>Title</th>
            <th style="width:28%">Album</th>
            <th style="width:100px;text-align:right">Duration</th>
          </tr>
        </thead>
        <tbody id="songTableBody">${rows}</tbody>
      </table>
    </div>`;

  updateRowPlaying();
}

function renderSongRow(s, i) {
  const isLiked = state.liked.has(s.id);
  const isPlaying = state.current?.id === s.id;
  const isPaused = isPlaying && !state.playing;
  const rowClasses = `song-row${isPlaying ? ' playing' : ''}${isPaused ? ' paused' : ''}`;

  return `
    <tr class="${rowClasses}" data-id="${s.id}" onclick="handleSongClick(event, '${s.id}')" oncontextmenu="openCtx(event,'${s.id}')">
      <td class="sr-num">
        <span class="sr-num-text">${i + 1}</span>
        <div class="sr-hover-play">${ICONS.play}</div>
        <div class="sr-bars">
          <div class="sr-bar"></div>
          <div class="sr-bar"></div>
          <div class="sr-bar"></div>
        </div>
      </td>
      <td class="sr-cover">
        ${s.cover ? `<img src="${s.cover}" alt="" loading="lazy" decoding="async">` : `<div class="cover-ph">${ICONS.musicNote}</div>`}
      </td>
      <td class="sr-info">
        <div class="sr-title">${escHtml(s.title)}</div>
        <div class="sr-artist"><a onclick="event.stopPropagation();goToArtist('${escAttr(s.artist)}')">${escHtml(s.artist || 'Unknown')}</a></div>
      </td>
      <td class="sr-album">
        <a onclick="event.stopPropagation();goToAlbum('${escAttr(s.album)}')">${escHtml(s.album || '—')}</a>
      </td>
      <td class="sr-actions">
        <span class="sr-dur">${fmtTime(s.duration)}</span>
        <button class="like-btn${isLiked ? ' liked' : ''}" data-id="${s.id}" onclick="event.stopPropagation();toggleLike('${s.id}')" title="Like song">
          ${isLiked ? ICONS.heartFilled : ICONS.heart}
        </button>
        <button class="more-btn" onclick="event.stopPropagation();openCtx(event,'${s.id}')" title="More options">
          ${ICONS.more}
        </button>
      </td>
    </tr>`;
}

// ═══ 6. ALBUM & ARTIST GRID ═══
function renderAlbums() {
  const albums = state.library?.albums || buildAlbums();
  const view = document.getElementById('view');
  if (!view) return;

  const cards = albums.map(a => `
    <div class="grid-card" onclick="goToAlbum('${escAttr(a.name)}')">
      <div class="gc-cover-wrap">
        ${a.cover ? `<img class="gc-cover" src="${a.cover}" alt="" loading="lazy" decoding="async">` : `<div class="gc-cover-ph">${ICONS.disc}</div>`}
        <div class="gc-play-overlay" onclick="event.stopPropagation();playFirstFromAlbum('${escAttr(a.name)}')" title="Play album">
          ${ICONS.play}
        </div>
      </div>
      <div class="gc-name">${escHtml(a.name)}</div>
      <div class="gc-sub">${escHtml(a.artist || '')}${a.year ? ' • ' + a.year : ''}</div>
    </div>`).join('');

  view.innerHTML = `
    <div class="view-hero">
      <div class="hero-badge">Collections</div>
      <div class="hero-title-row">
        <h1 class="hero-title">Albums</h1>
      </div>
      <div class="hero-meta">${albums.length} albums</div>
    </div>
    <div class="grid-view">${cards}</div>`;
}

function renderArtists() {
  const artists = buildArtists();
  const view = document.getElementById('view');
  if (!view) return;

  const cards = artists.map(name => {
    const song = state.allSongs.find(s => s.artist === name);
    return `
      <div class="grid-card" onclick="goToArtist('${escAttr(name)}')">
        <div class="gc-cover-wrap" style="border-radius:50%">
          ${song?.cover ? `<img class="gc-cover" src="${song.cover}" alt="" loading="lazy" decoding="async">` : `<div class="gc-cover-ph">${ICONS.mic}</div>`}
          <div class="gc-play-overlay" onclick="event.stopPropagation();playFirstFromArtist('${escAttr(name)}')" title="Play artist">
            ${ICONS.play}
          </div>
        </div>
        <div class="gc-name" style="text-align:center">${escHtml(name)}</div>
        <div class="gc-sub" style="text-align:center">Artist</div>
      </div>`;
  }).join('');

  view.innerHTML = `
    <div class="view-hero">
      <div class="hero-badge">Creators</div>
      <div class="hero-title-row">
        <h1 class="hero-title">Artists</h1>
      </div>
      <div class="hero-meta">${artists.length} artists</div>
    </div>
    <div class="grid-view">${cards}</div>`;
}

function goToAlbum(album) {
  if (!album) return;
  state.view = 'album-detail';
  state.currentAlbum = album;
  state.songs = state.allSongs.filter(s => s.album === album);
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  renderView();
}

function goToArtist(artist) {
  if (!artist) return;
  state.view = 'artist-detail';
  state.currentArtist = artist;
  state.songs = state.allSongs.filter(s => s.artist === artist);
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  renderView();
}

function playFirstFromAlbum(name) {
  const albumSongs = state.allSongs.filter(s => s.album === name);
  if (albumSongs.length > 0) {
    playSong(albumSongs[0], albumSongs.map(s => s.id));
  }
}

function playFirstFromArtist(name) {
  const artistSongs = state.allSongs.filter(s => s.artist === name);
  if (artistSongs.length > 0) {
    playSong(artistSongs[0], artistSongs.map(s => s.id));
  }
}

// ═══ 7. PLAYBACK LOGIC ═══
function handleSongClick(e, songId) {
  if (e.target.closest('button, a')) return;
  const song = getSongById(songId);
  if (song) {
    playSong(song, state.currentViewQueue || [songId]);
  }
}

function playSong(song, queueList) {
  if (!song) return;
  state.current = song;

  if (queueList && queueList.length > 0) {
    state.queue = [...queueList];
    state.queuePos = state.queue.indexOf(song.id);
  }

  audio.src = song.url;
  audio.play().catch(e => {
    console.warn('Playback play() call handled error:', e);
  });

  updatePlayerUI(song);
  updateNPOverlay(song);
  updateRowPlaying();
  updateMediaSession(song);
}

function playAllSongs() {
  if (state.currentViewQueue.length > 0) {
    const firstSong = getSongById(state.currentViewQueue[0]);
    if (firstSong) playSong(firstSong, state.currentViewQueue);
  }
}

function shuffleAllSongs() {
  if (state.currentViewQueue.length > 0) {
    state.shuffle = true;
    syncShuffleButtons();
    const shuffled = [...state.currentViewQueue].sort(() => Math.random() - 0.5);
    const firstSong = getSongById(shuffled[0]);
    if (firstSong) playSong(firstSong, shuffled);
    showToast('Shuffle playback started');
  }
}

function togglePlay() {
  if (!state.current) {
    if (state.currentViewQueue.length > 0) {
      const first = getSongById(state.currentViewQueue[0]);
      if (first) playSong(first, state.currentViewQueue);
    } else if (state.allSongs.length > 0) {
      playSong(state.allSongs[0], state.allSongs.map(s => s.id));
    }
    return;
  }

  if (audio.paused) {
    audio.play().catch(console.warn);
  } else {
    audio.pause();
  }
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
    audio.play();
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
  if (state.shuffle) {
    return Math.floor(Math.random() * state.queue.length);
  }
  const next = state.queuePos + 1;
  if (next >= state.queue.length) {
    return state.repeat === 'all' ? 0 : -1;
  }
  return next;
}

function getPrevPos() {
  if (!state.queue.length) return -1;
  const prev = state.queuePos - 1;
  if (prev < 0) {
    return state.repeat === 'all' ? state.queue.length - 1 : 0;
  }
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
  if (btn) btn.classList.toggle('active', state.shuffle);
  if (npBtn) npBtn.classList.toggle('active', state.shuffle);
}

function cycleRepeat() {
  const modes = ['off', 'all', 'one'];
  state.repeat = modes[(modes.indexOf(state.repeat) + 1) % modes.length];
  const active = state.repeat !== 'off';
  const btn = document.getElementById('repeatBtn');
  const npBtn = document.getElementById('npRepeatBtn');
  if (btn) btn.classList.toggle('active', active);
  if (npBtn) npBtn.classList.toggle('active', active);

  const label = state.repeat === 'one' ? 'Repeat: Single track' : (state.repeat === 'all' ? 'Repeat: All tracks' : 'Repeat: Off');
  showToast(label);
}

// ═══ 8. PLAYER UI UPDATES ═══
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
    if (song.cover) {
      wrap.innerHTML = `<img src="${song.cover}" alt="" class="player-cover">`;
    } else {
      wrap.innerHTML = ICONS.musicNote;
    }
  }

  updateLikeUI(song.id);

  // Update panels content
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
  const dCover = document.getElementById('detailsCover');

  if (dTitle) dTitle.textContent = song.title;
  if (dArtist) dArtist.textContent = song.artist || '—';
  if (dAlbum) dAlbum.textContent = song.album || '—';
  if (dYear) dYear.textContent = song.year || '—';
  if (dGenre) dGenre.textContent = song.genre || '—';
  if (dDur) dDur.textContent = fmtTime(song.duration);
  if (dTrack) dTrack.textContent = song.track || '—';

  if (dCover) {
    if (song.cover) {
      dCover.outerHTML = `<img id="detailsCover" class="details-cover-img" src="${song.cover}" alt="">`;
    } else {
      dCover.outerHTML = `<div id="detailsCover" class="details-cover-ph">${ICONS.musicNote}</div>`;
    }
  }
}

function updatePlayBtn() {
  const icon = document.getElementById('playIcon');
  const npIcon = document.getElementById('npPlayIcon');
  const shape = state.playing ? ICONS.pause : ICONS.play;
  if (icon) icon.outerHTML = `<svg id="playIcon" viewBox="0 0 24 24" fill="currentColor">${state.playing ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>' : '<polygon points="6,3 20,12 6,21"/>'}</svg>`;
  if (npIcon) npIcon.outerHTML = `<svg id="npPlayIcon" viewBox="0 0 24 24" fill="currentColor">${state.playing ? '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>' : '<polygon points="6,3 20,12 6,21"/>'}</svg>`;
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
    playerLike.innerHTML = isLiked ? ICONS.heartFilled : ICONS.heart;
  }

  const npLike = document.getElementById('npLikeBtn');
  if (npLike) {
    npLike.classList.toggle('liked', isLiked);
    npLike.innerHTML = isLiked ? ICONS.heartFilled : ICONS.heart;
  }

  document.querySelectorAll(`.like-btn[data-id="${id}"]`).forEach(btn => {
    btn.classList.toggle('liked', isLiked);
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
  localStorage.setItem('liked', JSON.stringify([...state.liked]));
  updateLikeUI(id);

  if (state.view === 'liked') {
    renderView();
  }
}

// ═══ 9. NOW PLAYING OVERLAY ═══
let npOpen = false;

function openNowPlaying() {
  if (!state.current) return;
  npOpen = true;
  const overlay = document.getElementById('nowPlayingOverlay');
  if (overlay) overlay.classList.add('open');
}

function closeNowPlaying() {
  npOpen = false;
  const overlay = document.getElementById('nowPlayingOverlay');
  if (overlay) overlay.classList.remove('open');
}

function updateNPOverlay(song) {
  if (!song) return;
  const bg = document.getElementById('npBg');
  if (bg) {
    bg.style.backgroundImage = song.cover ? `url('${song.cover}')` : 'none';
  }

  const artWrap = document.getElementById('npArtWrap');
  if (artWrap) {
    if (song.cover) {
      artWrap.innerHTML = `<img id="npArt" src="${song.cover}" alt="">`;
    } else {
      artWrap.innerHTML = `<div id="npArtPh">${ICONS.musicNote}</div>`;
    }
  }

  const title = document.getElementById('npTitle');
  const artist = document.getElementById('npArtist');
  const album = document.getElementById('npAlbum');
  const durTime = document.getElementById('npDurTime');

  if (title) title.textContent = song.title;
  if (artist) artist.textContent = song.artist || 'Unknown';
  if (album) album.textContent = song.album ? `💿 ${song.album}` : '';
  if (durTime) durTime.textContent = fmtTime(song.duration);

  const lyricsEl = document.getElementById('npLyricsContent');
  if (lyricsEl) {
    lyricsEl.innerHTML = song.lyrics
      ? escHtml(song.lyrics)
      : '<span style="opacity:0.5;font-size:13px">No lyrics available.</span>';
  }

  updateNPPlayState();
}

function updateNPPlayState() {
  const eqBars = document.getElementById('npEqBars');
  if (eqBars) {
    eqBars.classList.toggle('np-eq-paused', !state.playing);
  }
  syncShuffleButtons();
}

function toggleLyricsInNP() {
  state.npLyricsVisible = !state.npLyricsVisible;
  const panel = document.getElementById('npLyricsPanel');
  const toggle = document.getElementById('npLyricsToggle');
  if (panel) panel.classList.toggle('visible', state.npLyricsVisible);
  if (toggle) toggle.classList.toggle('active', state.npLyricsVisible);
}

// ═══ 10. SCRUBBING & VOLUME ═══
let isScrubbing = false;

function initScrubbing() {
  setupScrubBar('progressBar', 'progressFill', 'progressThumb', 'curTime');
  setupScrubBar('npProgressBar', 'npProgressFill', 'npProgressThumb', 'npCurTime');
}

function setupScrubBar(barId, fillId, thumbId, timeId) {
  const bar = document.getElementById(barId);
  if (!bar) return;

  const seek = (e) => {
    if (!audio.duration) return;
    const rect = bar.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    audio.currentTime = pct * audio.duration;

    const fill = document.getElementById(fillId);
    const thumb = document.getElementById(thumbId);
    const timeEl = document.getElementById(timeId);

    if (fill) fill.style.width = (pct * 100) + '%';
    if (thumb) thumb.style.left = (pct * 100) + '%';
    if (timeEl) timeEl.textContent = fmtTime(audio.currentTime);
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
}

function initVolumeScrubbing() {
  setupVolBar('volBar', 'volFill');
  setupVolBar('npVolBar', 'npVolFill');
}

function setupVolBar(barId, fillId) {
  const bar = document.getElementById(barId);
  if (!bar) return;

  const setVol = (e) => {
    const rect = bar.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    state.volume = pct;
    state.muted = (pct === 0);
    audio.volume = state.volume;
    localStorage.setItem('ua_volume', state.volume);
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
    state.prevVolume = state.volume;
    state.muted = true;
    state.volume = 0;
  }
  audio.volume = state.volume;
  syncVolumeUI();
}

function syncVolumeUI() {
  const pct = (state.volume * 100) + '%';
  const fill = document.getElementById('volFill');
  const npFill = document.getElementById('npVolFill');
  const icon = document.getElementById('volIcon');

  if (fill) fill.style.width = pct;
  if (npFill) npFill.style.width = pct;
  if (icon) {
    icon.outerHTML = `<svg id="volIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15">${state.muted || state.volume === 0 ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>' : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'}</svg>`;
  }
}

// ═══ 11. SIDEBAR & PLAYLISTS ═══
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar && overlay) {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('show');
  }
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar && overlay) {
    sidebar.classList.remove('open');
    overlay.classList.remove('show');
  }
}

function renderSidebar() {
  const container = document.getElementById('sidebarPlaylists');
  if (!container) return;
  if (!state.playlists.length) {
    container.innerHTML = '<div style="font-size:12px;color:var(--text4);padding:6px 14px">No playlists created yet</div>';
    return;
  }

  container.innerHTML = state.playlists.map(pl => `
    <div class="pl-item${state.activePlaylist === pl.id ? ' active' : ''}" onclick="openPlaylist('${pl.id}')">
      <div class="pl-icon">♪</div>
      <span class="pl-name">${escHtml(pl.name)}</span>
      <span class="pl-count">${pl.songIds.length}</span>
    </div>`).join('');
}

function openPlaylist(id) {
  state.view = 'playlist';
  state.activePlaylist = id;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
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
  switchView('library');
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
    state.playlists.map((p, i) => `${i + 1}. ${p.name}`).join('\n'),
    input => {
      const idx = parseInt(input) - 1;
      if (isNaN(idx) || !state.playlists[idx]) return;
      const pl = state.playlists[idx];
      if (!pl.songIds.includes(songId)) {
        pl.songIds.push(songId);
        savePlaylists();
        renderSidebar();
      }
      showToast(`Added to "${pl.name}"`);
    },
    'Enter playlist number…'
  );
}

function savePlaylists() {
  localStorage.setItem('playlists', JSON.stringify(state.playlists));
}

// ═══ 12. SEARCH & SORT ═══
let searchTimer = null;

function onSearch(q) {
  clearTimeout(searchTimer);
  updateSearchClearBtn();

  searchTimer = setTimeout(() => {
    state.search = q.trim().toLowerCase();
    if (!['library', 'album-detail', 'artist-detail'].includes(state.view)) {
      state.view = 'library';
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      document.querySelector('.nav-item[data-view="library"]')?.classList.add('active');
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
  }
}

function updateSearchClearBtn() {
  const input = document.getElementById('searchInput');
  const btn = document.getElementById('searchClearBtn');
  if (input && btn) {
    btn.classList.toggle('visible', input.value.length > 0);
  }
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

// ═══ 13. PANELS & CONTEXT MENU ═══
let lyricsOpen = false;
let detailsOpen = false;

function toggleLyrics() {
  lyricsOpen = !lyricsOpen;
  const panel = document.getElementById('lyricsPanel');
  const btn = document.getElementById('lyricsBtn');
  if (panel) panel.classList.toggle('open', lyricsOpen);
  if (btn) btn.classList.toggle('active', lyricsOpen);

  if (detailsOpen) {
    detailsOpen = false;
    document.getElementById('detailsPanel')?.classList.remove('open');
    document.getElementById('detailsBtn')?.classList.remove('active');
  }
}

function toggleDetails() {
  detailsOpen = !detailsOpen;
  const panel = document.getElementById('detailsPanel');
  const btn = document.getElementById('detailsBtn');
  if (panel) panel.classList.toggle('open', detailsOpen);
  if (btn) btn.classList.toggle('active', detailsOpen);

  if (lyricsOpen) {
    lyricsOpen = false;
    document.getElementById('lyricsPanel')?.classList.remove('open');
    document.getElementById('lyricsBtn')?.classList.remove('active');
  }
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
      ? `${ICONS.heartFilled} Unlike`
      : `${ICONS.heart} Like`;
  }

  menu.classList.add('show');
  const x = Math.min(e.clientX, window.innerWidth - 190);
  const y = Math.min(e.clientY, window.innerHeight - 240);
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
}

function closeCtx() {
  const menu = document.getElementById('ctxMenu');
  if (menu) menu.classList.remove('show');
}

function ctxAction(action) {
  const song = getSongById(ctxSongId);
  closeCtx();
  if (!song) return;

  if (action === 'play') {
    playSong(song, state.songs.map(s => s.id));
  } else if (action === 'next') {
    state.queue.splice(state.queuePos + 1, 0, song.id);
    showToast('Playing next');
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
    toggleDetails();
  }
}

document.addEventListener('click', closeCtx);

// ═══ 14. MODAL & TOAST ═══
let modalCallback = null;

function openModal(title, placeholder, callback, customPlaceholder) {
  modalCallback = callback;
  const titleEl = document.getElementById('modalTitle');
  const inputEl = document.getElementById('modalInput');
  const modalEl = document.getElementById('modal');

  if (titleEl) titleEl.textContent = title;
  if (inputEl) {
    inputEl.placeholder = customPlaceholder || placeholder;
    inputEl.value = '';
  }
  if (modalEl) modalEl.classList.add('show');
  setTimeout(() => inputEl?.focus(), 60);
}

function confirmModal() {
  const val = document.getElementById('modalInput')?.value;
  closeModal();
  if (modalCallback) modalCallback(val);
}

function closeModal() {
  const modalEl = document.getElementById('modal');
  if (modalEl) modalEl.classList.remove('show');
}

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

// ═══ 15. KEYBOARD SHORTCUTS ═══
document.addEventListener('keydown', e => {
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;

  if (e.key === 'Escape') {
    if (npOpen) { closeNowPlaying(); return; }
    closeModal();
    closeCtx();
    return;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    togglePlay();
  } else if (e.key === 'ArrowRight') {
    seekRelative(10);
  } else if (e.key === 'ArrowLeft') {
    seekRelative(-10);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    state.volume = Math.min(1, state.volume + 0.05);
    audio.volume = state.volume;
    syncVolumeUI();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    state.volume = Math.max(0, state.volume - 0.05);
    audio.volume = state.volume;
    syncVolumeUI();
  } else if (e.key === 'n' || e.key === 'N') {
    nextSong();
  } else if (e.key === 'p' || e.key === 'P') {
    prevSong();
  } else if (e.key === 's' || e.key === 'S') {
    toggleShuffle();
  } else if ((e.key === 'l' || e.key === 'L') && state.current) {
    toggleLike(state.current.id);
  }
});

// ═══ 16. MEDIA SESSION API ═══
function updateMediaSession(song) {
  if (!('mediaSession' in navigator) || !song) return;

  navigator.mediaSession.metadata = new MediaMetadata({
    title: song.title,
    artist: song.artist || 'Unknown Artist',
    album: song.album || 'UA Music',
    artwork: song.cover ? [
      { src: song.cover, sizes: '96x96', type: 'image/jpeg' },
      { src: song.cover, sizes: '128x128', type: 'image/jpeg' },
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

// ═══ 17. UTILITIES ═══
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
  return String(str || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

// ═══ 18. BOOT ═══
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
