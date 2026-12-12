import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useTheme } from '../../lib/theme';
import { SceneSkeleton } from '../three/SceneSkeleton';
import { Reveal, SectionEyebrow, SpotlightCard } from './SpotlightCard';

gsap.registerPlugin(ScrollTrigger);

const CityStoryMap = lazy(() => import('./CityStoryMap'));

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
  const [theme] = useTheme();
  const isDark = theme === 'dark';
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const isDesktop = useIsDesktop();
  const [activeStage, setActiveStage] = useState<1 | 2 | 3 | 4>(1);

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

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="bg-night"
    >
      <div
        ref={pinRef}
        className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 md:py-32 lg:pt-[84px] lg:pb-10 lg:h-screen flex flex-col"
      >
        <Reveal className="mx-auto mb-8 lg:mb-6 max-w-[720px] text-center shrink-0">
          <SectionEyebrow>How it works</SectionEyebrow>
          <h2 className="mt-3 text-[32px] sm:text-[36px] lg:text-[clamp(28px,4vh,40px)] font-normal tracking-[-0.035em] leading-[1.08] text-gradient">
            Four planning steps on
            <br className="hidden sm:block" />{' '}
            <span className="text-gradient-glow">every 15-second tick</span>
          </h2>
          <p className="mt-3 text-[15px] leading-[1.65] text-haze [@media(min-width:1024px)_and_(max-height:760px)]:hidden">
            {isDesktop
              ? 'Scroll through how RushLess prepares the Bengaluru South fleet before an order is ever packed.'
              : 'See how RushLess prepares the Bengaluru South fleet before an order is ever packed.'}
          </p>
        </Reveal>

        {isDesktop ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch lg:flex-1 lg:min-h-0">
            <div className="lg:col-span-5 lg:min-h-0 lg:overflow-y-auto flex flex-col justify-center">
              <div className="divide-y divide-edge/60 border-l-2 border-edge">
                {STAGES.map((item) => {
                  const isActive = activeStage === item.stage;
                  return (
                    <button
                      key={item.stage}
                      type="button"
                      onClick={() => setActiveStage(item.stage)}
                      style={{
                        borderLeftColor: isActive ? 'rgb(var(--glow))' : 'transparent',
                      }}
                      className="-ml-[2px] w-full min-h-[40px] border-l-2 pl-5 py-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                    >
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze tabular-nums">
                          0{item.stage}
                        </span>
                        <span
                          className={`text-lg tracking-[-0.02em] ${
                            isActive ? 'font-medium text-fg' : 'font-normal text-haze'
                          }`}
                        >
                          {item.title}
                        </span>
                      </div>
                      {isActive && (
                        <div className="mt-2 space-y-1.5">
                          <p className="text-sm font-medium text-fg/90">{item.summary}</p>
                          <p className="text-sm leading-[1.6] text-haze">{item.detail}</p>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col lg:min-h-0">
              <div className="h-[340px] sm:h-[420px] lg:h-full lg:min-h-0 rounded-2xl border border-edge bg-night-2 shadow-[0_1px_2px_rgb(0_0_0/0.04)] overflow-hidden flex flex-col">
                <div className="h-9 px-4 border-b border-edge bg-night-2 flex items-center justify-between gap-4 shrink-0">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-2 h-2 rounded-full bg-fg/15" />
                    <span className="w-2 h-2 rounded-full bg-fg/15" />
                    <span className="w-2 h-2 rounded-full bg-fg/15" />
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze tabular-nums">
                    Stage {activeStage} of 4 — {STAGES[activeStage - 1].title}
                  </span>
                </div>
                <div className="relative flex-1 min-h-0 bg-[linear-gradient(180deg,rgb(var(--night-3)),rgb(var(--night)))]">
                  <Suspense fallback={<SceneSkeleton night={isDark} className="border-0" />}>
                    <CityStoryMap stage={activeStage} night={isDark} />
                  </Suspense>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {STAGES.map((item) => (
              <article key={item.stage} className="space-y-4">
                <SpotlightCard className="p-5">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze tabular-nums">
                      0{item.stage}
                    </span>
                    <h3 className="text-lg font-normal tracking-[-0.02em] text-fg">
                      {item.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-fg/90">{item.summary}</p>
                  <p className="mt-1.5 text-sm leading-[1.55] text-haze">{item.detail}</p>
                </SpotlightCard>

                <div className="h-[380px] sm:h-[480px] rounded-2xl border border-edge bg-night-2 shadow-[0_1px_2px_rgb(0_0_0/0.04)] overflow-hidden flex flex-col pointer-events-none select-none">
                  <div className="h-9 px-4 border-b border-edge bg-night-2 flex items-center justify-between gap-4 shrink-0">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="w-2 h-2 rounded-full bg-fg/15" />
                      <span className="w-2 h-2 rounded-full bg-fg/15" />
                      <span className="w-2 h-2 rounded-full bg-fg/15" />
                    </div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze tabular-nums">
                      Stage {item.stage} of 4 — {item.title}
                    </span>
                  </div>
                  <div className="relative flex-1 min-h-0 bg-[linear-gradient(180deg,rgb(var(--night-3)),rgb(var(--night)))]">
                    <Suspense fallback={<SceneSkeleton night={isDark} className="border-0" />}>
                      <CityStoryMap stage={item.stage} night={isDark} />
                    </Suspense>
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
