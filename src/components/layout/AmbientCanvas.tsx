import { memo } from 'react';

interface AmbientCanvasProps {
  coverUrl?: string;
  warmth?: number; // 0..1 scroll warmth blend inspired by LOOP cream transitions
}

export const AmbientCanvas = memo(function AmbientCanvas({ coverUrl, warmth = 0 }: AmbientCanvasProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Subtle architectural drafting grid */}
      <div className="bg-grid-pattern absolute inset-0 opacity-75" />

      {/* Scroll-reactive warmth layer (subtle gallery silver -> warm cream in light; obsidian -> warm studio in dark) */}
      <div
        className="absolute inset-0 transform-gpu transition-opacity duration-300"
        style={{
          opacity: Math.max(0, Math.min(1, warmth)),
          background:
            'radial-gradient(120% 90% at 50% 85%, var(--bg-warm) 0%, transparent 78%)',
        }}
      />

      {/* Dynamic soft artwork tint when a track is active */}
      {coverUrl && (
        <div
          className="absolute inset-0 scale-110 transform-gpu bg-cover bg-center opacity-[0.08] blur-2xl saturate-150 transition-opacity duration-700"
          style={{ backgroundImage: `url('${coverUrl}')` }}
        />
      )}

      {/* Subtle cover-reactive corner aura gradients */}
      <div
        className="absolute -top-40 -right-32 h-[580px] w-[580px] transform-gpu rounded-full opacity-80 transition-[background] duration-700"
        style={{
          background:
            'radial-gradient(circle, var(--cover-tint-1, rgba(225, 29, 72, 0.22)) 0%, transparent 72%)',
        }}
      />

      <div
        className="absolute -bottom-44 left-[4%] h-[520px] w-[520px] transform-gpu rounded-full opacity-65 transition-[background] duration-700"
        style={{
          background:
            'radial-gradient(circle, var(--cover-tint-2, rgba(190, 18, 60, 0.16)) 0%, transparent 72%)',
        }}
      />
    </div>
  );
});
