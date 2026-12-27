import type { Song } from '../types/music';

export interface LyricLine {
  time: number; // seconds
  text: string;
}

export interface LyricsResult {
  source: 'lrclib-synced' | 'lrclib-plain' | 'embedded-plain' | 'none';
  synced: LyricLine[] | null;
  plain: string | null;
  fetchedAt: number;
}

interface CacheMap {
  [key: string]: LyricsResult;
}

interface LrclibTrack {
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

const CACHE_KEY = 'ua-music-lyrics-cache-v1';
const MAX_CACHE_ENTRIES = 260;
const NOT_FOUND_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const LRCLIB_BASE = 'https://lrclib.net/api';
const CLIENT_HEADER = 'UA-Music/2.0 (https://github.com/UmerAzmi/ua-music-2.0)';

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
 * so fallback LRCLIB searches match far more songs.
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

function buildResultFromTrack(track: LrclibTrack): LyricsResult | null {
  if (track.syncedLyrics && track.syncedLyrics.trim()) {
    const parsed = parseLrc(track.syncedLyrics);
    if (parsed.length > 0) {
      return {
        source: 'lrclib-synced',
        synced: parsed,
        plain: track.plainLyrics?.trim() || null,
        fetchedAt: Date.now(),
      };
    }
  }
  if (track.plainLyrics && track.plainLyrics.trim()) {
    return {
      source: 'lrclib-plain',
      synced: null,
      plain: track.plainLyrics.trim(),
      fetchedAt: Date.now(),
    };
  }
  return null;
}

function pickBestSearchMatch(results: LrclibTrack[], duration?: number): LrclibTrack | null {
  if (!Array.isArray(results) || results.length === 0) return null;

  const synced = results.filter((r) => Boolean(r.syncedLyrics && r.syncedLyrics.trim()));
  const pool = synced.length > 0 ? synced : results.filter((r) => Boolean(r.plainLyrics && r.plainLyrics.trim()));
  if (!pool.length) return null;

  if (!duration || duration <= 0) return pool[0];

  return [...pool].sort((a, b) => {
    const diffA = Math.abs((a.duration || duration) - duration);
    const diffB = Math.abs((b.duration || duration) - duration);
    return diffA - diffB;
  })[0];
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

/**
 * Always queries LRCLIB first so even tracks with embedded plain lyrics can get
 * time-synced lyrics. Falls back to LRCLIB plain lyrics, then embedded song.lyrics.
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

  // 1) Exact metadata lookup
  if (rawTitle && rawArtist) {
    const params = new URLSearchParams({
      track_name: rawTitle,
      artist_name: rawArtist,
    });
    if (song.album) params.set('album_name', song.album);
    if (dur > 0) params.set('duration', String(dur));

    const exact = await fetchJson<LrclibTrack>(`${LRCLIB_BASE}/get?${params.toString()}`, options?.signal);
    if (exact) {
      const parsed = buildResultFromTrack(exact);
      if (parsed && parsed.source === 'lrclib-synced') {
        const cache = readCache();
        cache[key] = parsed;
        writeCache(cache);
        return parsed;
      }
      // Hold onto plain result while checking search for a synced version
      if (parsed && parsed.source === 'lrclib-plain') {
        const searchParams = new URLSearchParams({
          track_name: cleanTitle,
          artist_name: cleanArtist,
        });
        const list = await fetchJson<LrclibTrack[]>(`${LRCLIB_BASE}/search?${searchParams.toString()}`, options?.signal);
        const best = list ? pickBestSearchMatch(list, dur) : null;
        const bestParsed = best ? buildResultFromTrack(best) : null;
        const chosen = bestParsed?.source === 'lrclib-synced' ? bestParsed : parsed;
        const cache = readCache();
        cache[key] = chosen;
        writeCache(cache);
        return chosen;
      }
    }
  }

  // 2) Cleaned artist + title search
  if (cleanTitle) {
    const searchParams = new URLSearchParams({ track_name: cleanTitle });
    if (cleanArtist) searchParams.set('artist_name', cleanArtist);

    const list = await fetchJson<LrclibTrack[]>(`${LRCLIB_BASE}/search?${searchParams.toString()}`, options?.signal);
    const best = list ? pickBestSearchMatch(list, dur) : null;
    const parsed = best ? buildResultFromTrack(best) : null;
    if (parsed) {
      const cache = readCache();
      cache[key] = parsed;
      writeCache(cache);
      return parsed;
    }

    // 3) Broad q= fallback (catches mis-tagged feat/remix/Hindi transliterations)
    const q = `${cleanTitle} ${cleanArtist}`.trim();
    const broadList = await fetchJson<LrclibTrack[]>(
      `${LRCLIB_BASE}/search?q=${encodeURIComponent(q)}`,
      options?.signal
    );
    const broadBest = broadList ? pickBestSearchMatch(broadList, dur) : null;
    const broadParsed = broadBest ? buildResultFromTrack(broadBest) : null;
    if (broadParsed) {
      const cache = readCache();
      cache[key] = broadParsed;
      writeCache(cache);
      return broadParsed;
    }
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
