import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderArchive,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  Music2,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Song } from '../../types/music';
import {
  fetchVault,
  reencryptVaultFile,
  unlockVaultForEditing,
  type VaultEditorSession,
} from '../../lib/vault';
import { resolveCoverPalette } from '../../lib/albumColors';
import {
  buildBaseFilename,
  bumpCoverUrlVersion,
  convertImageToJpeg,
  createUploadZip,
  detectR2BaseUrls,
  encodeFileUrl,
  extractPaletteFromBlob,
  getCoverExportFilename,
  makeSongId,
  normalizeCompare,
  readMp3Metadata,
  rewriteMp3WithMetadata,
  sanitizeFilenamePart,
  triggerBlobDownload,
  type StagedTrack,
} from '../../lib/mp3Tools';
import { useTheme } from '../../hooks/useTheme';
import { BrandMark } from '../ui/BrandMark';
import { BracketWaveform } from '../ui/BracketWaveform';
import { ThemeToggle } from '../ui/ThemeToggle';
import { cn, fmtTime } from '../../lib/utils';

type EditorTab = 'upload' | 'library';

function findBestMatch(songs: Song[], artist: string, title: string, baseName: string): Song | null {
  const targetBase = normalizeCompare(baseName);
  const targetArtist = normalizeCompare(artist);
  const targetTitle = normalizeCompare(title);

  // 1. Exact filename match
  for (const s of songs) {
    if (s.filename && normalizeCompare(s.filename) === targetBase && targetBase.length > 2) {
      return s;
    }
  }
  // 2. Exact title + artist match
  if (targetTitle && targetArtist) {
    for (const s of songs) {
      if (normalizeCompare(s.title) === targetTitle && normalizeCompare(s.artist) === targetArtist) {
        return s;
      }
    }
  }
  // 3. Title-only exact match if unique
  if (targetTitle.length >= 4) {
    const titleMatches = songs.filter((s) => normalizeCompare(s.title) === targetTitle);
    if (titleMatches.length === 1) return titleMatches[0];
  }
  return null;
}

export function VaultEditorPage() {
  const { theme, toggleTheme } = useTheme();

  // Auth / session state (owner passphrase only, never auto-unlocked from localStorage)
  const [passphrase, setPassphrase] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [authError, setAuthError] = useState('');
  const [session, setSession] = useState<VaultEditorSession | null>(null);

  // Working library state
  const [librarySongs, setLibrarySongs] = useState<Song[]>([]);
  const [dirtyLibrary, setDirtyLibrary] = useState(false);
  const [activeTab, setActiveTab] = useState<EditorTab>('upload');
  const [vaultDownloaded, setVaultDownloaded] = useState(false);
  const [suggestedCommit, setSuggestedCommit] = useState('');
  const [copiedCommit, setCopiedCommit] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' | 'info' } | null>(null);

  // Upload staging queue
  const [staged, setStaged] = useState<StagedTrack[]>([]);
  const [parsingFiles, setParsingFiles] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);
  const [exportingVault, setExportingVault] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Library browser state
  const [libQuery, setLibQuery] = useState('');
  const [libLimit, setLibLimit] = useState(60);
  const [editingSong, setEditingSong] = useState<Song | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Track object URLs so we revoke them on unmount
  const previewUrlsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  const flash = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    setNotice({ text, tone });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 4000);
  }, []);

  const r2Bases = useMemo(() => detectR2BaseUrls(librarySongs), [librarySongs]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphrase.trim() || unlocking) return;
    setUnlocking(true);
    setAuthError('');
    try {
      const vault = await fetchVault();
      if (!vault) {
        throw new Error('Could not load library.vault.');
      }
      const nextSession = await unlockVaultForEditing(vault, passphrase);
      setSession(nextSession);
      setLibrarySongs(nextSession.songs);
      setDirtyLibrary(false);
      setPassphrase('');
      flash(`Unlocked ${nextSession.songs.length} tracks as ${nextSession.slotId}.`, 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unlock failed.');
    } finally {
      setUnlocking(false);
    }
  };

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) =>
        /\.(mp3|m4a|flac|wav|ogg)$/i.test(f.name) || f.type.startsWith('audio/')
      );
      if (files.length === 0) {
        flash('Drop audio files (.mp3 recommended for tag & cover rewriting).', 'error');
        return;
      }

      setParsingFiles(true);
      const added: StagedTrack[] = [];
      for (const file of files) {
        try {
          const isMp3 = /\.mp3$/i.test(file.name) || file.type === 'audio/mpeg';
          const { meta, buffer } = await readMp3Metadata(file);
          const artist = meta.artist || '';
          const title = meta.title || file.name.replace(/\.[^.]+$/, '');
          const baseName = buildBaseFilename(artist, title, file.name.replace(/\.[^.]+$/, ''));

          let coverBlob: Blob | null = null;
          let coverPreviewUrl: string | null = null;
          if (meta.coverBlob) {
            coverBlob = await convertImageToJpeg(meta.coverBlob);
            coverPreviewUrl = URL.createObjectURL(coverBlob);
            previewUrlsRef.current.add(coverPreviewUrl);
          }

          const palette = await extractPaletteFromBlob(coverBlob);
          const match = findBestMatch(librarySongs, artist, title, baseName);
          const ext = isMp3 ? 'mp3' : (file.name.split('.').pop() || 'mp3').toLowerCase();

          const defaultMp3Url = match?.url || encodeFileUrl(r2Bases.musicBase, `${baseName}.${ext}`);
          const defaultCoverUrl = match?.cover
            ? match.cover
            : coverBlob
              ? encodeFileUrl(r2Bases.coverBase, `${baseName}.jpg`)
              : '';

          added.push({
            localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            fileNameOriginal: file.name,
            rawBuffer: buffer,
            title,
            artist,
            album: meta.album || match?.album || '',
            year: meta.year || match?.year || '',
            genre: meta.genre || match?.genre || '',
            track: meta.track || match?.track || '',
            duration: meta.duration || match?.duration || 0,
            outputBaseName: match?.filename
              ? sanitizeFilenamePart(match.filename.replace(/\.[^.]+$/, ''))
              : baseName,
            coverBlob,
            coverPreviewUrl,
            coverChanged: false,
            palette: palette || match?.palette || ['#e11d48', '#fb7185'],
            mode: match ? 'update' : 'new',
            matchedSongId: match ? match.id : null,
            mp3Url: defaultMp3Url,
            coverUrl: defaultCoverUrl,
            bumpCoverVersion: Boolean(match),
            applied: false,
            isMp3,
          });
        } catch (err) {
          console.error(err);
          flash(`Could not read ${file.name}.`, 'error');
        }
      }

      if (added.length > 0) {
        setStaged((prev) => [...prev, ...added]);
        flash(`Loaded ${added.length} track${added.length === 1 ? '' : 's'} into staging.`, 'success');
      }
      setParsingFiles(false);
    },
    [librarySongs, r2Bases, flash]
  );

  const updateStaged = useCallback(
    (localId: string, patch: Partial<StagedTrack>, syncFilename = false) => {
      setStaged((prev) =>
        prev.map((item) => {
          if (item.localId !== localId) return item;
          const next: StagedTrack = { ...item, ...patch, applied: false };
          if (syncFilename && item.mode === 'new') {
            const nextBase = buildBaseFilename(next.artist, next.title, next.fileNameOriginal);
            next.outputBaseName = nextBase;
            const ext = next.isMp3 ? 'mp3' : (next.fileNameOriginal.split('.').pop() || 'mp3').toLowerCase();
            if (r2Bases.musicBase) next.mp3Url = encodeFileUrl(r2Bases.musicBase, `${nextBase}.${ext}`);
            if (r2Bases.coverBase && next.coverBlob) {
              next.coverUrl = encodeFileUrl(r2Bases.coverBase, `${nextBase}.jpg`);
            }
          }
          return next;
        })
      );
    },
    [r2Bases]
  );

  const handleSwapCover = async (localId: string, file: File | null) => {
    if (!file) return;
    try {
      const jpeg = await convertImageToJpeg(file);
      const url = URL.createObjectURL(jpeg);
      previewUrlsRef.current.add(url);
      const palette = await extractPaletteFromBlob(jpeg);
      setStaged((prev) =>
        prev.map((item) => {
          if (item.localId !== localId) return item;
          if (item.coverPreviewUrl) {
            URL.revokeObjectURL(item.coverPreviewUrl);
            previewUrlsRef.current.delete(item.coverPreviewUrl);
          }
          const nextCoverUrl =
            item.coverUrl ||
            (r2Bases.coverBase ? encodeFileUrl(r2Bases.coverBase, `${item.outputBaseName}.jpg`) : '');
          return {
            ...item,
            coverBlob: jpeg,
            coverPreviewUrl: url,
            coverChanged: true,
            palette,
            coverUrl: nextCoverUrl,
            bumpCoverVersion: item.mode === 'update' ? true : false,
            applied: false,
          };
        })
      );
      flash('Cover updated and gradient re-extracted.', 'success');
    } catch {
      flash('Could not load that cover image.', 'error');
    }
  };

  const handleRemoveStaged = (localId: string) => {
    setStaged((prev) => {
      const found = prev.find((i) => i.localId === localId);
      if (found?.coverPreviewUrl) {
        URL.revokeObjectURL(found.coverPreviewUrl);
        previewUrlsRef.current.delete(found.coverPreviewUrl);
      }
      return prev.filter((i) => i.localId !== localId);
    });
  };

  const handleDownloadSingleMp3 = async (item: StagedTrack) => {
    const ext = item.isMp3 ? 'mp3' : (item.fileNameOriginal.split('.').pop() || 'mp3').toLowerCase();
    const blob = await rewriteMp3WithMetadata(item);
    triggerBlobDownload(blob, `${item.outputBaseName}.${ext}`);
  };

  const handleDownloadSingleCover = async (item: StagedTrack) => {
    if (!item.coverBlob) return;
    const jpg = item.coverBlob.type === 'image/jpeg' ? item.coverBlob : await convertImageToJpeg(item.coverBlob);
    triggerBlobDownload(jpg, getCoverExportFilename(item));
  };

  const handleDownloadZip = async () => {
    if (staged.length === 0 || exportingZip) return;
    setExportingZip(true);
    try {
      const zip = await createUploadZip(staged);
      const zipName =
        staged.length === 1
          ? `${staged[0].outputBaseName}.zip`
          : `ua-music-upload-${staged.length}-tracks.zip`;
      triggerBlobDownload(zip, zipName);
      flash('ZIP downloaded with Music/ and covers/ folders.', 'success');
    } catch (err) {
      console.error(err);
      flash('Failed creating ZIP bundle.', 'error');
    } finally {
      setExportingZip(false);
    }
  };

  const applyStagedItems = (items: StagedTrack[]) => {
    if (items.length === 0) return;
    const missingUrl = items.find((i) => !i.mp3Url.trim());
    if (missingUrl) {
      flash(`Add an MP3 link for "${missingUrl.title}" before applying.`, 'error');
      return;
    }

    setLibrarySongs((prev) => {
      const next = [...prev];
      for (const item of items) {
        const ext = item.isMp3 ? 'mp3' : (item.fileNameOriginal.split('.').pop() || 'mp3').toLowerCase();
        const filename = `${item.outputBaseName}.${ext}`;
        const existingIdx =
          item.mode === 'update' && item.matchedSongId
            ? next.findIndex((s) => s.id === item.matchedSongId)
            : -1;

        const existing = existingIdx >= 0 ? next[existingIdx] : null;
        let finalCoverUrl = item.coverUrl.trim();
        if (existing && item.bumpCoverVersion && finalCoverUrl) {
          finalCoverUrl = bumpCoverUrlVersion(finalCoverUrl);
        }

        const songObj: Song = {
          id: existing ? existing.id : makeSongId(item.artist, item.title),
          title: item.title.trim() || 'Untitled',
          artist: item.artist.trim() || undefined,
          album: item.album.trim() || undefined,
          year: item.year.trim() || undefined,
          genre: item.genre.trim() || undefined,
          track: item.track.trim() || undefined,
          duration: item.duration || existing?.duration || 0,
          url: item.mp3Url.trim(),
          filename,
          cover: finalCoverUrl || undefined,
          palette: item.palette,
          lyrics: existing?.lyrics ?? null,
        };

        if (existingIdx >= 0) {
          next[existingIdx] = songObj;
        } else {
          next.unshift(songObj);
        }
      }
      return next;
    });

    const appliedIds = new Set(items.map((i) => i.localId));
    setStaged((prev) =>
      prev.map((i) => (appliedIds.has(i.localId) ? { ...i, applied: true } : i))
    );
    setDirtyLibrary(true);
    setVaultDownloaded(false);
    flash(
      `Applied ${items.length} track${items.length === 1 ? '' : 's'} to library. Download updated library.vault when ready.`,
      'success'
    );
  };

  const buildCommitMessage = useCallback(
    (origSongs: Song[], currentSongs: Song[]): string => {
      const origMap = new Map<string, string>();
      for (const s of origSongs) origMap.set(s.id, JSON.stringify(s));
      const currIds = new Set<string>();
      const added: Song[] = [];
      const updated: Song[] = [];
      for (const s of currentSongs) {
        currIds.add(s.id);
        const prevJson = origMap.get(s.id);
        if (!prevJson) added.push(s);
        else if (prevJson !== JSON.stringify(s)) updated.push(s);
      }
      const deletedCount = origSongs.filter((s) => !currIds.has(s.id)).length;
      const parts: string[] = [];
      if (added.length > 0) {
        parts.push(`add ${added.length} song${added.length === 1 ? '' : 's'}`);
      }
      if (updated.length > 0) {
        parts.push(`update ${updated.length} song${updated.length === 1 ? '' : 's'}`);
      }
      if (deletedCount > 0) {
        parts.push(`remove ${deletedCount} song${deletedCount === 1 ? '' : 's'}`);
      }
      return parts.length > 0
        ? `Update vault: ${parts.join(', ')}`
        : 'Update library.vault';
    },
    []
  );

  const handleDownloadVault = async () => {
    if (!session || exportingVault) return;
    setExportingVault(true);
    try {
      const updatedVault = await reencryptVaultFile(session, librarySongs);
      const blob = new Blob([JSON.stringify(updatedVault)], { type: 'application/json' });
      triggerBlobDownload(blob, 'library.vault');
      const commitMsg = buildCommitMessage(session.songs, librarySongs);
      setSuggestedCommit(commitMsg);
      setCopiedCommit(false);
      setDirtyLibrary(false);
      setVaultDownloaded(true);
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      flash('Updated library.vault downloaded (owner & friend slots preserved).', 'success');
    } catch (err) {
      console.error(err);
      flash('Could not re-encrypt library.vault.', 'error');
    } finally {
      setExportingVault(false);
    }
  };

  const handleCopyCommit = async () => {
    if (!suggestedCommit) return;
    try {
      await navigator.clipboard.writeText(suggestedCommit);
      setCopiedCommit(true);
      window.setTimeout(() => setCopiedCommit(false), 2000);
    } catch {
      flash('Clipboard blocked; copy the commit message manually.', 'error');
    }
  };

  const handleSaveEditedSong = () => {
    if (!editingSong) return;
    setLibrarySongs((prev) => prev.map((s) => (s.id === editingSong.id ? editingSong : s)));
    setEditingSong(null);
    setDirtyLibrary(true);
    setVaultDownloaded(false);
    flash('Track updated in library draft.', 'success');
  };

  const handleDeleteSong = (id: string) => {
    setLibrarySongs((prev) => prev.filter((s) => s.id !== id));
    setConfirmDeleteId(null);
    setDirtyLibrary(true);
    setVaultDownloaded(false);
    flash('Track removed from library draft.', 'info');
  };

  const filteredSongs = useMemo(() => {
    const q = libQuery.trim().toLowerCase();
    if (!q) return librarySongs;
    return librarySongs.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.artist || '').toLowerCase().includes(q) ||
        (s.album || '').toLowerCase().includes(q) ||
        (s.filename || '').toLowerCase().includes(q)
    );
  }, [librarySongs, libQuery]);

  // =========================================================================
  // OWNER LOCK SCREEN (matches VaultLockScreen styling + owner-only gate)
  // =========================================================================
  if (!session) {
    return (
      <section
        aria-label="Unlock Vault Studio"
        className="relative flex h-full w-full items-center justify-center overflow-y-auto bg-[var(--bg)] p-5 text-[var(--text)]"
      >
        {/* Subtle ambient gradient */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at 20% 20%, var(--accent-soft), transparent 42%), radial-gradient(circle at 80% 80%, rgba(190,18,60,0.12), transparent 45%)',
          }}
        />

        {/* Giant faint architectural watermark */}
        <div
          aria-hidden="true"
          className="font-display pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[clamp(5.5rem,20vw,16rem)] leading-none font-extrabold tracking-[-0.04em] text-[var(--watermark)] select-none"
        >
          STUDIO
        </div>

        <div className="fixed top-5 right-5 z-30">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>

        <div className="glass-chrome relative z-10 w-full max-w-[432px] overflow-hidden rounded-3xl p-7 sm:p-8">
          <div
            aria-hidden="true"
            className="border-beam-ring pointer-events-none absolute inset-0 rounded-[inherit] p-[1px] opacity-70"
          />

          <div className="relative z-10">
            <div className="mb-6 flex items-center justify-between gap-3.5 border-b border-[var(--border)] pb-5">
              <div className="flex items-center gap-3.5">
                <BrandMark className="h-11 w-11 rounded-2xl" />
                <div>
                  <div className="font-display text-lg font-extrabold tracking-[0.1em] text-[var(--text)] uppercase">
                    Vault Studio
                  </div>
                  <div className="font-mono-code mt-0.5 inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-bright)] uppercase">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    <span>Owner Access Only</span>
                  </div>
                </div>
              </div>
              <BracketWaveform playing={false} className="h-8 w-11" />
            </div>

            <h1 className="font-display mb-2 pb-0.5 text-2xl font-extrabold text-[var(--text)]">
              Manage your vault
            </h1>
            <p className="mb-6 text-sm leading-relaxed text-[var(--text-muted)]">
              Enter your main owner passphrase to add or update songs, fix MP3 tags, and save changes to <code className="font-mono-code text-xs text-[var(--text)]">library.vault</code>. Other passwords are blocked.
            </p>

            <form onSubmit={handleUnlock} noValidate>
              <label
                htmlFor="studio-owner-pass"
                className="font-mono-code mb-2 block text-[10px] font-bold tracking-[0.14em] text-[var(--text-subtle)] uppercase"
              >
                Main owner passphrase
              </label>

              <div className="relative flex items-center">
                <input
                  id="studio-owner-pass"
                  type={showPass ? 'text' : 'password'}
                  value={passphrase}
                  onChange={(e) => {
                    setPassphrase(e.target.value);
                    if (authError) setAuthError('');
                  }}
                  autoFocus
                  autoComplete="current-password"
                  placeholder="Enter owner passphrase..."
                  className="h-12 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)]/75 pr-12 pl-4 text-base text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide passphrase' : 'Show passphrase'}
                  aria-pressed={showPass}
                  className="absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                >
                  {showPass ? (
                    <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div
                role="alert"
                aria-live="polite"
                className="mt-3 min-h-[20px] text-xs font-medium text-[var(--danger)]"
              >
                {authError}
              </div>

              <button
                type="submit"
                disabled={unlocking || !passphrase.trim()}
                className="font-mono-code mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--accent)] text-xs font-bold tracking-[0.14em] text-[var(--accent-fg)] uppercase shadow-[0_8px_26px_var(--accent-glow)] transition-[filter,opacity] hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
              >
                {unlocking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Verifying owner key...</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Unlock Studio</span>
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--text-subtle)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
                100% in-browser
              </span>
              <a
                href="#home"
                className="inline-flex items-center gap-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Player
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // =========================================================================
  // MAIN STUDIO (scrollable root because html/body/#root use overflow: hidden)
  // =========================================================================
  const pendingCount = staged.filter((s) => !s.applied).length;

  return (
    <div ref={scrollContainerRef} className="h-full w-full overflow-y-auto bg-[var(--bg)] text-[var(--text)]">
      {/* Spacious Floating Frosted Glass Header */}
      <header className="sticky top-0 z-30 bg-gradient-to-b from-[var(--bg)] via-[var(--bg)]/85 to-transparent px-3 pt-3 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3">
        <div className="glass-chrome mx-auto flex min-h-[60px] max-w-6xl items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 sm:min-h-[76px] sm:gap-4 sm:rounded-full sm:px-7 sm:py-3">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <BrandMark className="h-9 w-9 shrink-0 rounded-full sm:h-11 sm:w-11" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 sm:gap-2.5">
                <h1 className="font-display text-[15px] font-extrabold tracking-[0.05em] whitespace-nowrap uppercase sm:text-[1.2rem] sm:tracking-[0.06em]">
                  <span className="sm:hidden">Studio</span>
                  <span className="hidden sm:inline">Vault Studio</span>
                </h1>
                <span className="font-mono-code hidden shrink-0 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap text-[var(--accent-bright)] sm:inline-flex">
                  {librarySongs.length} tracks
                </span>
              </div>
              <p className="font-mono-code mt-0.5 truncate text-[9.5px] tracking-[0.1em] whitespace-nowrap text-[var(--text-subtle)] uppercase sm:text-[10px] sm:tracking-[0.12em]">
                <span className="sm:hidden">{librarySongs.length} tracks · Owner</span>
                <span className="hidden sm:inline">Owner session active · All slots preserved</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {dirtyLibrary ? (
              <button
                type="button"
                onClick={handleDownloadVault}
                disabled={exportingVault}
                title="Download encrypted catalog to replace public/library.vault on GitHub"
                className="font-mono-code inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 text-[10px] font-bold tracking-[0.1em] whitespace-nowrap text-white uppercase shadow-[0_6px_22px_var(--accent-glow)] transition hover:brightness-110 disabled:opacity-60 sm:h-10 sm:gap-2 sm:px-5 sm:text-[11px] sm:tracking-[0.12em]"
              >
                {exportingVault ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span className="sm:hidden">Save</span>
                <span className="hidden sm:inline">Save library.vault</span>
              </button>
            ) : (
              <span className="font-mono-code hidden items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)]/55 px-3.5 py-2 text-[10px] font-semibold tracking-[0.1em] whitespace-nowrap text-[var(--text-subtle)] uppercase sm:inline-flex">
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                <span>Synced</span>
              </span>
            )}

            <ThemeToggle theme={theme} onToggle={toggleTheme} />

            <a
              href="#home"
              aria-label="Back to Player"
              className="font-mono-code inline-flex h-9 w-9 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)]/70 text-[10px] font-semibold tracking-[0.1em] whitespace-nowrap text-[var(--text-muted)] uppercase transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] sm:h-10 sm:w-auto sm:px-4"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Player</span>
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-5 pb-32 sm:px-6 sm:pt-6">
        {/* Status Toast */}
        {notice && (
          <div
            className={cn(
              'flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium',
              notice.tone === 'success' && 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
              notice.tone === 'error' && 'border-red-500/35 bg-red-500/10 text-[var(--danger)]',
              notice.tone === 'info' && 'border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--text)]'
            )}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Finish checklist shown after downloading updated vault */}
        {vaultDownloaded && (
          <div className="relative rounded-2xl border border-emerald-500/35 bg-emerald-500/8 p-4 pr-11 text-sm sm:p-5 sm:pr-12">
            <button
              type="button"
              onClick={() => setVaultDownloaded(false)}
              aria-label="Dismiss checklist"
              className="absolute top-3.5 right-3.5 flex h-7 w-7 items-center justify-center rounded-full text-emerald-300/75 transition-colors hover:bg-emerald-500/15 hover:text-emerald-200"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-2 flex items-center gap-2 font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Updated library.vault is downloaded</span>
            </div>

            <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--text-muted)]">
              <li>
                Drag the exported <code className="text-[var(--text)]">Music/</code> and <code className="text-[var(--text)]">covers/</code> files into your Cloudflare R2 bucket (overwrite if updating existing songs).
              </li>
              <li>
                Open GitHub below, drag in your downloaded <code className="text-[var(--text)]">library.vault</code>, paste the commit message, and commit to <code className="text-[var(--text)]">main</code>. GitHub Pages updates automatically.
              </li>
            </ol>

            <div className="mt-3.5 flex flex-col gap-2.5 lg:flex-row lg:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-emerald-500/25 bg-black/25 px-3 py-2">
                <span className="font-mono-code shrink-0 text-[9px] font-bold tracking-wider text-emerald-300/80 uppercase">
                  Commit
                </span>
                <code className="font-mono-code min-w-0 flex-1 truncate text-[11px] text-[var(--text)]">
                  {suggestedCommit || 'Update library.vault'}
                </code>
                <button
                  type="button"
                  onClick={handleCopyCommit}
                  className="font-mono-code inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 text-[10px] font-bold text-emerald-200 uppercase transition hover:bg-emerald-500/25"
                >
                  {copiedCommit ? (
                    <>
                      <Check className="h-3 w-3" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="https://dash.cloudflare.com/?to=/:account/r2/default/buckets/ua-music"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono-code inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-4 text-[10px] font-bold tracking-[0.1em] text-emerald-200 uppercase transition hover:bg-emerald-500/20"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open R2 Bucket</span>
                </a>

                <a
                  href="https://github.com/UmerAzmi/ua-music/upload/main/public"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono-code inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-emerald-500/20 px-4 text-[10px] font-bold tracking-[0.1em] text-emerald-200 uppercase ring-1 ring-emerald-500/40 transition hover:bg-emerald-500/30"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Open GitHub Upload</span>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Mode Tabs */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
          <div className="flex w-full rounded-full border border-[var(--border)] bg-[var(--surface)]/80 p-1 sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={cn(
                'font-mono-code flex-1 rounded-full px-3 py-2 text-[10px] font-bold tracking-[0.08em] whitespace-nowrap uppercase transition sm:flex-none sm:px-4 sm:text-[11px] sm:tracking-[0.1em]',
                activeTab === 'upload'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)] ring-1 ring-[var(--accent-border)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              )}
            >
              Upload & Update{staged.length > 0 ? ` (${staged.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className={cn(
                'font-mono-code flex-1 rounded-full px-3 py-2 text-[10px] font-bold tracking-[0.08em] whitespace-nowrap uppercase transition sm:flex-none sm:px-4 sm:text-[11px] sm:tracking-[0.1em]',
                activeTab === 'library'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-bright)] ring-1 ring-[var(--accent-border)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              )}
            >
              Library ({librarySongs.length})
            </button>
          </div>

          {r2Bases.musicBase && (
            <a
              href="https://dash.cloudflare.com/?to=/:account/r2/default/buckets/ua-music"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono-code inline-flex self-start items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/70 px-3 py-1.5 text-[10px] whitespace-nowrap text-[var(--text-subtle)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--text)] sm:self-auto"
            >
              <Link2 className="h-3 w-3 text-[var(--success)]" />
              <span>R2 bucket</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-70" />
            </a>
          )}
        </div>

        {/* =================================================================
            TAB 1: UPLOAD & UPDATE
            ================================================================= */}
        {activeTab === 'upload' && (
          <div className="space-y-6">
            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer.files?.length) handleFilesSelected(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-10 text-center transition',
                dragOver
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface)]/60 hover:border-[var(--accent-border)] hover:bg-[var(--surface)]'
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/mpeg,.mp3,audio/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-bright)]">
                {parsingFiles ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
              </div>
              <h2 className="font-display text-lg font-bold">
                {parsingFiles ? 'Reading MP3 tags & cover art...' : 'Drop MP3 files here or click to browse'}
              </h2>
              <p className="mt-1 max-w-lg text-xs text-[var(--text-muted)]">
                Auto-detects New vs Update against your vault, cleans filenames (<code className="text-[var(--text)]">Artist - Title.mp3</code>), lets you fix tags & cover art, extracts the matching gradient, and packages <code className="text-[var(--text)]">Music/</code> + <code className="text-[var(--text)]">covers/</code> in one ZIP.
              </p>
            </div>

            {/* Staged Track Cards */}
            {staged.length > 0 && (
              <div className="space-y-4">
                {staged.map((item) => {
                  const previewSong: Song = {
                    id: item.localId,
                    title: item.title,
                    url: item.mp3Url,
                    palette: item.palette,
                  };
                  const darkPal = resolveCoverPalette(previewSong, 'dark');
                  const lightPal = resolveCoverPalette(previewSong, 'light');
                  const ext = item.isMp3 ? 'mp3' : (item.fileNameOriginal.split('.').pop() || 'mp3').toLowerCase();

                  return (
                    <article
                      key={item.localId}
                      className={cn(
                        'rounded-3xl border bg-[var(--surface)]/80 p-4 shadow-[var(--shadow-sm)] sm:p-5',
                        item.applied ? 'border-emerald-500/40' : 'border-[var(--border)]'
                      )}
                    >
                      <div className="flex flex-col gap-5 lg:flex-row">
                        {/* Cover + Gradient Preview */}
                        <div className="flex shrink-0 flex-row items-start gap-4 lg:w-52 lg:flex-col">
                          <label className="group relative h-28 w-28 shrink-0 cursor-pointer overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-2)] lg:h-48 lg:w-48">
                            {item.coverPreviewUrl ? (
                              <img
                                src={item.coverPreviewUrl}
                                alt={item.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[var(--text-subtle)]">
                                <Music2 className="h-8 w-8 opacity-50" />
                                <span className="text-[10px]">No cover</span>
                              </div>
                            )}
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/60 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                              <ImagePlus className="h-5 w-5" />
                              <span>Swap cover</span>
                            </div>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleSwapCover(item.localId, e.target.files?.[0] || null)}
                            />
                          </label>

                          {/* Adaptive Palette Controls */}
                          <div className="min-w-0 flex-1 space-y-2 lg:w-full">
                            <div className="flex items-center justify-between">
                              <span className="font-mono-code text-[10px] font-bold tracking-wider text-[var(--text-subtle)] uppercase">
                                Gradient
                              </span>
                              {item.coverBlob && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const pal = await extractPaletteFromBlob(item.coverBlob);
                                    updateStaged(item.localId, { palette: pal });
                                  }}
                                  className="font-mono-code inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--text)]"
                                >
                                  <RefreshCw className="h-2.5 w-2.5" /> Auto
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 gap-1.5 min-[440px]:grid-cols-2">
                              <label className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1 text-[10px]">
                                <input
                                  type="color"
                                  value={item.palette[0]}
                                  onChange={(e) =>
                                    updateStaged(item.localId, {
                                      palette: [e.target.value, item.palette[1]],
                                    })
                                  }
                                  className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                                />
                                <span className="font-mono-code truncate uppercase">
                                  {item.palette[0]}
                                </span>
                              </label>
                              <label className="flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1 text-[10px]">
                                <input
                                  type="color"
                                  value={item.palette[1]}
                                  onChange={(e) =>
                                    updateStaged(item.localId, {
                                      palette: [item.palette[0], e.target.value],
                                    })
                                  }
                                  className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                                />
                                <span className="font-mono-code truncate uppercase">
                                  {item.palette[1]}
                                </span>
                              </label>
                            </div>

                            {/* Live tuned Dark & Light previews */}
                            <div className="space-y-1">
                              <div
                                className="h-2.5 w-full rounded-full"
                                title="Dark mode tuned gradient"
                                style={{
                                  background: `linear-gradient(90deg, ${darkPal.accent1}, ${darkPal.accent2})`,
                                }}
                              />
                              <div
                                className="h-2.5 w-full rounded-full border border-black/10"
                                title="Light mode tuned gradient"
                                style={{
                                  background: `linear-gradient(90deg, ${lightPal.accent1}, ${lightPal.accent2})`,
                                }}
                              />
                              <div className="font-mono-code flex justify-between text-[9px] text-[var(--text-subtle)] uppercase">
                                <span>Dark</span>
                                <span>Light</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Metadata & Links Editor */}
                        <div className="min-w-0 flex-1 space-y-4">
                          {/* Card Top Row: Mode Switch + Status */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const base = buildBaseFilename(item.artist, item.title, item.fileNameOriginal);
                                    updateStaged(item.localId, {
                                      mode: 'new',
                                      matchedSongId: null,
                                      outputBaseName: base,
                                      mp3Url: r2Bases.musicBase ? encodeFileUrl(r2Bases.musicBase, `${base}.${ext}`) : item.mp3Url,
                                      coverUrl: r2Bases.coverBase && item.coverBlob ? encodeFileUrl(r2Bases.coverBase, `${base}.jpg`) : '',
                                      bumpCoverVersion: false,
                                    });
                                  }}
                                  className={cn(
                                    'font-mono-code rounded-full px-3 py-1 text-[10px] font-bold uppercase transition',
                                    item.mode === 'new'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'text-[var(--text-subtle)] hover:text-[var(--text)]'
                                  )}
                                >
                                  New Song
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const fallbackMatch =
                                      findBestMatch(librarySongs, item.artist, item.title, item.outputBaseName) ||
                                      librarySongs[0] ||
                                      null;
                                    updateStaged(item.localId, {
                                      mode: 'update',
                                      matchedSongId: fallbackMatch?.id || null,
                                      mp3Url: fallbackMatch?.url || item.mp3Url,
                                      coverUrl: fallbackMatch?.cover || item.coverUrl,
                                      bumpCoverVersion: true,
                                    });
                                  }}
                                  className={cn(
                                    'font-mono-code rounded-full px-3 py-1 text-[10px] font-bold uppercase transition',
                                    item.mode === 'update'
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : 'text-[var(--text-subtle)] hover:text-[var(--text)]'
                                  )}
                                >
                                  Update Existing
                                </button>
                              </div>

                              {item.applied && (
                                <span className="font-mono-code inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase">
                                  <Check className="h-3 w-3" /> Applied
                                </span>
                              )}

                              {!item.isMp3 && (
                                <span className="font-mono-code rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
                                  Non-MP3: tag rewrite skipped
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveStaged(item.localId)}
                              aria-label="Remove staged file"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          {/* Existing track searchable picker when in Update mode */}
                          {item.mode === 'update' && (
                            <TrackMatchPicker
                              songs={librarySongs}
                              selectedId={item.matchedSongId}
                              onSelect={(chosen) => {
                                updateStaged(item.localId, {
                                  matchedSongId: chosen.id,
                                  outputBaseName: chosen.filename
                                    ? sanitizeFilenamePart(chosen.filename.replace(/\.[^.]+$/, ''))
                                    : item.outputBaseName,
                                  mp3Url: chosen.url,
                                  coverUrl: chosen.cover || '',
                                  duration: item.duration || chosen.duration || 0,
                                });
                              }}
                            />
                          )}

                          {/* Core Metadata Fields */}
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            <Field
                              label="Title"
                              value={item.title}
                              onChange={(v) => updateStaged(item.localId, { title: v }, true)}
                            />
                            <Field
                              label="Artist"
                              value={item.artist}
                              onChange={(v) => updateStaged(item.localId, { artist: v }, true)}
                            />
                            <Field
                              label="Album"
                              value={item.album}
                              onChange={(v) => updateStaged(item.localId, { album: v })}
                            />
                            <Field
                              label="Year"
                              value={item.year}
                              onChange={(v) => updateStaged(item.localId, { year: v })}
                              placeholder="2026"
                            />
                            <Field
                              label="Genre"
                              value={item.genre}
                              onChange={(v) => updateStaged(item.localId, { genre: v })}
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <Field
                                label="Track #"
                                value={item.track}
                                onChange={(v) => updateStaged(item.localId, { track: v })}
                              />
                              <Field
                                label="Length"
                                value={fmtTime(item.duration || 0)}
                                onChange={() => {}}
                                readOnly
                              />
                            </div>
                          </div>

                          {/* Output Filename */}
                          <div>
                            <Field
                              label="Export Filename (without extension)"
                              value={item.outputBaseName}
                              onChange={(v) => {
                                const safe = sanitizeFilenamePart(v);
                                const patch: Partial<StagedTrack> = { outputBaseName: safe };
                                if (item.mode === 'new' && r2Bases.musicBase) {
                                  patch.mp3Url = encodeFileUrl(r2Bases.musicBase, `${safe}.${ext}`);
                                }
                                if (item.mode === 'new' && r2Bases.coverBase && item.coverBlob) {
                                  patch.coverUrl = encodeFileUrl(r2Bases.coverBase, `${safe}.jpg`);
                                }
                                updateStaged(item.localId, patch);
                              }}
                              mono
                            />
                            <p className="font-mono-code mt-1 text-[10px] text-[var(--text-subtle)]">
                              Exports: <span className="text-[var(--text-muted)]">Music/{item.outputBaseName}.{ext}</span>
                              {item.coverBlob && (
                                <>
                                  {' · '}
                                  <span className="text-[var(--text-muted)]">covers/{getCoverExportFilename(item)}</span>
                                </>
                              )}
                            </p>
                          </div>

                          {/* R2 Links */}
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field
                              label="MP3 Stream URL (auto-filled or paste from R2)"
                              value={item.mp3Url}
                              onChange={(v) => updateStaged(item.localId, { mp3Url: v })}
                              placeholder="https://.../Music/Artist%20-%20Title.mp3"
                              mono
                            />
                            <Field
                              label="Cover URL (auto-filled or paste from R2)"
                              value={item.coverUrl}
                              onChange={(v) => updateStaged(item.localId, { coverUrl: v })}
                              placeholder="https://.../covers/Artist%20-%20Title.jpg"
                              mono
                            />
                          </div>

                          {item.mode === 'update' && (
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-muted)]">
                              <input
                                type="checkbox"
                                checked={item.bumpCoverVersion}
                                onChange={(e) =>
                                  updateStaged(item.localId, { bumpCoverVersion: e.target.checked })
                                }
                                className="accent-[var(--accent)]"
                              />
                              <span>Bump cover cache version (<code className="font-mono-code text-[11px]">?v=2</code>) when applying so browsers load the new cover</span>
                            </label>
                          )}

                          {/* Per-song Actions */}
                          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                            <button
                              type="button"
                              onClick={() => handleDownloadSingleMp3(item)}
                              className="font-mono-code inline-flex h-8.5 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 text-[10px] font-semibold tracking-wider text-[var(--text)] uppercase hover:border-[var(--accent-border)]"
                            >
                              <Download className="h-3 w-3" /> MP3
                            </button>
                            {item.coverBlob && (
                              <button
                                type="button"
                                onClick={() => handleDownloadSingleCover(item)}
                                className="font-mono-code inline-flex h-8.5 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 text-[10px] font-semibold tracking-wider text-[var(--text)] uppercase hover:border-[var(--accent-border)]"
                              >
                                <Download className="h-3 w-3" /> Cover JPG
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => applyStagedItems([item])}
                              className={cn(
                                'font-mono-code ml-auto inline-flex h-8.5 items-center gap-1.5 rounded-full px-4 text-[10px] font-bold tracking-wider uppercase transition',
                                item.applied
                                  ? 'border border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
                                  : 'bg-[var(--accent)] text-white hover:brightness-110'
                              )}
                            >
                              <Check className="h-3 w-3" />
                              {item.applied ? 'Applied' : 'Apply to Library'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =================================================================
            TAB 2: BROWSE & EDIT LIBRARY
            ================================================================= */}
        {activeTab === 'library' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-subtle)]" />
                <input
                  type="text"
                  value={libQuery}
                  onChange={(e) => {
                    setLibQuery(e.target.value);
                    setLibLimit(60);
                  }}
                  placeholder="Search title, artist, album, or filename..."
                  className="h-11 w-full rounded-full border border-[var(--border)] bg-[var(--surface)] pr-4 pl-10 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-border)] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]/75">
              <div className="divide-y divide-[var(--border)]">
                {filteredSongs.slice(0, libLimit).map((song) => (
                  <div
                    key={song.id}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--surface-hover)]/45"
                  >
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-2)]">
                      {song.cover ? (
                        <img
                          src={song.cover}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                          <Music2 className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{song.title}</div>
                      <div className="truncate text-xs text-[var(--text-muted)]">
                        {song.artist || 'Unknown Artist'}
                        {song.year ? ` · ${song.year}` : ''}
                        {song.duration ? ` · ${fmtTime(song.duration)}` : ''}
                      </div>
                      {song.album && (
                        <div className="hidden truncate text-[11px] text-[var(--text-subtle)] sm:block">
                          {song.album}
                        </div>
                      )}
                    </div>
                    {song.palette && (
                      <div className="hidden items-center gap-1 sm:flex" title={song.palette.join(', ')}>
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/15"
                          style={{ background: song.palette[0] }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/15"
                          style={{ background: song.palette[1] }}
                        />
                      </div>
                    )}
                    <span className="font-mono-code hidden w-12 text-right text-xs text-[var(--text-subtle)] md:block">
                      {fmtTime(song.duration || 0)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingSong({ ...song })}
                      aria-label={`Edit ${song.title}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {confirmDeleteId === song.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteSong(song.id)}
                          className="font-mono-code rounded-full bg-red-500/20 px-2.5 py-1 text-[10px] font-bold text-[var(--danger)] uppercase hover:bg-red-500/30"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="font-mono-code rounded-full px-2 py-1 text-[10px] text-[var(--text-subtle)] hover:text-[var(--text)]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(song.id)}
                        aria-label={`Delete ${song.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {filteredSongs.length > libLimit && (
                <div className="border-t border-[var(--border)] p-3 text-center">
                  <button
                    type="button"
                    onClick={() => setLibLimit((n) => n + 100)}
                    className="font-mono-code rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] px-5 py-2 text-[11px] font-semibold tracking-wider text-[var(--text)] uppercase hover:border-[var(--accent-border)]"
                  >
                    Show more ({filteredSongs.length - libLimit} remaining)
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Sticky Bottom Batch Action Bar */}
      {(staged.length > 0 || dirtyLibrary) && (
        <div className="fixed inset-x-0 bottom-3 z-30 flex justify-center px-3 sm:bottom-4 sm:px-4">
          <div className="glass-chrome flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl px-3 py-2.5 sm:gap-3 sm:rounded-full sm:px-4">
            {staged.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={exportingZip}
                className="font-mono-code inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 text-[10px] font-bold tracking-[0.1em] text-[var(--text)] uppercase hover:border-[var(--accent-border)]"
              >
                {exportingZip ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FolderArchive className="h-3.5 w-3.5" />
                )}
                <span>Download ZIP ({staged.length})</span>
              </button>
            )}

            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => applyStagedItems(staged.filter((s) => !s.applied))}
                className="font-mono-code inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-4 text-[10px] font-bold tracking-[0.1em] text-[var(--accent-bright)] uppercase hover:brightness-110"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Apply All ({pendingCount})</span>
              </button>
            )}

            {dirtyLibrary && (
              <button
                type="button"
                onClick={handleDownloadVault}
                disabled={exportingVault}
                className="font-mono-code inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-[10px] font-bold tracking-[0.12em] text-white uppercase shadow-[0_6px_20px_var(--accent-glow)] hover:brightness-110"
              >
                {exportingVault ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>Download library.vault</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Existing Track Edit Modal */}
      {editingSong && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="glass-chrome max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Edit Library Track</h2>
              <button
                type="button"
                onClick={() => setEditingSong(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--surface-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mb-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
              Changes here update how the song appears across UA Music once you replace <code className="font-mono-code text-[var(--text)]">public/library.vault</code> on GitHub. They do not modify or rename the MP3 file stored in Cloudflare R2; use the <strong className="text-[var(--text)]">Upload &amp; Update</strong> tab if you want a re-tagged MP3 file.
            </p>

            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field
                  label="Title"
                  value={editingSong.title}
                  onChange={(v) => setEditingSong({ ...editingSong, title: v })}
                />
                <Field
                  label="Artist"
                  value={editingSong.artist || ''}
                  onChange={(v) => setEditingSong({ ...editingSong, artist: v || undefined })}
                />
                <Field
                  label="Album"
                  value={editingSong.album || ''}
                  onChange={(v) => setEditingSong({ ...editingSong, album: v || undefined })}
                />
                <Field
                  label="Year"
                  value={editingSong.year || ''}
                  onChange={(v) => setEditingSong({ ...editingSong, year: v || undefined })}
                />
                <Field
                  label="Genre"
                  value={editingSong.genre || ''}
                  onChange={(v) => setEditingSong({ ...editingSong, genre: v || undefined })}
                />
                <Field
                  label="Track #"
                  value={editingSong.track || ''}
                  onChange={(v) => setEditingSong({ ...editingSong, track: v || undefined })}
                />
              </div>

              <Field
                label="Filename"
                value={editingSong.filename || ''}
                onChange={(v) => setEditingSong({ ...editingSong, filename: v || undefined })}
                mono
              />
              <Field
                label="MP3 URL"
                value={editingSong.url}
                onChange={(v) => setEditingSong({ ...editingSong, url: v })}
                mono
              />
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Field
                    label="Cover URL"
                    value={editingSong.cover || ''}
                    onChange={(v) => setEditingSong({ ...editingSong, cover: v || undefined })}
                    mono
                  />
                </div>
                {editingSong.cover && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditingSong({
                        ...editingSong,
                        cover: bumpCoverUrlVersion(editingSong.cover || ''),
                      })
                    }
                    className="font-mono-code h-9.5 shrink-0 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 text-[10px] font-bold uppercase hover:border-[var(--accent-border)]"
                  >
                    Bump ?v=
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs">
                  <input
                    type="color"
                    value={editingSong.palette?.[0] || '#e11d48'}
                    onChange={(e) =>
                      setEditingSong({
                        ...editingSong,
                        palette: [e.target.value, editingSong.palette?.[1] || '#fb7185'],
                      })
                    }
                    className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono-code">{editingSong.palette?.[0] || '#e11d48'}</span>
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs">
                  <input
                    type="color"
                    value={editingSong.palette?.[1] || '#fb7185'}
                    onChange={(e) =>
                      setEditingSong({
                        ...editingSong,
                        palette: [editingSong.palette?.[0] || '#e11d48', e.target.value],
                      })
                    }
                    className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-mono-code">{editingSong.palette?.[1] || '#fb7185'}</span>
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSong(null)}
                className="font-mono-code h-10 rounded-full border border-[var(--border)] px-5 text-[11px] font-semibold uppercase text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEditedSong}
                className="font-mono-code h-10 rounded-full bg-[var(--accent)] px-6 text-[11px] font-bold uppercase text-white shadow-[0_6px_18px_var(--accent-glow)] hover:brightness-110"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TrackMatchPicker({
  songs,
  selectedId,
  onSelect,
}: {
  songs: Song[];
  selectedId: string | null;
  onSelect: (song: Song) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => songs.find((s) => s.id === selectedId) || null,
    [songs, selectedId]
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return songs.slice(0, 40);
    const hits: Song[] = [];
    for (const s of songs) {
      if (
        s.title.toLowerCase().includes(q) ||
        (s.artist || '').toLowerCase().includes(q) ||
        (s.album || '').toLowerCase().includes(q) ||
        (s.filename || '').toLowerCase().includes(q)
      ) {
        hits.push(s);
        if (hits.length >= 40) break;
      }
    }
    return hits;
  }, [songs, query]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => searchRef.current?.focus(), 20);
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={boxRef} className="relative rounded-xl border border-amber-500/25 bg-amber-500/5 p-3">
      <span className="font-mono-code mb-1.5 block text-[10px] font-bold tracking-wider text-amber-300 uppercase">
        Updating Library Track
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 text-left text-xs text-[var(--text)] transition-colors hover:border-amber-500/45 focus:border-[var(--accent-border)] focus:outline-none"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          {selected?.cover ? (
            <img
              src={selected.cover}
              alt=""
              className="h-6 w-6 shrink-0 rounded object-cover"
            />
          ) : (
            <Music2 className="h-4 w-4 shrink-0 text-[var(--text-subtle)]" />
          )}
          <span className="truncate font-medium">
            {selected
              ? `${selected.artist ? `${selected.artist} - ` : ''}${selected.title}`
              : 'Select an existing track...'}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-[var(--text-subtle)] transition-transform duration-150',
            open && 'rotate-180'
          )}
        />
      </button>

      {open && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)]/97 p-2 shadow-[0_18px_48px_rgba(0,0,0,0.55)] backdrop-blur-xl">
          <div className="relative mb-2 flex items-center">
            <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--text-subtle)]" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, artist, album..."
              className="h-9 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pr-8 pl-8.5 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-border)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                aria-label="Clear search"
                className="absolute right-2 flex h-5 w-5 items-center justify-center rounded-full text-[var(--text-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto">
            {matches.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-[var(--text-subtle)]">
                No tracks match &ldquo;{query}&rdquo;
              </div>
            ) : (
              matches.map((s) => {
                const isSelected = s.id === selectedId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onSelect(s);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
                      isSelected
                        ? 'bg-amber-500/18 font-semibold text-amber-200'
                        : 'text-[var(--text)] hover:bg-[var(--surface-hover)]/75'
                    )}
                  >
                    <div className="h-7 w-7 shrink-0 overflow-hidden rounded-md bg-[var(--surface-2)]">
                      {s.cover ? (
                        <img src={s.cover} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                          <Music2 className="h-3.5 w-3.5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{s.title}</div>
                      <div className="truncate text-[10.5px] text-[var(--text-muted)]">
                        {s.artist || 'Unknown Artist'}
                        {s.album ? ` · ${s.album}` : ''}
                      </div>
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                  </button>
                );
              })
            )}
          </div>
          {!query.trim() && songs.length > 40 && (
            <div className="font-mono-code border-t border-[var(--border)] px-2 pt-1.5 text-center text-[9.5px] text-[var(--text-subtle)]">
              Showing 40 of {songs.length} tracks. Type to search all.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  mono,
  readOnly,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  mono?: boolean;
  readOnly?: boolean;
}) {
  return (
    <label className="block">
      <span className="font-mono-code mb-1 block text-[10px] font-bold tracking-wider text-[var(--text-subtle)] uppercase">
        {label}
      </span>
      <input
        type="text"
        value={value}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          'h-9.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/75 px-3 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent-border)] focus:outline-none',
          mono && 'font-mono-code text-[11px]',
          readOnly && 'cursor-default opacity-75'
        )}
      />
    </label>
  );
}
