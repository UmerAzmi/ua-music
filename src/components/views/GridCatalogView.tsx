import { useMemo, useState } from 'react';
import { Disc3, Play, Shuffle } from 'lucide-react';
import type { AlbumItem, ArtistItem } from '../../types/music';
import { SpotlightCard } from '../ui/SpotlightCard';

function ArtistThumb({
  name,
  cover,
  className,
  textClassName,
}: {
  name: string;
  cover?: string;
  className: string;
  textClassName: string;
}) {
  const [broken, setBroken] = useState(false);
  if (cover && !broken) {
    return (
      <img
        src={cover}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className={className}
      />
    );
  }
  return <span className={textClassName}>{getArtistInitials(name)}</span>;
}

interface GridCatalogViewProps {
  mode: 'albums' | 'artists';
  albums: AlbumItem[];
  artists: ArtistItem[];
  onOpenAlbum: (name: string) => void;
  onPlayAlbum: (name: string) => void;
  onOpenArtist: (name: string) => void;
  onPlayArtist: (name: string) => void;
}

function getArtistInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getArtistGroupKey(name: string): string {
  const ch = (name.trim()[0] || '#').toUpperCase();
  return /^[A-Z]$/.test(ch) ? ch : '#';
}

export function GridCatalogView({
  mode,
  albums,
  artists,
  onOpenAlbum,
  onPlayAlbum,
  onOpenArtist,
  onPlayArtist,
}: GridCatalogViewProps) {
  const isAlbums = mode === 'albums';

  // Option B for Artists: Featured top artists spotlight + grouped A-Z directory
  const topArtists = useMemo(() => {
    if (isAlbums) return [];
    return [...artists]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 4);
  }, [isAlbums, artists]);

  const artistGroups = useMemo(() => {
    if (isAlbums) return [];
    const map = new Map<string, ArtistItem[]>();
    for (const a of artists) {
      const key = getArtistGroupKey(a.name);
      const list = map.get(key) || [];
      list.push(a);
      map.set(key, list);
    }
    return [...map.entries()].sort(([a], [b]) => {
      if (a === '#') return -1;
      if (b === '#') return 1;
      return a.localeCompare(b);
    });
  }, [isAlbums, artists]);

  function scrollToLetter(letter: string) {
    const el = document.getElementById(`artist-group-${letter === '#' ? 'num' : letter}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="pb-10">
      <div className="mb-6 border-b border-[var(--border)] pb-4">
        <span className="font-mono-code text-[11px] font-bold tracking-[0.16em] text-[var(--accent-bright)] uppercase">
          {isAlbums ? '01 / Collections' : '02 / Creators'}
        </span>
        <h1 className="font-display mt-1 pb-0.5 text-3xl font-extrabold text-[var(--text)] sm:text-4xl">
          {isAlbums ? 'Albums' : 'Artists'}
        </h1>
        <p className="font-mono-code mt-1.5 text-xs tracking-wider text-[var(--text-muted)] uppercase">
          {isAlbums
            ? `${albums.length} albums in vault`
            : `${artists.length} artists in vault`}
        </p>
      </div>

      {isAlbums ? (
        /* ALBUMS: Square vinyl crate sleeve grid with peeking disc on hover */
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {albums.map((a, idx) => (
            <SpotlightCard key={a.name} delay={Math.min(idx * 0.015, 0.25)} className="p-3">
              <div
                role="button"
                tabIndex={0}
                onClick={() => onOpenAlbum(a.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenAlbum(a.name);
                  }
                }}
                className="flex flex-col text-left"
              >
                <div className="relative mb-3 aspect-square w-full">
                  {/* Subtle peeking vinyl disc revealed on hover */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[6%] right-0 hidden h-[88%] w-[88%] rounded-full border border-white/10 bg-[#0b0b0e] opacity-0 shadow-lg transition-all duration-300 ease-out group-hover:translate-x-[12%] group-hover:opacity-100 sm:block"
                    style={{
                      backgroundImage:
                        'repeating-radial-gradient(circle at center, #18181f 0px, #18181f 2px, #0b0b0e 3px, #0b0b0e 5px)',
                    }}
                  />

                  <div className="relative z-10 h-full w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)] shadow-[var(--shadow-sm)]">
                    {a.cover ? (
                      <img
                        src={a.cover}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                        <Disc3 className="h-8 w-8" aria-hidden="true" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayAlbum(a.name);
                      }}
                      aria-label={`Play ${a.name}`}
                      className="absolute right-2.5 bottom-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-[0_6px_18px_var(--accent-glow)] transition-all duration-200 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100"
                    >
                      <Play className="h-4 w-4 fill-current pl-0.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="truncate text-sm font-semibold text-[var(--text)]">{a.name}</div>
                <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span className="truncate">{a.artist}</span>
                  {a.year && (
                    <span className="font-mono-code shrink-0 rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] text-[var(--text-subtle)]">
                      {a.year}
                    </span>
                  )}
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>
      ) : (
        /* ARTISTS (Option B): Featured Spotlight Row + A-Z Jump Bar + Compact Roster Directory */
        <div className="space-y-8">
          {/* Featured Most-Collected Artists */}
          {topArtists.length > 0 && (
            <section aria-label="Featured artists">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono-code text-[10.5px] font-bold tracking-[0.16em] text-[var(--text-subtle)] uppercase">
                  Most Collected
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
                {topArtists.map((a, idx) => (
                  <SpotlightCard key={`top-${a.name}`} delay={idx * 0.04} className="p-0">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenArtist(a.name)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenArtist(a.name);
                        }
                      }}
                      className="relative flex items-center gap-3 overflow-hidden p-3 text-left"
                    >
                      {a.cover && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 scale-125 bg-cover bg-center opacity-[0.14] blur-2xl saturate-150 transition-opacity duration-300 group-hover:opacity-[0.22]"
                          style={{ backgroundImage: `url('${a.cover}')` }}
                        />
                      )}

                      <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] shadow-[var(--shadow-sm)]">
                        <ArtistThumb
                          name={a.name}
                          cover={a.cover}
                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                          textClassName="font-display text-base font-extrabold text-[var(--accent-bright)]"
                        />
                      </div>

                      <div className="relative z-10 min-w-0 flex-1">
                        <div className="font-display truncate text-[15px] font-bold text-[var(--text)]">
                          {a.name}
                        </div>
                        <div className="font-mono-code mt-0.5 text-[10.5px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                          {a.count} {a.count === 1 ? 'track' : 'tracks'}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayArtist(a.name);
                        }}
                        aria-label={`Play ${a.name}`}
                        className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-[0_6px_16px_var(--accent-glow)] transition-transform hover:scale-105"
                      >
                        <Play className="h-3.5 w-3.5 fill-current pl-0.5" aria-hidden="true" />
                      </button>
                    </div>
                  </SpotlightCard>
                ))}
              </div>
            </section>
          )}

          {/* Quick A-Z Jump Bar */}
          <div
            aria-label="Jump to letter"
            className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-1"
          >
            {artistGroups.map(([letter]) => (
              <button
                key={letter}
                type="button"
                onClick={() => scrollToLetter(letter)}
                className="font-mono-code flex h-7.5 min-w-[30px] shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)]/65 px-2 text-[11px] font-semibold text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-bright)]"
              >
                {letter}
              </button>
            ))}
          </div>

          {/* Grouped A-Z Compact Roster Directory */}
          <div className="space-y-8">
            {artistGroups.map(([letter, list]) => (
              <section
                key={letter}
                id={`artist-group-${letter === '#' ? 'num' : letter}`}
                className="scroll-mt-[110px]"
              >
                <div className="mb-3 flex items-baseline justify-between border-b border-[var(--border)] pb-2">
                  <h2 className="font-display text-lg font-extrabold text-[var(--text)]">
                    {letter}
                  </h2>
                  <span className="font-mono-code text-[10px] font-semibold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
                    {list.length} {list.length === 1 ? 'artist' : 'artists'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((a) => (
                    <div
                      key={a.name}
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenArtist(a.name)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenArtist(a.name);
                        }
                      }}
                      className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/72 p-2.5 pr-3 transition-all duration-200 hover:border-[var(--accent-border)] hover:bg-[var(--surface-hover)]/65"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                        <ArtistThumb
                          name={a.name}
                          cover={a.cover}
                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                          textClassName="font-display text-sm font-bold text-[var(--accent-bright)]"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-[var(--text)]">
                          {a.name}
                        </div>
                        <div className="font-mono-code truncate text-[10.5px] text-[var(--text-muted)] uppercase">
                          {a.count} {a.count === 1 ? 'track' : 'tracks'}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayArtist(a.name);
                        }}
                        aria-label={`Shuffle ${a.name}`}
                        className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] transition-all hover:border-[var(--accent-border)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                      >
                        <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
