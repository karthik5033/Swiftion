import { Suspense, lazy } from 'react';
import { useTheme } from '../../lib/theme';
import type { MapStage } from './CityStoryMap';

const CityStoryMap = lazy(() => import('./CityStoryMap'));

/** A framed, theme-aware window onto one stage of the Bengaluru South map story. */
export function StoryMapFrame({ stage, className = '' }: { stage: MapStage; className?: string }) {
  const [theme] = useTheme();
  return (
    <div className={`relative overflow-hidden rounded-xl border border-edge bg-night-3 ${className}`}>
      <Suspense fallback={<div className="h-full w-full animate-pulse bg-night-3" />}>
        <CityStoryMap stage={stage} night={theme === 'dark'} />
      </Suspense>
    </div>
  );
}
