import { ID3Writer } from 'browser-id3-writer';
import JSZip from 'jszip';
import type { Song } from '../types/music';

export interface ParsedMp3Meta {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  track: string;
  duration: number;
  coverBlob: Blob | null;
}

export interface StagedTrack {
  localId: string;
  fileNameOriginal: string;
  rawBuffer: ArrayBuffer;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  track: string;
  duration: number;
  outputBaseName: string; // e.g. "Harry Styles - Sign of the Times"
  coverBlob: Blob | null;
  coverPreviewUrl: string | null;
  coverChanged: boolean;
  palette: [string, string];
  mode: 'new' | 'update';
  matchedSongId: string | null;
  mp3Url: string;
  coverUrl: string;
  bumpCoverVersion: boolean;
  applied: boolean;
  isMp3: boolean;
}

export function sanitizeFilenamePart(value: string): string {
  return value
    .replace(/\u2014|\u2013/g, '-')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\.+$/g, '')
    .trim();
}

export function buildBaseFilename(artist: string, title: string, fallback = 'Untitled Track'): string {
  const cleanArtist = sanitizeFilenamePart(artist);
  const cleanTitle = sanitizeFilenamePart(title);
  if (cleanArtist && cleanTitle) return `${cleanArtist} - ${cleanTitle}`;
  return cleanTitle || cleanArtist || sanitizeFilenamePart(fallback) || 'Untitled Track';
}

export function normalizeCompare(value: string | undefined | null): string {
  return (value || '')
    .toLowerCase()
    .replace(/\.(mp3|m4a|flac|wav|ogg|jpg|jpeg|png)$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function makeSongId(artist: string, title: string): string {
  const slug = `${artist}-${title}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${slug || 'track'}-${rand}`;
}

export function detectR2BaseUrls(songs: Song[]): { musicBase: string; coverBase: string } {
  let musicBase = '';
  let coverBase = '';
  for (const s of songs) {
    if (!musicBase && s.url) {
      const m = s.url.match(/^(https?:\/\/[^?#]+\/Music\/)/i);
      if (m) musicBase = m[1];
    }
    if (!coverBase && s.cover) {
      const m = s.cover.match(/^(https?:\/\/[^?#]+\/covers\/)/i);
      if (m) coverBase = m[1];
    }
    if (musicBase && coverBase) break;
  }
  return { musicBase, coverBase };
}

export function encodeFileUrl(base: string, filename: string): string {
  if (!base) return '';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return `${cleanBase}${encodeURIComponent(filename)}`;
}

export function bumpCoverUrlVersion(url: string): string {
  if (!url) return '';
  const [base, query = ''] = url.split('?');
  const params = new URLSearchParams(query);
  const current = parseInt(params.get('v') || '1', 10);
  params.set('v', String(Number.isFinite(current) && current >= 1 ? current + 1 : 2));
  return `${base}?${params.toString()}`;
}

function readSynchsafe(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function stripUnsync(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    out.push(bytes[i]);
    if (bytes[i] === 0xff && i + 1 < bytes.length && bytes[i + 1] === 0x00) {
      i++;
    }
  }
  return new Uint8Array(out) as Uint8Array<ArrayBuffer>;
}

function decodeText(encodingByte: number, data: Uint8Array): string {
  if (data.length === 0) return '';
  let decoded = '';
  try {
    if (encodingByte === 0) {
      decoded = new TextDecoder('iso-8859-1').decode(data);
    } else if (encodingByte === 1) {
      // UTF-16 with BOM
      if (data.length >= 2 && data[0] === 0xff && data[1] === 0xfe) {
        decoded = new TextDecoder('utf-16le').decode(data.subarray(2));
      } else if (data.length >= 2 && data[0] === 0xfe && data[1] === 0xff) {
        decoded = new TextDecoder('utf-16be').decode(data.subarray(2));
      } else {
        decoded = new TextDecoder('utf-16le').decode(data);
      }
    } else if (encodingByte === 2) {
      decoded = new TextDecoder('utf-16be').decode(data);
    } else {
      decoded = new TextDecoder('utf-8').decode(data);
    }
  } catch {
    decoded = new TextDecoder('iso-8859-1').decode(data);
  }
  return decoded.replace(/\u0000+$/g, '').replace(/\u0000/g, ' / ').trim();
}

function cleanGenreString(raw: string): string {
  // Strip ID3v1 numeric genre wrapper like "(13)Pop" -> "Pop"
  const cleaned = raw.replace(/^\(\d+\)\s*/, '').trim();
  return cleaned;
}

function parseApicFrame(payload: Uint8Array, isV22: boolean): Blob | null {
  if (payload.length < 4) return null;
  const encoding = payload[0];
  let idx = 1;
  let mime = 'image/jpeg';

  if (isV22) {
    const fmt = String.fromCharCode(payload[1], payload[2], payload[3]).toUpperCase();
    mime = fmt === 'PNG' ? 'image/png' : 'image/jpeg';
    idx = 4;
  } else {
    const mimeEnd = payload.indexOf(0, idx);
    if (mimeEnd === -1) return null;
    const rawMime = new TextDecoder('iso-8859-1').decode(payload.subarray(idx, mimeEnd)).trim();
    if (rawMime) mime = rawMime.startsWith('image/') ? rawMime : `image/${rawMime.toLowerCase()}`;
    idx = mimeEnd + 1;
  }

  if (idx >= payload.length) return null;
  // skip picture type byte
  idx += 1;

  // skip null-terminated description
  if (encoding === 1 || encoding === 2) {
    while (idx + 1 < payload.length) {
      if (payload[idx] === 0 && payload[idx + 1] === 0) {
        idx += 2;
        break;
      }
      idx += 2;
    }
  } else {
    const descEnd = payload.indexOf(0, idx);
    idx = descEnd === -1 ? idx : descEnd + 1;
  }

  if (idx >= payload.length) return null;
  const imageBytes = payload.slice(idx);
  if (imageBytes.length < 16) return null;
  return new Blob([imageBytes], { type: mime });
}

function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    let done = false;
    const finish = (sec: number) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(sec) && sec > 0 ? Math.round(sec) : 0);
    };
    const timer = window.setTimeout(() => finish(0), 3500);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(0);
    };
    audio.src = url;
  });
}

function stripExistingId3Tags(buffer: ArrayBuffer): ArrayBuffer {
  let bytes = new Uint8Array(buffer);
  // Strip ID3v2 header(s) from start
  while (bytes.length >= 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, 10);
    const tagSize = readSynchsafe(view, 6);
    const footer = (bytes[5] & 0x10) !== 0 ? 10 : 0;
    const cut = 10 + tagSize + footer;
    if (cut >= bytes.length) break;
    bytes = bytes.subarray(cut);
  }
  // Strip ID3v1 footer from end
  if (
    bytes.length >= 128 &&
    bytes[bytes.length - 128] === 0x54 &&
    bytes[bytes.length - 127] === 0x41 &&
    bytes[bytes.length - 126] === 0x47
  ) {
    bytes = bytes.subarray(0, bytes.length - 128);
  }
  return bytes.slice().buffer;
}

export async function readMp3Metadata(file: File): Promise<{ meta: ParsedMp3Meta; buffer: ArrayBuffer }> {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  let title = '';
  let artist = '';
  let album = '';
  let year = '';
  let genre = '';
  let track = '';
  let coverBlob: Blob | null = null;

  // Parse ID3v2.2 / v2.3 / v2.4
  if (bytes.length >= 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    const major = bytes[3];
    const flags = bytes[5];
    const headerSize = readSynchsafe(view, 6);
    const tagEnd = Math.min(bytes.length, 10 + headerSize);
    let tagData = bytes.subarray(10, tagEnd);
    if (major <= 3 && (flags & 0x80) !== 0) {
      tagData = stripUnsync(tagData);
    }
    const tagView = new DataView(tagData.buffer, tagData.byteOffset, tagData.byteLength);

    let offset = 0;
    // Skip extended header if present
    if ((flags & 0x40) !== 0 && tagData.length >= 4) {
      const extSize =
        major === 4 ? readSynchsafe(tagView, 0) : tagView.getUint32(0, false);
      offset = major === 4 ? extSize : extSize + 4;
    }

    const isV22 = major === 2;
    const frameHeaderLen = isV22 ? 6 : 10;

    while (offset + frameHeaderLen <= tagData.length) {
      if (tagData[offset] === 0) break;
      const id = String.fromCharCode(
        ...tagData.subarray(offset, offset + (isV22 ? 3 : 4))
      );
      let frameSize = 0;
      let frameFlags = 0;

      if (isV22) {
        frameSize =
          (tagData[offset + 3] << 16) |
          (tagData[offset + 4] << 8) |
          tagData[offset + 5];
      } else {
        frameSize =
          major === 4
            ? readSynchsafe(tagView, offset + 4)
            : tagView.getUint32(offset + 4, false);
        frameFlags = tagView.getUint16(offset + 8, false);
      }

      if (frameSize <= 0 || offset + frameHeaderLen + frameSize > tagData.length) {
        break;
      }

      let payload = tagData.subarray(
        offset + frameHeaderLen,
        offset + frameHeaderLen + frameSize
      );
      if (major === 4 && (frameFlags & 0x0002) !== 0) {
        payload = stripUnsync(payload);
      }
      if (major === 4 && (frameFlags & 0x0001) !== 0 && payload.length > 4) {
        payload = payload.subarray(4);
      }

      if (id === 'TIT2' || id === 'TT2') {
        title = title || decodeText(payload[0], payload.subarray(1));
      } else if (id === 'TPE1' || id === 'TP1') {
        artist = artist || decodeText(payload[0], payload.subarray(1));
      } else if (id === 'TALB' || id === 'TAL') {
        album = album || decodeText(payload[0], payload.subarray(1));
      } else if (id === 'TDRC' || id === 'TYER' || id === 'TYE') {
        const rawYear = decodeText(payload[0], payload.subarray(1));
        const ym = rawYear.match(/\d{4}/);
        if (ym && !year) year = ym[0];
      } else if (id === 'TCON' || id === 'TCO') {
        genre = genre || cleanGenreString(decodeText(payload[0], payload.subarray(1)));
      } else if (id === 'TRCK' || id === 'TRK') {
        track = track || decodeText(payload[0], payload.subarray(1)).split('/')[0].trim();
      } else if ((id === 'APIC' || id === 'PIC') && !coverBlob) {
        coverBlob = parseApicFrame(payload, isV22);
      }

      offset += frameHeaderLen + frameSize;
    }
  }

  // Fallback: ID3v1 footer
  if (
    bytes.length >= 128 &&
    bytes[bytes.length - 128] === 0x54 &&
    bytes[bytes.length - 127] === 0x41 &&
    bytes[bytes.length - 126] === 0x47
  ) {
    const dec = new TextDecoder('iso-8859-1');
    const base = bytes.length - 128;
    const rd = (start: number, len: number) =>
      dec.decode(bytes.subarray(base + start, base + start + len)).replace(/\u0000+$/g, '').trim();
    if (!title) title = rd(3, 30);
    if (!artist) artist = rd(33, 30);
    if (!album) album = rd(63, 30);
    if (!year) {
      const y = rd(93, 4);
      if (/^\d{4}$/.test(y)) year = y;
    }
  }

  // Fallback from filename ("Artist - Title.mp3")
  if (!title || !artist) {
    const stem = file.name.replace(/\.[^.]+$/, '').replace(/\s+/g, ' ').trim();
    const parts = stem.split(/\s+-\s+/);
    if (parts.length >= 2) {
      if (!artist) artist = parts[0].trim();
      if (!title) title = parts.slice(1).join(' - ').trim();
    } else if (!title) {
      title = stem;
    }
  }

  const duration = await readAudioDuration(file);

  return {
    buffer,
    meta: { title, artist, album, year, genre, track, duration, coverBlob },
  };
}

export async function convertImageToJpeg(input: Blob, maxSize = 1000): Promise<Blob> {
  const url = URL.createObjectURL(input);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode cover image.'));
      el.src = url;
    });
    const ratio = Math.min(1, maxSize / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round(img.naturalWidth * ratio));
    const h = Math.max(1, Math.round(img.naturalHeight * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return input;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9)
    );
    return blob || input;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function colorDist(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Extract two balanced dominant/vibrant hex colors from an album cover image
 * using quantized canvas sampling.
 */
export async function extractPaletteFromBlob(blob: Blob | null): Promise<[string, string]> {
  if (!blob) return ['#e11d48', '#fb7185'];
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = url;
    });

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return ['#e11d48', '#fb7185'];
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    interface Bucket {
      r: number;
      g: number;
      b: number;
      count: number;
      satSum: number;
    }
    const buckets = new Map<string, Bucket>();

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 180) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const [, sat, lum] = rgbToHsl(r, g, b);
      // Skip near-pure black and near-pure white backgrounds
      if (lum < 0.08 || lum > 0.92) continue;

      const rq = Math.round(r / 24) * 24;
      const gq = Math.round(g / 24) * 24;
      const bq = Math.round(b / 24) * 24;
      const key = `${rq},${gq},${bq}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.r += r;
        existing.g += g;
        existing.b += b;
        existing.count += 1;
        existing.satSum += sat;
      } else {
        buckets.set(key, { r, g, b, count: 1, satSum: sat });
      }
    }

    const candidates = Array.from(buckets.values())
      .map((b) => {
        const avg: [number, number, number] = [b.r / b.count, b.g / b.count, b.b / b.count];
        const avgSat = b.satSum / b.count;
        const score = b.count * (0.45 + avgSat * 2.1);
        return { avg, score, avgSat, count: b.count };
      })
      .sort((a, b) => b.score - a.score);

    if (candidates.length === 0) return ['#64748b', '#94a3b8'];

    const primary = candidates[0].avg;
    let secondary = candidates[1]?.avg ?? primary;
    for (const c of candidates.slice(1)) {
      if (colorDist(primary, c.avg) >= 58) {
        secondary = c.avg;
        break;
      }
    }

    if (colorDist(primary, secondary) < 28) {
      secondary = [
        Math.min(255, primary[0] + 42),
        Math.min(255, primary[1] + 28),
        Math.min(255, primary[2] + 36),
      ];
    }

    return [rgbToHex(...primary), rgbToHex(...secondary)];
  } catch {
    return ['#e11d48', '#fb7185'];
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function rewriteMp3WithMetadata(track: StagedTrack): Promise<Blob> {
  if (!track.isMp3) {
    return new Blob([track.rawBuffer], { type: 'audio/mpeg' });
  }
  const cleanAudio = stripExistingId3Tags(track.rawBuffer);
  const writer = new ID3Writer(cleanAudio);

  if (track.title.trim()) writer.setFrame('TIT2', track.title.trim());
  if (track.artist.trim()) writer.setFrame('TPE1', [track.artist.trim()]);
  if (track.album.trim()) writer.setFrame('TALB', track.album.trim());
  if (/^\d{4}$/.test(track.year.trim())) {
    writer.setFrame('TYER', parseInt(track.year.trim(), 10));
  }
  if (track.genre.trim()) writer.setFrame('TCON', [track.genre.trim()]);
  if (track.track.trim()) writer.setFrame('TRCK', track.track.trim());

  if (track.coverBlob) {
    const jpegBlob =
      track.coverBlob.type === 'image/jpeg'
        ? track.coverBlob
        : await convertImageToJpeg(track.coverBlob);
    const coverBytes = await jpegBlob.arrayBuffer();
    writer.setFrame('APIC', {
      type: 3,
      data: coverBytes,
      description: 'Cover',
    });
  }

  writer.addTag();
  return writer.getBlob();
}

export function getCoverExportFilename(track: Pick<StagedTrack, 'mode' | 'coverUrl' | 'outputBaseName'>): string {
  if (track.mode === 'update' && track.coverUrl) {
    const cleanUrl = track.coverUrl.split('?')[0].split('#')[0];
    const match = cleanUrl.match(/\/covers\/([^/]+)$/i);
    if (match) {
      try {
        const decoded = decodeURIComponent(match[1]).trim();
        if (decoded) return decoded;
      } catch {
        // Fallback below
      }
    }
  }
  const cleanBase = track.outputBaseName.replace(/\.(mp3|m4a|flac|wav|ogg)+$/i, '').trim() || track.outputBaseName;
  return `${cleanBase}.jpg`;
}

export async function createUploadZip(tracks: StagedTrack[]): Promise<Blob> {
  const zip = new JSZip();
  const musicFolder = zip.folder('Music')!;
  const coversFolder = zip.folder('covers')!;

  for (const t of tracks) {
    const ext = t.isMp3 ? 'mp3' : (t.fileNameOriginal.split('.').pop() || 'mp3').toLowerCase();
    const mp3Blob = await rewriteMp3WithMetadata(t);
    musicFolder.file(`${t.outputBaseName}.${ext}`, mp3Blob);

    if (t.coverBlob) {
      const jpgBlob =
        t.coverBlob.type === 'image/jpeg'
          ? t.coverBlob
          : await convertImageToJpeg(t.coverBlob);
      coversFolder.file(getCoverExportFilename(t), jpgBlob);
    }
  }

  return zip.generateAsync({ type: 'blob', compression: 'STORE' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
