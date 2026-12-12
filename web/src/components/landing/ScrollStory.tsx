import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { CityStage } from '../three/CityScene';
import { SceneSkeleton } from '../three/SceneSkeleton';

gsap.registerPlugin(ScrollTrigger);

const CityScene = lazy(() => import('../three/CityScene'));

interface StoryStage {
  stage: 1 | 2 | 3 | 4;
  title: string;
  summary: string;
  detail: string;
}

const STAGES: StoryStage[] = [
  {
    stage: 1,
    title: 'Forecast',
    summary: 'Demand columns rise by zone 20 minutes before the rush.',
    detail: 'A LightGBM forecast with rain and match covariates (it beat Chronos-2 on our held-out seeds) surfaces hotspots in HSR, Koramangala and BTM before queues form.',
  },
  {
    stage: 2,
    title: 'Reposition',
    summary: 'Idle riders glide to the busiest dark stores ahead of orders.',
    detail: 'Riders only move to dark stores with shaded rest areas, trimming dead-head pickup legs without adding road speed.',
  },
  {
    stage: 3,
    title: 'Batch & route',
    summary: 'Nearby orders and same-society drops merge into tight loops.',
    detail: 'A 15-second rolling solver keeps routes short while unbatched baseline riders fall behind on longer single-order trips.',
  },
  {
    stage: 4,
    title: 'Monsoon',
    summary: 'Rain slows the fleet safely while routes bend around flood zones.',
    detail: 'Waterlogged corridors sink out of bounds, speed caps tighten automatically, and conformal delivery windows widen honestly.',
  },
];

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia('(min-width: 1024px)');
    const onChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    setIsDesktop(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export function ScrollStory() {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const isDesktop = useIsDesktop();
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(1);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    const pinEl = pinRef.current;
    if (!section || !pinEl || !isDesktop) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        ScrollTrigger.create({
          trigger: section,
          start: 'top top',
          end: '+=2400',
          pin: pinEl,
          scrub: true,
          anticipatePin: 1,
          onUpdate: (self) => {
            const p = self.progress;
            setProgress(p);
            const idx = Math.min(3, Math.floor(p * 4));
            setActiveStage((idx + 1) as 1 | 2 | 3 | 4);
          },
        });
      });
    }, sectionRef);

    return () => {
      ctx.revert();
    };
  }, [isDesktop]);

  const stageProgressPct = Math.max(25, Math.round((progress > 0 ? progress : activeStage / 4) * 100));

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="border-b border-line bg-paper"
    >
      <div
        ref={pinRef}
        className="max-w-[1200px] mx-auto px-4 sm:px-6 py-[72px] lg:pt-[88px] lg:pb-6 lg:h-screen flex flex-col justify-center"
      >
        <div className="mb-8 lg:mb-6 max-w-[560px]">
          <h2 className="text-[32px] sm:text-[36px] lg:text-[clamp(32px,4.2vh,44px)] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
            Four planning steps on every 15-second tick
          </h2>
          <p className="mt-3 text-base leading-[1.6] text-slate">
            {isDesktop
              ? 'Scroll through how RushLess prepares the Bengaluru South fleet before an order is ever packed.'
              : 'See how RushLess prepares the Bengaluru South fleet before an order is ever packed.'}
          </p>
        </div>

        {isDesktop ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-5 relative pl-6">
              {/* Thin vertical progress rail */}
              <div
                className="absolute left-0 top-1 bottom-1 w-[2px] bg-line rounded-full overflow-hidden"
                aria-hidden="true"
              >
                <div
                  className="w-full bg-teal transition-all duration-200"
                  style={{ height: `${stageProgressPct}%` }}
                />
              </div>

              <div className="space-y-4">
                {STAGES.map((item) => {
                  const isActive = activeStage === item.stage;
                  return (
                    <button
                      key={item.stage}
                      type="button"
                      onClick={() => {
                        setActiveStage(item.stage);
                        setProgress(item.stage / 4);
                      }}
                      className={`w-full min-h-[40px] text-left p-4 rounded-[12px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal ${
                        isActive
                          ? 'border-teal bg-teal-soft/45'
                          : 'border-transparent hover:border-line hover:bg-mist/60'
                      }`}
                    >
                      <div className="flex items-baseline gap-3">
                        <span
                          className={`text-sm font-medium tabular-nums ${
                            isActive ? 'text-teal' : 'text-faint'
                          }`}
                        >
                          0{item.stage}
                        </span>
                        <span className="text-lg font-semibold tracking-[-0.02em] text-ink">
                          {item.title}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-ink">{item.summary}</p>
                      {isActive && (
                        <p className="mt-1.5 text-sm leading-[1.55] text-slate">{item.detail}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="h-[320px] sm:h-[400px] lg:h-[clamp(320px,calc(100vh-300px),520px)] rounded-[20px] border border-line bg-mist/60 overflow-hidden relative">
                <Suspense fallback={<SceneSkeleton />}>
                  <CityScene stage={activeStage as CityStage} />
                </Suspense>
                <div className="absolute left-4 bottom-4 px-3 py-1.5 rounded-[6px] bg-paper/90 border border-line text-xs text-slate tabular-nums">
                  Stage {activeStage} of 4 — {STAGES[activeStage - 1].title}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {STAGES.map((item) => (
              <article key={item.stage} className="space-y-4">
                <div className="rounded-[12px] border border-line bg-paper p-5">
                  <div className="flex items-baseline gap-3">
                    <span className="text-sm font-medium text-teal tabular-nums">
                      0{item.stage}
                    </span>
                    <h3 className="text-lg font-semibold tracking-[-0.02em] text-ink">
                      {item.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-ink">{item.summary}</p>
                  <p className="mt-1.5 text-sm leading-[1.55] text-slate">{item.detail}</p>
                </div>

                <div className="h-[260px] sm:h-[340px] rounded-[20px] border border-line bg-mist/60 overflow-hidden relative pointer-events-none select-none">
                  <Suspense fallback={<SceneSkeleton />}>
                    <CityScene stage={item.stage as CityStage} />
                  </Suspense>
                  <div className="absolute left-4 bottom-4 px-3 py-1.5 rounded-[6px] bg-paper/90 border border-line text-xs text-slate tabular-nums">
                    Stage {item.stage} of 4 — {item.title}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
