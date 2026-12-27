import type { Song, ThemeMode } from '../types/music';

export interface CoverGradientPalette {
  accent1: string;
  accent2: string;
  fg: string;
  glow: string;
  tint1: string;
  tint2: string;
}

const DEFAULT_DARK: CoverGradientPalette = {
  accent1: '#e11d48',
  accent2: '#fb7185',
  fg: '#ffffff',
  glow: 'rgba(225, 29, 72, 0.36)',
  tint1: 'rgba(225, 29, 72, 0.22)',
  tint2: 'rgba(190, 18, 60, 0.16)',
};

const DEFAULT_LIGHT: CoverGradientPalette = {
  accent1: '#be123c',
  accent2: '#e11d48',
  fg: '#ffffff',
  glow: 'rgba(190, 18, 60, 0.26)',
  tint1: 'rgba(190, 18, 60, 0.13)',
  tint2: 'rgba(225, 29, 72, 0.10)',
};

function parseHex(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  weightB: number
): [number, number, number] {
  const t = Math.max(0, Math.min(1, weightB));
  return [
    a[0] * (1 - t) + b[0] * t,
    a[1] * (1 - t) + b[1] * t,
    a[2] * (1 - t) + b[2] * t,
  ];
}

function luma([r, g, b]: [number, number, number]): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * Tune extracted cover colors subtly per theme so the progress bar, wave,
 * volume fill, and ambient studio aura reflect the current album artwork
 * while preserving UA Music legibility and dark-crimson harmony.
 */
export function resolveCoverPalette(
  song: Song | null,
  theme: ThemeMode
): CoverGradientPalette {
  const fallback = theme === 'light' ? DEFAULT_LIGHT : DEFAULT_DARK;
  if (!song?.palette || song.palette.length < 2) {
    return fallback;
  }

  const raw1 = parseHex(song.palette[0]);
  const raw2 = parseHex(song.palette[1]);
  if (!raw1 || !raw2) return fallback;

  // Gently anchor cover colors (~18% blend) toward signature crimson for cohesion
  const crimson: [number, number, number] = theme === 'light' ? [190, 18, 60] : [225, 29, 72];
  let rgb1 = mixRgb(raw1, crimson, 0.16);
  let rgb2 = mixRgb(raw2, crimson, 0.14);

  if (theme === 'dark') {
    // Keep colors visible on dark obsidian surfaces without darkening into the track
    if (luma(rgb1) < 0.34) rgb1 = mixRgb(rgb1, [255, 255, 255], 0.28);
    if (luma(rgb2) < 0.38) rgb2 = mixRgb(rgb2, [255, 255, 255], 0.34);
  } else {
    // Keep colors rich enough against warm alabaster in Light mode
    if (luma(rgb1) > 0.62) rgb1 = mixRgb(rgb1, [24, 16, 20], 0.34);
    if (luma(rgb2) > 0.68) rgb2 = mixRgb(rgb2, [24, 16, 20], 0.26);
  }

  const accent1 = rgbToHex(rgb1[0], rgb1[1], rgb1[2]);
  const accent2 = rgbToHex(rgb2[0], rgb2[1], rgb2[2]);
  const avgLuma = (luma(rgb1) + luma(rgb2)) / 2;
  const fg = avgLuma > 0.62 ? '#0b0b0f' : '#ffffff';

  const r1 = Math.round(rgb1[0]);
  const g1 = Math.round(rgb1[1]);
  const b1 = Math.round(rgb1[2]);
  const r2 = Math.round(rgb2[0]);
  const g2 = Math.round(rgb2[1]);
  const b2 = Math.round(rgb2[2]);

  return {
    accent1,
    accent2,
    fg,
    glow: `rgba(${r1}, ${g1}, ${b1}, ${theme === 'light' ? 0.28 : 0.40})`,
    tint1: `rgba(${r1}, ${g1}, ${b1}, ${theme === 'light' ? 0.14 : 0.24})`,
    tint2: `rgba(${r2}, ${g2}, ${b2}, ${theme === 'light' ? 0.10 : 0.18})`,
  };
}
