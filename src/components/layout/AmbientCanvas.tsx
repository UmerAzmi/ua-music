interface AmbientCanvasProps {
  coverUrl?: string;
}

export function AmbientCanvas({ coverUrl }: AmbientCanvasProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Subtle architectural line grid */}
      <div className="bg-grid-pattern absolute inset-0 opacity-75" />

      {/* Dynamic soft artwork tint when a track is active */}
      {coverUrl && (
        <div
          className="absolute inset-0 scale-110 bg-cover bg-center opacity-[0.10] blur-2xl saturate-150 transition-all duration-700"
          style={{ backgroundImage: `url('${coverUrl}')` }}
        />
      )}

      {/* Smooth layered radial aurora gradients (shift subtly with active album cover) */}
      <div
        className="absolute -top-40 -right-36 h-[600px] w-[600px] rounded-full opacity-80 transition-[background] duration-700"
        style={{
          background:
            'radial-gradient(circle, var(--cover-tint-1, rgba(225, 29, 72, 0.22)) 0%, transparent 72%)',
        }}
      />

      <div
        className="absolute -bottom-40 left-[8%] h-[560px] w-[560px] rounded-full opacity-70 transition-[background] duration-700"
        style={{
          background:
            'radial-gradient(circle, var(--cover-tint-2, rgba(190, 18, 60, 0.16)) 0%, transparent 72%)',
        }}
      />
    </div>
  );
}
