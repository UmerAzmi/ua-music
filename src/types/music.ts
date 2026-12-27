export type ThemeMode = 'dark' | 'light';

export type ViewMode =
  | 'home'
  | 'library'
  | 'albums'
  | 'artists'
  | 'liked'
  | 'playlist'
  | 'album-detail'
  | 'artist-detail';

export type SortKey = 'title' | 'artist' | 'album' | 'duration';
export type RepeatMode = 'off' | 'all' | 'one';
export type DrawerMode = 'queue' | 'lyrics' | 'details' | null;

export interface Song {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  year?: string;
  genre?: string;
  track?: string;
  duration?: number;
  url: string;
  filename?: string;
  cover?: string;
  palette?: [string, string];
  lyrics?: string | null;
}

export interface AlbumItem {
  name: string;
  artist: string;
  year?: string;
  cover?: string;
  count: number;
}

export interface ArtistItem {
  name: string;
  cover?: string;
  count: number;
}

export interface GenreItem {
  name: string;
  count: number;
}

export interface Playlist {
  id: string;
  name: string;
  songIds: string[];
}

export interface VaultKeySlot {
  id: string;
  salt: string;
  iv: string;
  wrappedKey: string;
}

export interface VaultFile {
  v: number;
  alg: string;
  iter: number;
  salt?: string;
  iv: string;
  data: string;
  keys?: VaultKeySlot[];
}

export interface ToastMessage {
  id: string;
  text: string;
  variant?: 'default' | 'success' | 'error';
}
