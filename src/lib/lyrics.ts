import type { Song } from '../types/music';

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface LyricCandidate {
  id?: number;
  label: string;
  source: 'lrclib-synced' | 'lrclib-plain';
  synced: LyricLine[] | null;
  plain: string | null;
  duration?: number;
}

export interface LyricsResult {
  source: 'lrclib-synced' | 'lrclib-plain' | 'embedded-plain' | 'none';
  synced: LyricLine[] | null;
  plain: string | null;
  fetchedAt: number;
  /** Unique alternate LRCLIB matches so users can switch versions if a track is mis-matched */
  alternates?: LyricCandidate[];
  activeAltIdx?: number;
}

interface CacheMap {
  [key: string]: LyricsResult;
}

interface LrclibTrack {
  id?: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

// Bumped to v2 so previously poisoned single-hit /api/get entries (e.g. Pray - Sam Smith) re-fetch via consensus matching
const CACHE_KEY = 'ua-music-lyrics-cache-v2';
const MAX_CACHE_ENTRIES = 260;
const NOT_FOUND_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LRCLIB_BASE = 'https://lrclib.net/api';
const CLIENT_HEADER = 'UA-Music/3.0 (https://github.com/UmerAzmi/ua-music)';

function readCache(): CacheMap {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CacheMap) : {};
  } catch {
    return {};
  }
}

function writeCache(map: CacheMap): void {
  try {
    const entries = Object.entries(map);
    if (entries.length > MAX_CACHE_ENTRIES) {
      entries.sort((a, b) => (b[1]?.fetchedAt || 0) - (a[1]?.fetchedAt || 0));
      map = Object.fromEntries(entries.slice(0, MAX_CACHE_ENTRIES));
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function songCacheKey(song: Song): string {
  return `${(song.artist || '').trim().toLowerCase()}::${(song.title || '').trim().toLowerCase()}::${Math.round(song.duration || 0)}`;
}

/**
 * Clean noisy tags like "(feat. Drake)", "ft. Rihanna", "(Official Video)", or "[320]"
 * so LRCLIB searches match far more songs cleanly.
 */
function cleanQueryText(raw: string): string {
  return raw
    .replace(/[\(\[]\s*(?:feat\.?|ft\.?|featuring|official\s*(?:audio|video|music\s*video|lyric\s*video)|lyrics?|audio|video|explicit|clean|remastered.*|deluxe.*|hd|4k|320\s*kbps?)\b[^\)\]]*[\)\]]/gi, '')
    .replace(/\b(?:feat\.?|ft\.?|featuring)\s+[^-\(\[]+$/gi, '')
    .replace(/\s*-\s*(?:remastered|single|radio\s*edit|acoustic|live|bonus\s*track).*$/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function primaryArtist(artist?: string): string {
  if (!artist) return '';
  const cleaned = cleanQueryText(artist);
  return cleaned.split(/\s*(?:,|&|\/|\bx\b|\bwith\b)\s*/i)[0]?.trim() || cleaned;
}

function normalizeText(raw?: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse LRC timestamped lyrics such as "[01:23.45] Line" (supports multiple tags per line).
 */
export function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const rows = lrc.split(/\r?\n/);
  const timeTag = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const row of rows) {
    const matches = [...row.matchAll(timeTag)];
    if (!matches.length) continue;
    const text = row.replace(timeTag, '').trim();
    if (!text) continue;

    for (const m of matches) {
      const mins = parseInt(m[1], 10) || 0;
      const secs = parseInt(m[2], 10) || 0;
      const fracRaw = m[3] || '0';
      const frac =
        fracRaw.length === 1
          ? parseInt(fracRaw, 10) / 10
          : fracRaw.length === 2
          ? parseInt(fracRaw, 10) / 100
          : parseInt(fracRaw, 10) / 1000;
      lines.push({ time: mins * 60 + secs + frac, text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

function candidateFromTrack(track: LrclibTrack): LyricCandidate | null {
  const label = [track.albumName || track.trackName || 'Match', track.duration ? `${Math.round(track.duration)}s` : '']
    .filter(Boolean)
    .join(' · ');

  if (track.syncedLyrics && track.syncedLyrics.trim()) {
    const parsed = parseLrc(track.syncedLyrics);
    if (parsed.length > 0) {
      return {
        id: track.id,
        label,
        source: 'lrclib-synced',
        synced: parsed,
        plain: track.plainLyrics?.trim() || null,
        duration: track.duration,
      };
    }
  }
  if (track.plainLyrics && track.plainLyrics.trim()) {
    return {
      id: track.id,
      label,
      source: 'lrclib-plain',
      synced: null,
      plain: track.plainLyrics.trim(),
      duration: track.duration,
    };
  }
  return null;
}

/**
 * Fingerprint the first ~6 non-empty lyric lines so identical lyrics uploaded under
 * different album editions cluster together and outvote rare poisoned uploads.
 */
function lyricFingerprint(cand: LyricCandidate): string {
  const lines = cand.synced
    ? cand.synced.map((l) => l.text)
    : (cand.plain || '').split(/\r?\n/);
  const sample = lines
    .map((l) => normalizeText(l))
    .filter((l) => l.length > 2)
    .slice(0, 6)
    .join(' ');
  return sample.slice(0, 220);
}

const VARIANT_WORDS = ['remix', 'acoustic', 'live', 'instrumental', 'slowed', 'reverb', 'sped up', 'karaoke', 'cover'];

function rankCandidates(
  results: LrclibTrack[],
  song: Song
): LyricCandidate[] {
  if (!Array.isArray(results) || results.length === 0) return [];

  const targetTitle = normalizeText(cleanQueryText(song.title || ''));
  const targetRawTitle = normalizeText(song.title || '');
  const targetArtist = normalizeText(primaryArtist(song.artist || ''));
  const targetDur = Math.round(song.duration || 0);

  const clusters = new Map<
    string,
    {
      votes: number;
      bestCand: LyricCandidate;
      bestTrack: LrclibTrack;
      bestInnerScore: number;
    }
  >();

  for (const track of results) {
    if (track.instrumental) continue;
    const cand = candidateFromTrack(track);
    if (!cand) continue;
    const fp = lyricFingerprint(cand);
    if (!fp) continue;

    const cTitle = normalizeText(cleanQueryText(track.trackName || ''));
    const cRawTitle = normalizeText(track.trackName || '');
    const cArtist = normalizeText(track.artistName || '');

    let innerScore = 0;
    if (cand.source === 'lrclib-synced') innerScore += 30;
    if (targetDur > 0 && track.duration) {
      const diff = Math.abs(track.duration - targetDur);
      if (diff <= 3) innerScore += 35;
      else if (diff <= 8) innerScore += 24;
      else if (diff <= 15) innerScore += 10;
      else innerScore -= Math.min(40, diff * 0.8);
    }
    if (targetArtist && cArtist) {
      if (cArtist === targetArtist) innerScore += 25;
      else if (cArtist.includes(targetArtist) || targetArtist.includes(cArtist)) innerScore += 14;
      else innerScore -= 20;
    }
    if (targetTitle && cTitle) {
      if (cTitle === targetTitle) innerScore += 22;
      else if (cTitle.includes(targetTitle) || targetTitle.includes(cTitle)) innerScore += 10;
      else innerScore -= 25;
    }
    for (const w of VARIANT_WORDS) {
      const songHas = targetRawTitle.includes(w);
      const trackHas = cRawTitle.includes(w);
      if (songHas && trackHas) innerScore += 18;
      else if (!songHas && trackHas) innerScore -= 28;
    }

    const existing = clusters.get(fp);
    if (!existing) {
      clusters.set(fp, { votes: 1, bestCand: cand, bestTrack: track, bestInnerScore: innerScore });
    } else {
      existing.votes += 1;
      if (innerScore > existing.bestInnerScore) {
        existing.bestCand = cand;
        existing.bestTrack = track;
        existing.bestInnerScore = innerScore;
      }
    }
  }

  // Consensus score: strongly rewards lyrics shared by multiple LRCLIB editions
  // (e.g. Pray - Sam Smith: 9 editions agree vs 1 poisoned upload under album "Pray")
  const ranked = [...clusters.values()].sort((a, b) => {
    const scoreA = a.bestInnerScore + Math.min(a.votes, 8) * 14;
    const scoreB = b.bestInnerScore + Math.min(b.votes, 8) * 14;
    return scoreB - scoreA;
  });

  return ranked.slice(0, 4).map((r) => r.bestCand);
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal,
      headers: {
        'X-User-Agent': CLIENT_HEADER,
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    return null;
  }
}

export function getCachedLyrics(song: Song): LyricsResult | null {
  const key = songCacheKey(song);
  const map = readCache();
  const entry = map[key];
  if (!entry) return null;
  if (entry.source === 'none' && Date.now() - entry.fetchedAt > NOT_FOUND_TTL_MS) {
    return null;
  }
  return entry;
}

export function saveSelectedLyricsAlternate(song: Song, result: LyricsResult, altIdx: number): LyricsResult {
  const alts = result.alternates || [];
  const chosen = alts[altIdx];
  if (!chosen) return result;
  const updated: LyricsResult = {
    source: chosen.source,
    synced: chosen.synced,
    plain: chosen.plain,
    fetchedAt: Date.now(),
    alternates: alts,
    activeAltIdx: altIdx,
  };
  const cache = readCache();
  cache[songCacheKey(song)] = updated;
  writeCache(cache);
  return updated;
}

/**
 * Uses consensus ranking across LRCLIB search results so a single bad/mis-tagged
 * upload can't override the true lyrics. Keeps up to 4 unique alternates in cache
 * for instant 1-tap switching if a track has multiple versions (e.g. Remix vs Original).
 */
export async function fetchLyricsForSong(
  song: Song,
  options?: { force?: boolean; signal?: AbortSignal }
): Promise<LyricsResult> {
  const key = songCacheKey(song);
  if (!options?.force) {
    const cached = getCachedLyrics(song);
    if (cached) return cached;
  }

  const rawTitle = (song.title || '').trim();
  const rawArtist = (song.artist || '').trim();
  const cleanTitle = cleanQueryText(rawTitle) || rawTitle;
  const cleanArtist = primaryArtist(rawArtist) || rawArtist;
  const dur = Math.round(song.duration || 0);

  let pool: LrclibTrack[] = [];

  // 1) Primary structured search (1 fast request + enables consensus voting across editions!)
  if (cleanTitle) {
    const searchParams = new URLSearchParams({ track_name: cleanTitle });
    if (cleanArtist) searchParams.set('artist_name', cleanArtist);
    const list = await fetchJson<LrclibTrack[]>(`${LRCLIB_BASE}/search?${searchParams.toString()}`, options?.signal);
    if (Array.isArray(list) && list.length > 0) {
      pool = list;
    }
  }

  // 2) Broad q= fallback (catches mis-tagged feat/remix/Hindi transliterations)
  if (pool.length === 0 && cleanTitle) {
    const q = `${cleanTitle} ${cleanArtist}`.trim();
    const broadList = await fetchJson<LrclibTrack[]>(
      `${LRCLIB_BASE}/search?q=${encodeURIComponent(q)}`,
      options?.signal
    );
    if (Array.isArray(broadList) && broadList.length > 0) {
      pool = broadList;
    }
  }

  // 3) Exact /get fallback only when search returned nothing
  if (pool.length === 0 && rawTitle && rawArtist) {
    const params = new URLSearchParams({ track_name: rawTitle, artist_name: rawArtist });
    if (song.album) params.set('album_name', song.album);
    if (dur > 0) params.set('duration', String(dur));
    const exact = await fetchJson<LrclibTrack>(`${LRCLIB_BASE}/get?${params.toString()}`, options?.signal);
    if (exact) pool = [exact];
  }

  const ranked = rankCandidates(pool, song);
  if (ranked.length > 0) {
    const top = ranked[0];
    const result: LyricsResult = {
      source: top.source,
      synced: top.synced,
      plain: top.plain,
      fetchedAt: Date.now(),
      alternates: ranked.length > 1 ? ranked : undefined,
      activeAltIdx: 0,
    };
    const cache = readCache();
    cache[key] = result;
    writeCache(cache);
    return result;
  }

  // 4) Last resort fallback to embedded plain lyrics only when LRCLIB had nothing
  if (song.lyrics && song.lyrics.trim()) {
    const embedded: LyricsResult = {
      source: 'embedded-plain',
      synced: null,
      plain: song.lyrics.trim(),
      fetchedAt: Date.now(),
    };
    const cache = readCache();
    cache[key] = embedded;
    writeCache(cache);
    return embedded;
  }

  const empty: LyricsResult = {
    source: 'none',
    synced: null,
    plain: null,
    fetchedAt: Date.now(),
  };
  const cache = readCache();
  cache[key] = empty;
  writeCache(cache);
  return empty;
}
