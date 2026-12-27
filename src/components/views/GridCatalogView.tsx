import { Disc3, Mic2, Play } from 'lucide-react';
import type { AlbumItem, ArtistItem } from '../../types/music';
import { cn } from '../../lib/utils';
import { SpotlightCard } from '../ui/SpotlightCard';

interface GridCatalogViewProps {
  mode: 'albums' | 'artists';
  albums: AlbumItem[];
  artists: ArtistItem[];
  onOpenAlbum: (name: string) => void;
  onPlayAlbum: (name: string) => void;
  onOpenArtist: (name: string) => void;
  onPlayArtist: (name: string) => void;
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

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
        {isAlbums
          ? albums.map((a, idx) => (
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
                  <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-xl bg-[var(--surface-2)]">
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
                  <div className="truncate text-sm font-semibold text-[var(--text)]">{a.name}</div>
                  <div className="truncate text-xs text-[var(--text-muted)]">
                    {a.artist}
                    {a.year ? ` • ${a.year}` : ''}
                  </div>
                </div>
              </SpotlightCard>
            ))
          : artists.map((a, idx) => (
              <SpotlightCard key={a.name} delay={Math.min(idx * 0.015, 0.25)} className="p-3">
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
                  className="flex flex-col text-left"
                >
                  <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                    {a.cover ? (
                      <img
                        src={a.cover}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-subtle)]">
                        <Mic2 className="h-8 w-8" aria-hidden="true" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPlayArtist(a.name);
                      }}
                      aria-label={`Play ${a.name}`}
                      className={cn(
                        'absolute right-2.5 bottom-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-[0_6px_18px_var(--accent-glow)] transition-all duration-200 md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100'
                      )}
                    >
                      <Play className="h-4 w-4 fill-current pl-0.5" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="truncate text-sm font-semibold text-[var(--text)]">
                    {a.name}
                  </div>
                  <div className="font-mono-code truncate text-[11px] text-[var(--text-muted)] uppercase">
                    {a.count} {a.count === 1 ? 'track' : 'tracks'}
                  </div>
                </div>
              </SpotlightCard>
            ))}
      </div>
    </div>
  );
}
