// ═══════════════════════════════════════════════════════════════════════════
// UA MUSIC — Core Application Logic
// ═══════════════════════════════════════════════════════════════════════════

// ═══ 1. ICONS ═══
const ICONS = {
  musicNote: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="20" height="20"><path d="M9 18V5l12-3v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="15" r="3"/></svg>`,
  musicNoteLg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="48" height="48"><path d="M9 18V5l12-3v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="15" r="3"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>`,
  heartFilled: `<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>`,
  disc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="28" height="28"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>`,
  mic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" width="28" height="28"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`,
  playlist: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="13" height="13"><path d="M9 18V5l12-3v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="15" r="3"/></svg>`,
  more: `<svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><circle cx="12" cy="12" r="2"/><circle cx="5" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`,
  alert: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="48" height="48"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><polygon points="6,3 20,12 6,21"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`
};

// ═══ 2. STATE ═══
const state = {
  library: null,
  songs: [],
  allSongs: [],
  current: null,
  queue: [],
  queuePos: -1,
  playing: false,
  shuffle: false,
  repeat: 'off',
  volume: 0.8,
  view: 'library',
  sort: 'title',
  search: '',
  liked: new Set(JSON.parse(localStorage.getItem('liked') || '[]')),
  playlists: JSON.parse(localStorage.getItem('playlists') || '[]'),
  activePlaylist: null,
  currentAlbum: null,
  currentArtist: null,
  npLyricsVisible: false,
  currentViewQueue: [],
  currentViewSongs: []
};

// Song Index Map for O(1) lookups
const songIndex = new Map();
function buildSongIndex() {
  songIndex.clear();
  state.allSongs.forEach(s => songIndex.set(s.id, s));
}
function getSongById(id) {
  return songIndex.get(id) || null;
}

// Virtual Scrolling Configuration
const VIRTUAL = {
  rowH: 52,
  buffer: 15,
  currentStartIndex: -1,
  currentEndIndex: -1
};

// ═══ 3. AUDIO ENGINE ═══
const audio = new Audio();
audio.volume = state.volume;

audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  if (!scrubbing) {
    const fill = document.getElementById('progressFill');
    const thumb = document.getElementById('progressThumb');
    const curTime = document.getElementById('curTime');
    if (fill) fill.style.width = pct + '%';
    if (thumb) thumb.style.left = pct + '%';
    if (curTime) curTime.textContent = fmtTime(audio.currentTime);
  }
  if (!npScrubbing) {
    const npFill = document.getElementById('npProgressFill');
    const npThumb = document.getElementById('npProgressThumb');
    const npCurTime = document.getElementById('npCurTime');
    if (npFill) npFill.style.width = pct + '%';
    if (npThumb) npThumb.style.left = pct + '%';
    if (npCurTime) npCurTime.textContent = fmtTime(audio.currentTime);
  }
});

audio.addEventListener('loadedmetadata', () => {
  const durTime = document.getElementById('durTime');
  const npDurTime = document.getElementById('npDurTime');
  if (durTime) durTime.textContent = fmtTime(audio.duration);
  if (npDurTime) npDurTime.textContent = fmtTime(audio.duration);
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
  console.error('Audio playback error:', e);
  showToast('Error playing audio track');
});

// ═══ 4. INITIALIZATION ═══
function showSkeletonLoading() {
  const view = document.getElementById('view');
  if (!view) return;
  view.classList.remove('table-view-active');
  const skeletonRows = Array(12).fill('').map(() => `
    <tr class="song-row skeleton-row">
      <td class="sr-num"><div class="skeleton" style="width:16px;height:14px"></div></td>
      <td class="sr-cover"><div class="skeleton" style="width:38px;height:38px;border-radius:5px"></div></td>
      <td class="sr-info"><div class="skeleton" style="width:60%;height:13px;margin-bottom:6px"></div><div class="skeleton" style="width:40%;height:11px"></div></td>
      <td class="sr-album"><div class="skeleton" style="width:50%;height:12px"></div></td>
      <td class="sr-actions"><div class="skeleton" style="width:32px;height:12px;margin-left:auto"></div></td>
    </tr>`).join('');
  view.innerHTML = `
    <div class="view-heading"><div><div class="view-title">All Songs</div><div class="view-sub">Loading...</div></div></div>
    <table class="song-table">
      <thead><tr>
        <th style="width:34px">#</th>
        <th style="width:46px"></th>
        <th>Title</th>
        <th>Album</th>
        <th style="width:82px;text-align:right">Duration</th>
      </tr></thead>
      <tbody>${skeletonRows}</tbody>
    </table>`;
}

function buildAlbums() {
  const map = new Map();
  state.allSongs.forEach(s => {
    if (!s.album) return;
    if (!map.has(s.album)) {
      map.set(s.album, { name: s.album, artist: s.artist, year: s.year, cover: s.cover });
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

async function init() {
  injectAppStyles();
  initProgressDrag();
  initViewClickDelegation();
  updateVolumeUI();

  // Replace default static placeholder emojis with SVGs
  const playerCover = document.getElementById('playerCoverWrap');
  if (playerCover && playerCover.tagName !== 'IMG') playerCover.innerHTML = ICONS.musicNote;
  const npArtPh = document.getElementById('npArtPh');
  if (npArtPh) npArtPh.innerHTML = ICONS.musicNoteLg;
  const detailsCover = document.getElementById('detailsCover');
  if (detailsCover && detailsCover.tagName !== 'IMG') detailsCover.innerHTML = ICONS.musicNoteLg;
  const playerLike = document.getElementById('playerLike');
  if (playerLike) playerLike.innerHTML = ICONS.heart;
  const npLikeBtn = document.getElementById('npLikeBtn');
  if (npLikeBtn) npLikeBtn.innerHTML = ICONS.heart;

  showSkeletonLoading();

  try {
    const res = await fetch('library.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.allSongs = Array.isArray(data) ? data : (data.songs || []);
    buildSongIndex();
    state.library = { songs: state.allSongs, albums: buildAlbums(), artists: buildArtists() };
    state.songs = [...state.allSongs];
    applySort();
    renderView();
    renderSidebar();
    showToast(`${state.allSongs.length} songs loaded`);
  } catch (e) {
    const view = document.getElementById('view');
    if (view) {
      view.classList.remove('table-view-active');
      view.innerHTML = `
        <div id="emptyState">
          <div class="empty-icon">${ICONS.alert}</div>
          <div class="empty-title">Could not load library</div>
          <div class="empty-sub">${escHtml(e.message)}<br><br>Make sure library.json is in the same folder as index.html.</div>
        </div>`;
    }
  }
}

// ═══ 5. VIRTUAL SCROLL ═══
function onVirtualScroll(e) {
  updateVirtualRows(false);
}

function updateVirtualRows(force = false) {
  const scrollEl = document.getElementById('virtualScroll');
  const bodyEl = document.getElementById('virtualBody');
  const tbodyEl = document.getElementById('virtualTableBody');
  if (!scrollEl || !bodyEl || !tbodyEl) return;

  const songs = state.currentViewSongs || [];
  const totalRows = songs.length;
  if (totalRows === 0) return;

  const scrollTop = scrollEl.scrollTop;
  const containerH = scrollEl.clientHeight || 500;

  const startIndex = Math.max(0, Math.floor(scrollTop / VIRTUAL.rowH) - VIRTUAL.buffer);
  const endIndex = Math.min(totalRows, Math.ceil((scrollTop + containerH) / VIRTUAL.rowH) + VIRTUAL.buffer);

  if (!force && startIndex === VIRTUAL.currentStartIndex && endIndex === VIRTUAL.currentEndIndex) {
    return;
  }

  VIRTUAL.currentStartIndex = startIndex;
  VIRTUAL.currentEndIndex = endIndex;

  const offsetY = startIndex * VIRTUAL.rowH;
  bodyEl.style.transform = `translateY(${offsetY}px)`;

  const slice = songs.slice(startIndex, endIndex);
  tbodyEl.innerHTML = slice.map((s, idx) => renderSongRow(s, startIndex + idx)).join('');
}

// ═══ 6. VIEW RENDERING ═══
function switchView(view, el) {
  state.view = view;
  state.activePlaylist = null;
  state.search = '';
  const searchInput = document.getElementById('searchInput');
  if (searchInput) searchInput.value = '';
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  if (el) {
    el.classList.add('active');
  } else {
    const match = document.querySelector(`.nav-item[data-view="${view}"]`);
    if (match) match.classList.add('active');
  }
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

  let songs = [], heading = '', sub = '';

  if (state.view === 'liked') {
    songs = state.allSongs.filter(s => state.liked.has(s.id));
    heading = 'Liked Songs';
    sub = `${songs.length} songs`;
  } else if (state.view === 'playlist') {
    const pl = state.playlists.find(p => p.id === state.activePlaylist);
    songs = pl ? pl.songIds.map(id => getSongById(id)).filter(Boolean) : [];
    heading = pl ? pl.name : 'Playlist';
    sub = `${songs.length} songs`;
  } else if (state.view === 'album-detail') {
    songs = state.songs;
    heading = state.currentAlbum || 'Album';
    sub = `${songs.length} songs`;
  } else if (state.view === 'artist-detail') {
    songs = state.songs;
    heading = state.currentArtist || 'Artist';
    sub = `${songs.length} songs`;
  } else {
    songs = state.songs;
    heading = state.search ? `"${state.search}"` : 'All Songs';
    sub = `${songs.length} songs`;
  }

  const backBtn = ['album-detail', 'artist-detail'].includes(state.view)
    ? `<button class="back-btn" onclick="switchView('${state.view === 'album-detail' ? 'albums' : 'artists'}',null)">${ICONS.back} Back</button>`
    : '';

  if (songs.length === 0) {
    view.classList.remove('table-view-active');
    view.innerHTML = `
      <div style="padding-top:6px">
        <div class="view-heading">
          <div>
            ${backBtn ? `<div>${backBtn}</div>` : ''}
            <div class="view-title">${escHtml(heading)}</div>
            <div class="view-sub">${sub}</div>
          </div>
        </div>
        <div style="text-align:center;color:var(--text4);padding:60px 0;font-size:13px">No songs found.</div>
      </div>`;
    return;
  }

  view.classList.add('table-view-active');

  state.currentViewQueue = songs.map(s => s.id);
  state.currentViewSongs = songs;
  VIRTUAL.currentStartIndex = -1;
  VIRTUAL.currentEndIndex = -1;

  const totalHeight = songs.length * VIRTUAL.rowH;

  view.innerHTML = `
    <div class="view-heading" style="flex-shrink:0">
      <div>
        ${backBtn ? `<div>${backBtn}</div>` : ''}
        <div class="view-title">${escHtml(heading)}</div>
        <div class="view-sub">${sub}</div>
      </div>
      ${state.view === 'playlist' ? `<button class="btn-ghost" style="font-size:12px" onclick="deletePlaylist('${state.activePlaylist}')">Delete playlist</button>` : ''}
    </div>
    <table class="song-table song-table-header" style="table-layout: fixed; width: 100%;">
      <colgroup>
        <col style="width:38px">
        <col style="width:48px">
        <col>
        <col style="width:28%">
        <col style="width:96px">
      </colgroup>
      <thead><tr>
        <th style="width:38px">#</th>
        <th style="width:48px"></th>
        <th>Title</th>
        <th style="width:28%">Album</th>
        <th style="width:96px;text-align:right">Duration</th>
      </tr></thead>
    </table>
    <div class="virtual-scroll" id="virtualScroll" onscroll="onVirtualScroll(event)">
      <div class="virtual-spacer" id="virtualSpacer" style="height:${totalHeight}px;">
        <div class="virtual-body" id="virtualBody" style="transform:translateY(0px);">
          <table class="song-table" style="table-layout: fixed; width: 100%;">
            <colgroup>
              <col style="width:38px">
              <col style="width:48px">
              <col>
              <col style="width:28%">
              <col style="width:96px">
            </colgroup>
            <tbody id="virtualTableBody"></tbody>
          </table>
        </div>
      </div>
    </div>`;

  updateVirtualRows(true);
}

function renderAlbums() {
  const albums = state.library?.albums || buildAlbums();
  const view = document.getElementById('view');
  if (!view) return;
  view.classList.remove('table-view-active');

  const cards = albums.map(a => `
    <div class="grid-card" onclick="goToAlbum('${escAttr(a.name)}')">
      <div class="gc-play-overlay" onclick="event.stopPropagation();playFirstFromAlbum('${escAttr(a.name)}')" title="Play album">${ICONS.play}</div>
      ${a.cover ? `<img class="gc-cover" src="${a.cover}" alt="" loading="lazy" decoding="async">` : `<div class="gc-cover-ph">${ICONS.disc}</div>`}
      <div class="gc-name">${escHtml(a.name)}</div>
      <div class="gc-sub">${escHtml(a.artist || '')}${a.year ? ' · ' + a.year : ''}</div>
    </div>`).join('');

  view.innerHTML = `
    <div class="view-heading"><div>
      <div class="view-title">Albums</div>
      <div class="view-sub">${albums.length} albums</div>
    </div></div>
    <div class="grid-view">${cards}</div>`;
}

function renderArtists() {
  const artists = buildArtists();
  const view = document.getElementById('view');
  if (!view) return;
  view.classList.remove('table-view-active');

  const cards = artists.map(name => {
    const song = state.allSongs.find(s => s.artist === name);
    return `
      <div class="grid-card" onclick="goToArtist('${escAttr(name)}')">
        <div class="gc-play-overlay" onclick="event.stopPropagation();playFirstFromArtist('${escAttr(name)}')" title="Play artist">${ICONS.play}</div>
        ${song?.cover
          ? `<img class="gc-cover" src="${song.cover}" alt="" style="border-radius:50%" loading="lazy" decoding="async">`
          : `<div class="gc-cover-ph" style="border-radius:50%">${ICONS.mic}</div>`}
        <div class="gc-name" style="text-align:center">${escHtml(name)}</div>
      </div>`;
  }).join('');

  view.innerHTML = `
    <div class="view-heading"><div>
      <div class="view-title">Artists</div>
      <div class="view-sub">${artists.length} artists</div>
    </div></div>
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

// ═══ 7. SONG ROW & GRID RENDERING ═══
function renderSongRow(s, i) {
  const liked = state.liked.has(s.id);
  const isPlaying = state.current?.id === s.id;
  const isPaused = isPlaying && !state.playing;
  const rowClasses = `song-row${isPlaying ? ' playing' : ''}${isPaused ? ' paused' : ''}`;

  return `
    <tr class="${rowClasses}" data-id="${s.id}" data-action="play" oncontextmenu="openCtx(event,'${s.id}')">
      <td class="sr-num" data-action="play">
        <span class="sr-num-val">${i + 1}</span>
        <div class="sr-bars"><div class="sr-bar"></div><div class="sr-bar"></div><div class="sr-bar"></div></div>
      </td>
      <td class="sr-cover" data-action="play">
        ${s.cover ? `<img src="${s.cover}" alt="" data-action="play" loading="lazy" decoding="async">` : `<div class="cover-ph" data-action="play">${ICONS.musicNote}</div>`}
      </td>
      <td class="sr-info" data-action="play">
        <div class="sr-title" data-action="play">${escHtml(s.title)}</div>
        <div class="sr-artist"><a onclick="event.stopPropagation();goToArtist('${escAttr(s.artist)}')">${escHtml(s.artist)}</a></div>
      </td>
      <td class="sr-album">
        <a onclick="event.stopPropagation();goToAlbum('${escAttr(s.album)}')">${escHtml(s.album || '')}</a>
      </td>
      <td class="sr-actions">
        <span class="sr-dur">${fmtTime(s.duration)}</span>
        <button class="like-btn${liked ? ' liked' : ''}" data-id="${s.id}" onclick="event.stopPropagation();toggleLike('${s.id}')" title="Like">
          ${liked ? ICONS.heartFilled : ICONS.heart}
        </button>
        <button class="more-btn" onclick="event.stopPropagation();openCtx(event,'${s.id}')" title="More">
          ${ICONS.more}
        </button>
      </td>
    </tr>`;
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

// ═══ 8. PLAYBACK ═══
function playSong(song, queueList) {
  if (!song) return;
  state.current = song;
  if (queueList) {
    state.queue = Array.isArray(queueList) ? queueList : JSON.parse(queueList);
    state.queuePos = state.queue.indexOf(song.id);
  }
  audio.src = song.url;
  audio.play().catch(e => {
    console.warn('Playback interrupted or autoplay blocked:', e);
  });
  updatePlayerUI(song);
  updateNPOverlay(song);
  updateRowPlaying();
  updateMediaSession(song);
}

function togglePlay() {
  if (!state.current) {
    if (state.songs.length > 0) {
      playSong(state.songs[0], state.songs.map(s => s.id));
    }
    return;
  }
  if (audio.paused) {
    audio.play();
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

function seekTo(e) {
  const bar = document.getElementById('progressBar');
  if (!bar || !audio.duration) return;
  const pct = (e.clientX - bar.getBoundingClientRect().left) / bar.offsetWidth;
  audio.currentTime = Math.max(0, Math.min(1, pct)) * audio.duration;
}

function seekRelative(secs) {
  audio.currentTime = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + secs));
}

function setVolume(e) {
  const bar = document.getElementById('volBar');
  if (!bar) return;
  const pct = (e.clientX - bar.getBoundingClientRect().left) / bar.offsetWidth;
  state.volume = Math.max(0, Math.min(1, pct));
  audio.volume = state.volume;
  updateVolumeUI();
}

function toggleShuffle() {
  state.shuffle = !state.shuffle;
  document.getElementById('shuffleBtn')?.classList.toggle('active', state.shuffle);
  document.getElementById('npShuffleBtn')?.classList.toggle('active', state.shuffle);
  showToast(state.shuffle ? 'Shuffle on' : 'Shuffle off');
}

function cycleRepeat() {
  const modes = ['off', 'all', 'one'];
  state.repeat = modes[(modes.indexOf(state.repeat) + 1) % modes.length];
  const on = state.repeat !== 'off';
  document.getElementById('repeatBtn')?.classList.toggle('active', on);
  document.getElementById('npRepeatBtn')?.classList.toggle('active', on);
  showToast(state.repeat === 'one' ? 'Repeat: one' : state.repeat === 'all' ? 'Repeat: all' : 'Repeat: off');
}

function toggleLike(id) {
  if (!id) return;
  if (state.liked.has(id)) {
    state.liked.delete(id);
  } else {
    state.liked.add(id);
  }
  localStorage.setItem('liked', JSON.stringify([...state.liked]));
  updateLikeUI(id);
  if (state.view === 'liked') renderView();
}

function updateLikeUI(id) {
  if (!id) return;
  const isLiked = state.liked.has(id);
  const heartIcon = isLiked ? ICONS.heartFilled : ICONS.heart;

  // Bar player
  const pl = document.getElementById('playerLike');
  if (pl) {
    pl.innerHTML = heartIcon;
    pl.classList.toggle('liked', isLiked);
    pl.style.color = isLiked ? 'var(--red)' : '';
  }

  // NP overlay
  const npLike = document.getElementById('npLikeBtn');
  if (npLike) {
    npLike.innerHTML = heartIcon;
    npLike.classList.toggle('liked', isLiked);
  }

  // Song rows
  document.querySelectorAll(`.like-btn[data-id="${id}"]`).forEach(b => {
    b.innerHTML = heartIcon;
    b.classList.toggle('liked', isLiked);
  });
}

// ═══ 9. PLAYER UI ═══
function updatePlayerUI(song) {
  const pTitle = document.getElementById('playerTitle');
  const pArtist = document.getElementById('playerArtist');
  const curTime = document.getElementById('curTime');
  const durTime = document.getElementById('durTime');
  if (pTitle) pTitle.textContent = song.title;
  if (pArtist) pArtist.textContent = song.artist;
  if (curTime) curTime.textContent = '0:00';
  if (durTime) durTime.textContent = fmtTime(song.duration);

  // Smooth cover image swap
  const wrap = document.getElementById('playerCoverWrap');
  if (wrap) {
    if (song.cover) {
      if (wrap.tagName === 'IMG') {
        wrap.src = song.cover;
      } else {
        wrap.outerHTML = `<img class="player-cover" id="playerCoverWrap" src="${song.cover}" alt="" onclick="openNowPlaying()" style="cursor:pointer" title="Open Now Playing" loading="lazy" decoding="async">`;
      }
    } else {
      if (wrap.tagName === 'IMG') {
        wrap.outerHTML = `<div class="player-cover-ph" id="playerCoverWrap" onclick="openNowPlaying()" style="cursor:pointer" title="Open Now Playing">${ICONS.musicNote}</div>`;
      } else {
        wrap.innerHTML = ICONS.musicNote;
      }
    }
  }

  updateLikeUI(song.id);

  const lyricsContent = document.getElementById('lyricsContent');
  if (lyricsContent) {
    lyricsContent.innerHTML = song.lyrics
      ? `<div class="lyrics-text">${escHtml(song.lyrics)}</div>`
      : `<div class="no-lyrics">No lyrics available.</div>`;
  }

  const dTitle = document.getElementById('detailsTitle');
  const dArtist = document.getElementById('detailsArtist');
  const dAlbum = document.getElementById('detailsAlbum');
  const dYear = document.getElementById('detailsYear');
  const dGenre = document.getElementById('detailsGenre');
  const dDuration = document.getElementById('detailsDuration');
  const dTrack = document.getElementById('detailsTrack');

  if (dTitle) dTitle.textContent = song.title;
  if (dArtist) dArtist.textContent = song.artist;
  if (dAlbum) dAlbum.textContent = song.album || '—';
  if (dYear) dYear.textContent = song.year || '—';
  if (dGenre) dGenre.textContent = song.genre || '—';
  if (dDuration) dDuration.textContent = fmtTime(song.duration);
  if (dTrack) dTrack.textContent = song.track || '—';

  // Smooth details cover swap
  const dc = document.getElementById('detailsCover');
  if (dc) {
    if (song.cover) {
      if (dc.tagName === 'IMG') {
        dc.src = song.cover;
      } else {
        dc.outerHTML = `<img id="detailsCover" class="details-cover-img" src="${song.cover}" alt="" loading="lazy" decoding="async">`;
      }
    } else {
      if (dc.tagName === 'IMG') {
        dc.outerHTML = `<div id="detailsCover" class="details-cover-ph">${ICONS.musicNoteLg}</div>`;
      } else {
        dc.innerHTML = ICONS.musicNoteLg;
      }
    }
  }
}

function updatePlayBtn() {
  const playIcon = document.getElementById('playIcon');
  const npPlayIcon = document.getElementById('npPlayIcon');
  if (playIcon) playIcon.innerHTML = state.playing ? ICONS.pause : ICONS.play;
  if (npPlayIcon) npPlayIcon.innerHTML = state.playing ? ICONS.pause : ICONS.play;
}

function updateRowPlaying() {
  document.querySelectorAll('.song-row').forEach(r => r.classList.remove('playing', 'paused'));
  if (!state.current) return;
  const row = document.querySelector(`.song-row[data-id="${state.current.id}"]`);
  if (row) {
    row.classList.add('playing');
    if (!state.playing) row.classList.add('paused');
  }
}

// ═══ 10. NOW PLAYING OVERLAY ═══
let npOpen = false;

function openNowPlaying() {
  if (!state.current) return;
  npOpen = true;
  document.getElementById('nowPlayingOverlay')?.classList.add('open');
}

function closeNowPlaying() {
  npOpen = false;
  document.getElementById('nowPlayingOverlay')?.classList.remove('open');
}

function updateNPOverlay(song) {
  if (!song) return;
  // Background blur
  const bg = document.getElementById('npBg');
  if (bg) {
    bg.style.backgroundImage = song.cover ? `url('${song.cover}')` : 'none';
  }

  // Smooth album art swap in overlay
  const artEl = document.getElementById('npArt');
  const artPhEl = document.getElementById('npArtPh');
  if (song.cover) {
    if (artEl) {
      artEl.src = song.cover;
    } else if (artPhEl) {
      artPhEl.outerHTML = `<img id="npArt" src="${song.cover}" alt="" loading="lazy" decoding="async">`;
    }
  } else {
    if (artEl) {
      artEl.outerHTML = `<div id="npArtPh">${ICONS.musicNoteLg}</div>`;
    } else if (artPhEl) {
      artPhEl.innerHTML = ICONS.musicNoteLg;
    }
  }

  const npTitle = document.getElementById('npTitle');
  const npArtist = document.getElementById('npArtist');
  const npAlbum = document.getElementById('npAlbum');
  const npDurTime = document.getElementById('npDurTime');

  if (npTitle) npTitle.textContent = song.title;
  if (npArtist) npArtist.textContent = song.artist;
  if (npAlbum) {
    npAlbum.innerHTML = song.album ? `${ICONS.disc} ${escHtml(song.album)}` : '';
  }
  if (npDurTime) npDurTime.textContent = fmtTime(song.duration);

  // Lyrics in NP
  const lyricsEl = document.getElementById('npLyricsContent');
  if (lyricsEl) {
    lyricsEl.innerHTML = song.lyrics
      ? escHtml(song.lyrics)
      : '<span class="np-lyrics-empty">No lyrics available.</span>';
  }

  updateLikeUI(song.id);
  updateNPPlayState();
}

function updateNPPlayState() {
  const eqBars = document.getElementById('npEqBars');
  const npPlayIcon = document.getElementById('npPlayIcon');
  const npPlayBtn = document.getElementById('npPlayBtn');

  if (state.playing) {
    eqBars?.classList.remove('np-eq-paused');
    if (npPlayIcon) npPlayIcon.innerHTML = ICONS.pause;
    npPlayBtn?.classList.add('playing');
  } else {
    eqBars?.classList.add('np-eq-paused');
    if (npPlayIcon) npPlayIcon.innerHTML = ICONS.play;
    npPlayBtn?.classList.remove('playing');
  }

  document.getElementById('npShuffleBtn')?.classList.toggle('active', state.shuffle);
  document.getElementById('npRepeatBtn')?.classList.toggle('active', state.repeat !== 'off');
}

function toggleLyricsInNP() {
  state.npLyricsVisible = !state.npLyricsVisible;
  document.getElementById('npLyricsPanel')?.classList.toggle('visible', state.npLyricsVisible);
  document.getElementById('npLyricsToggle')?.classList.toggle('active', state.npLyricsVisible);
}

function npSeekTo(e) {
  const bar = document.getElementById('npProgressBar');
  if (!bar || !audio.duration) return;
  const pct = (e.clientX - bar.getBoundingClientRect().left) / bar.offsetWidth;
  audio.currentTime = Math.max(0, Math.min(1, pct)) * audio.duration;
}

function npSetVolume(e) {
  const bar = document.getElementById('npVolBar');
  if (!bar) return;
  const pct = (e.clientX - bar.getBoundingClientRect().left) / bar.offsetWidth;
  state.volume = Math.max(0, Math.min(1, pct));
  audio.volume = state.volume;
  updateVolumeUI();
}

// ═══ 11. PANELS (LYRICS, DETAILS) ═══
let lyricsOpen = false, detailsOpen = false;

function toggleLyrics() {
  lyricsOpen = !lyricsOpen;
  document.getElementById('lyricsPanel')?.classList.toggle('open', lyricsOpen);
  document.getElementById('lyricsBtn')?.classList.toggle('active', lyricsOpen);
  if (detailsOpen) {
    detailsOpen = false;
    document.getElementById('detailsPanel')?.classList.remove('open');
    document.getElementById('detailsBtn')?.classList.remove('active');
  }
}

function toggleDetails() {
  detailsOpen = !detailsOpen;
  document.getElementById('detailsPanel')?.classList.toggle('open', detailsOpen);
  document.getElementById('detailsBtn')?.classList.toggle('active', detailsOpen);
  if (lyricsOpen) {
    lyricsOpen = false;
    document.getElementById('lyricsPanel')?.classList.remove('open');
    document.getElementById('lyricsBtn')?.classList.remove('active');
  }
}

function openDetailsPanel() {
  detailsOpen = true;
  document.getElementById('detailsPanel')?.classList.add('open');
  document.getElementById('detailsBtn')?.classList.add('active');
  if (lyricsOpen) {
    lyricsOpen = false;
    document.getElementById('lyricsPanel')?.classList.remove('open');
    document.getElementById('lyricsBtn')?.classList.remove('active');
  }
}

// ═══ 12. SIDEBAR & PLAYLISTS ═══
function renderSidebar() {
  const container = document.getElementById('sidebarPlaylists');
  if (!container) return;
  if (!state.playlists.length) {
    container.innerHTML = '<div style="font-size:12px;color:var(--text4);padding:4px 18px 8px">No playlists yet</div>';
    return;
  }
  container.innerHTML = state.playlists.map(pl => `
    <div class="pl-item${state.activePlaylist === pl.id ? ' active' : ''}" onclick="openPlaylist('${pl.id}')">
      <div class="pl-icon">${ICONS.playlist}</div>
      <span class="pl-name">${escHtml(pl.name)}</span>
      <span class="pl-count">${pl.songIds.length}</span>
    </div>`).join('');
}

function openPlaylist(id) {
  state.view = 'playlist';
  state.activePlaylist = id;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  renderView();
  renderSidebar();
}

function openNewPlaylist() {
  openModal('New Playlist', 'Playlist name…', name => {
    if (!name || !name.trim()) return;
    const pl = { id: Date.now().toString(), name: name.trim(), songIds: [] };
    state.playlists.push(pl);
    savePlaylists();
    renderSidebar();
    showToast(`Playlist "${pl.name}" created`);
  });
}

function deletePlaylist(id) {
  const pl = state.playlists.find(p => p.id === id);
  const name = pl ? pl.name : 'Playlist';
  state.playlists = state.playlists.filter(p => p.id !== id);
  savePlaylists();
  state.activePlaylist = null;
  switchView('library');
  renderSidebar();
  showToast(`Playlist "${name}" deleted`);
}

function addToPlaylist(songId) {
  if (!state.playlists.length) {
    showToast('Create a playlist first');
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
  openModal('Add to Playlist',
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
    }, 'Enter playlist number…');
}

function savePlaylists() {
  localStorage.setItem('playlists', JSON.stringify(state.playlists));
}

// ═══ 13. SEARCH & SORT ═══
let searchTimer;
function onSearch(q) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.search = q.trim().toLowerCase();
    if (!['library', 'album-detail', 'artist-detail'].includes(state.view)) {
      state.view = 'library';
      document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
      document.querySelector('.nav-item[data-view="library"]')?.classList.add('active');
    }
    applyFilter();
    renderView();
  }, 200);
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

// ═══ 14. CONTEXT MENU ═══
let ctxSongId = null;

function openCtx(e, songId) {
  e.preventDefault();
  e.stopPropagation();
  ctxSongId = songId;
  const menu = document.getElementById('ctxMenu');
  if (!menu) return;
  menu.classList.add('show');
  const x = Math.min(e.clientX, window.innerWidth - menu.offsetWidth - 8);
  const y = Math.min(e.clientY, window.innerHeight - menu.offsetHeight - 8);
  menu.style.left = x + 'px';
  menu.style.top = y + 'px';

  const ctxLikeLabel = document.getElementById('ctxLikeLabel');
  if (ctxLikeLabel) {
    ctxLikeLabel.innerHTML = state.liked.has(ctxSongId)
      ? `${ICONS.heartFilled} &nbsp;Unlike`
      : `${ICONS.heart} &nbsp;Like`;
  }
}

function ctxAction(action) {
  const song = getSongById(ctxSongId);
  closeCtx();
  if (!song) return;
  if (action === 'play')     playSong(song, state.songs.map(s => s.id));
  if (action === 'next')     { state.queue.splice(state.queuePos + 1, 0, song.id); showToast('Playing next'); }
  if (action === 'like')     toggleLike(ctxSongId);
  if (action === 'addPl')    addToPlaylist(ctxSongId);
  if (action === 'goArtist') goToArtist(song.artist);
  if (action === 'goAlbum')  goToAlbum(song.album);
  if (action === 'details')  { playSong(song); openDetailsPanel(); }
}

function closeCtx() {
  document.getElementById('ctxMenu')?.classList.remove('show');
}
document.addEventListener('click', closeCtx);

// ═══ 15. MODAL & TOAST ═══
let modalCallback = null;

function openModal(title, placeholder, callback, customPlaceholder) {
  modalCallback = callback;
  const titleEl = document.getElementById('modalTitle');
  if (titleEl) titleEl.textContent = title;
  const input = document.getElementById('modalInput');
  if (input) {
    input.placeholder = customPlaceholder || placeholder;
    input.value = '';
  }
  const modal = document.getElementById('modal');
  if (modal) modal.classList.add('show');
  setTimeout(() => { if (input) input.focus(); }, 50);
}

function confirmModal() {
  const input = document.getElementById('modalInput');
  const val = input ? input.value : '';
  closeModal();
  if (modalCallback) modalCallback(val);
}

function closeModal() {
  document.getElementById('modal')?.classList.remove('show');
}

let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ═══ 16. KEYBOARD & MOBILE ═══
document.addEventListener('keydown', e => {
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
  if (e.key === 'Escape') {
    if (npOpen) { closeNowPlaying(); return; }
    closeModal();
    closeCtx();
    return;
  }
  if (e.key === ' ') {
    e.preventDefault();
    togglePlay();
  }
  if (e.key === 'ArrowRight') seekRelative(10);
  if (e.key === 'ArrowLeft')  seekRelative(-10);
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    state.volume = Math.min(1, state.volume + 0.05);
    audio.volume = state.volume;
    updateVolumeUI();
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    state.volume = Math.max(0, state.volume - 0.05);
    audio.volume = state.volume;
    updateVolumeUI();
  }
  if (e.key === 'n' || e.key === 'N') nextSong();
  if (e.key === 'p' || e.key === 'P') prevSong();
  if (e.key === 's' || e.key === 'S') toggleShuffle();
  if ((e.key === 'l' || e.key === 'L') && state.current) toggleLike(state.current.id);
});

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  let overlay = document.getElementById('sidebarOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'sidebarOverlay';
    overlay.onclick = toggleSidebar;
    document.body.appendChild(overlay);
  }
  sidebar?.classList.toggle('open');
  overlay.classList.toggle('show');
}

// ═══ 17. PROGRESS BAR DRAGGING ═══
let scrubbing = false;
let npScrubbing = false;

function initProgressDrag() {
  // Main Player Progress Bar
  const bar = document.getElementById('progressBar');
  if (bar) {
    const handle = (e) => {
      const rect = bar.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const targetTime = pct * (audio.duration || 0);
      audio.currentTime = targetTime;
      const pctStr = (pct * 100) + '%';
      const fill = document.getElementById('progressFill');
      const thumb = document.getElementById('progressThumb');
      const curTime = document.getElementById('curTime');
      if (fill) fill.style.width = pctStr;
      if (thumb) thumb.style.left = pctStr;
      if (curTime) curTime.textContent = fmtTime(targetTime);
    };
    bar.addEventListener('mousedown', (e) => { scrubbing = true; handle(e); });
    document.addEventListener('mousemove', (e) => { if (scrubbing) handle(e); });
    document.addEventListener('mouseup', () => { scrubbing = false; });
    bar.addEventListener('touchstart', (e) => { scrubbing = true; handle(e); }, { passive: true });
    document.addEventListener('touchmove', (e) => { if (scrubbing) handle(e); }, { passive: true });
    document.addEventListener('touchend', () => { scrubbing = false; });
  }

  // Now Playing Overlay Progress Bar
  const npBar = document.getElementById('npProgressBar');
  if (npBar) {
    const handleNp = (e) => {
      const rect = npBar.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const targetTime = pct * (audio.duration || 0);
      audio.currentTime = targetTime;
      const pctStr = (pct * 100) + '%';
      const fill = document.getElementById('npProgressFill');
      const thumb = document.getElementById('npProgressThumb');
      const curTime = document.getElementById('npCurTime');
      if (fill) fill.style.width = pctStr;
      if (thumb) thumb.style.left = pctStr;
      if (curTime) curTime.textContent = fmtTime(targetTime);
    };
    npBar.addEventListener('mousedown', (e) => { npScrubbing = true; handleNp(e); });
    document.addEventListener('mousemove', (e) => { if (npScrubbing) handleNp(e); });
    document.addEventListener('mouseup', () => { npScrubbing = false; });
    npBar.addEventListener('touchstart', (e) => { npScrubbing = true; handleNp(e); }, { passive: true });
    document.addEventListener('touchmove', (e) => { if (npScrubbing) handleNp(e); }, { passive: true });
    document.addEventListener('touchend', () => { npScrubbing = false; });
  }
}

// ═══ 18. UTILITIES ═══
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
  return String(str || '').replace(/'/g, "\\'");
}

function updateVolumeUI() {
  const pct = (state.volume * 100) + '%';
  const volFill = document.getElementById('volFill');
  const npVolFill = document.getElementById('npVolFill');
  if (volFill) volFill.style.width = pct;
  if (npVolFill) npVolFill.style.width = pct;
}

function updateMediaSession(song) {
  if (!('mediaSession' in navigator) || !song) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title || 'Unknown Title',
      artist: song.artist || 'Unknown Artist',
      album: song.album || 'Unknown Album',
      artwork: song.cover ? [
        { src: song.cover, sizes: '96x96', type: 'image/jpeg' },
        { src: song.cover, sizes: '128x128', type: 'image/jpeg' },
        { src: song.cover, sizes: '192x192', type: 'image/jpeg' },
        { src: song.cover, sizes: '256x256', type: 'image/jpeg' },
        { src: song.cover, sizes: '384x384', type: 'image/jpeg' },
        { src: song.cover, sizes: '512x512', type: 'image/jpeg' }
      ] : []
    });

    navigator.mediaSession.setActionHandler('play', () => togglePlay());
    navigator.mediaSession.setActionHandler('pause', () => togglePlay());
    navigator.mediaSession.setActionHandler('previoustrack', () => prevSong());
    navigator.mediaSession.setActionHandler('nexttrack', () => nextSong());
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime != null) audio.currentTime = details.seekTime;
    });
    navigator.mediaSession.setActionHandler('seekbackward', (details) => {
      seekRelative(-(details.seekOffset || 10));
    });
    navigator.mediaSession.setActionHandler('seekforward', (details) => {
      seekRelative(details.seekOffset || 10);
    });
  } catch (err) {
    console.debug('MediaSession setup warning:', err);
  }
}

function updateMediaSessionState() {
  if ('mediaSession' in navigator) {
    navigator.mediaSession.playbackState = state.playing ? 'playing' : 'paused';
  }
}

function initViewClickDelegation() {
  const view = document.getElementById('view');
  if (!view) return;
  view.addEventListener('click', function(e) {
    if (e.target.closest('button, a, .gc-play-overlay')) return;
    const row = e.target.closest('.song-row');
    if (!row) return;
    const songId = row.dataset.id;
    const song = getSongById(songId);
    if (song) playSong(song, state.currentViewQueue || [songId]);
  });

  const modal = document.getElementById('modal');
  if (modal) {
    modal.addEventListener('click', e => {
      if (e.target === modal) closeModal();
    });
  }
  const modalInput = document.getElementById('modalInput');
  if (modalInput) {
    modalInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') confirmModal();
      if (e.key === 'Escape') closeModal();
    });
  }
}

function injectAppStyles() {
  if (document.getElementById('ua-music-injected-styles')) return;
  const style = document.createElement('style');
  style.id = 'ua-music-injected-styles';
  style.textContent = `
    /* Virtual scroll table styles */
    #view.table-view-active {
      display: flex !important;
      flex-direction: column !important;
      overflow: hidden !important;
      padding-bottom: 0 !important;
    }
    .virtual-scroll {
      flex: 1;
      overflow-y: auto;
      position: relative;
      min-height: 0;
      padding-bottom: 24px;
    }
    .virtual-spacer {
      position: relative;
      width: 100%;
    }
    .virtual-body {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      will-change: transform;
    }
    .song-table-header {
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }
    .song-table-header th {
      padding: 6px 8px 10px;
    }
    .song-row {
      height: 52px;
      box-sizing: border-box;
    }

    /* Skeleton Loading */
    @keyframes skeletonShimmer {
      0% { opacity: 0.35; background-color: var(--bg4); }
      50% { opacity: 0.75; background-color: var(--bg5); }
      100% { opacity: 0.35; background-color: var(--bg4); }
    }
    .skeleton {
      border-radius: 4px;
      animation: skeletonShimmer 1.5s ease-in-out infinite;
    }
    .skeleton-row {
      pointer-events: none;
    }

    /* Grid Card Play Overlay */
    .gc-play-overlay {
      position: absolute;
      right: 18px;
      bottom: 50px;
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: var(--red);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 14px rgba(0,0,0,0.5);
      opacity: 0;
      transform: translateY(8px);
      transition: all 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);
      z-index: 5;
      cursor: pointer;
    }
    .grid-card:hover .gc-play-overlay {
      opacity: 1;
      transform: translateY(0);
    }
    .gc-play-overlay:hover {
      background: var(--red2) !important;
      transform: scale(1.1) !important;
      box-shadow: 0 6px 20px var(--red-glow);
    }
    .gc-play-overlay svg {
      margin-left: 2px;
    }

    /* Back Button */
    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 500;
      color: var(--text3);
      padding: 5px 12px;
      border-radius: var(--radius);
      background: var(--bg3);
      border: 1px solid var(--border2);
      cursor: pointer;
      transition: all 0.15s;
      margin-bottom: 8px;
    }
    .back-btn:hover {
      background: var(--bg4);
      color: var(--text);
      border-color: var(--border-red);
    }
    .back-btn svg {
      width: 14px;
      height: 14px;
    }

    /* Sidebar Overlay (Mobile) */
    #sidebarOverlay {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.6);
      backdrop-filter: blur(2px);
      z-index: 140;
      opacity: 0;
      transition: opacity 0.25s ease;
      pointer-events: none;
    }
    #sidebarOverlay.show {
      display: block;
      opacity: 1;
      pointer-events: auto;
    }

    /* SVG alignments */
    .like-btn svg, .player-like svg, .np-like-btn svg {
      display: inline-block;
      vertical-align: middle;
    }
    .cover-ph svg, .player-cover-ph svg, .details-cover-ph svg, .gc-cover-ph svg, #npArtPh svg {
      display: block;
      margin: auto;
      opacity: 0.6;
    }
    .pl-icon svg {
      display: block;
      margin: auto;
      opacity: 0.7;
    }
    #npAlbum svg {
      display: inline-block;
      vertical-align: -2px;
      width: 14px;
      height: 14px;
      margin-right: 4px;
    }
  `;
  document.head.appendChild(style);
}

// ═══ 19. BOOT ═══
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
