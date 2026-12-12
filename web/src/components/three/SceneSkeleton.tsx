export function SceneSkeleton({
  className = '',
  night = false,
}: {
  className?: string;
  night?: boolean;
}) {
  return (
    <div
      className={`w-full h-full rounded-[20px] border animate-pulse flex items-center justify-center ${
        night ? 'bg-night-2 border-edge' : 'bg-mist border-line'
      } ${className}`}
      aria-label="Loading 3D city simulation"
    >
      <div
        className={`flex flex-col items-center gap-2 text-sm ${
          night ? 'text-haze' : 'text-faint'
        }`}
      >
        <div
          className={`w-8 h-8 rounded-full border-2 animate-spin ${
            night ? 'border-edge border-t-glow' : 'border-line border-t-teal'
          }`}
        />
        <span>Loading scene</span>
      </div>
    </div>
  );
}
