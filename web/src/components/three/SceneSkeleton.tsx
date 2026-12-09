export function SceneSkeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`w-full h-full rounded-[20px] bg-mist border border-line animate-pulse flex items-center justify-center ${className}`}
      aria-label="Loading 3D city simulation"
    >
      <div className="flex flex-col items-center gap-2 text-faint text-sm">
        <div className="w-8 h-8 rounded-full border-2 border-line border-t-teal animate-spin" />
        <span>Loading scene</span>
      </div>
    </div>
  );
}
