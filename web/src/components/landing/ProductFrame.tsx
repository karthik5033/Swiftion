import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useReducedMotion } from '../three/useReducedMotion';
import { LiveMiniDashboard } from './LiveMiniDashboard';
import { Reveal, SectionEyebrow } from './SpotlightCard';

export function ProductFrame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 85%', 'center 55%'],
  });

  const rotateX = useTransform(scrollYProgress, [0, 1], [18, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);

  return (
    <section className="bg-night">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 md:py-32">
        <Reveal className="mx-auto max-w-[720px] text-center">
          <SectionEyebrow>Control room</SectionEyebrow>
          <h2 className="mt-3 text-[32px] sm:text-[36px] lg:text-[48px] font-normal tracking-[-0.035em] leading-[1.08] text-gradient">
            See your fleet and the ghost baseline
            <br className="hidden sm:block" />{' '}
            <span className="text-gradient-glow">side by side</span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.65] text-haze">
            The control room replays the unbatched baseline fleet on the exact same order stream and seed so shift leads can inspect every minute saved.
          </p>
        </Reveal>

        <div
          ref={containerRef}
          className="mt-10"
          style={{ perspective: '1200px' }}
        >
          <motion.div
            style={
              reducedMotion
                ? undefined
                : {
                    rotateX,
                    scale,
                    transformOrigin: '50% 80%',
                  }
            }
            className="rounded-2xl border border-edge bg-night-2 overflow-hidden shadow-[0_1px_2px_rgb(0_0_0/0.04)]"
          >
            {/* Browser window chrome */}
            <div className="h-11 px-4 border-b border-edge bg-night-2 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2 h-2 rounded-full bg-fg/15" />
                <span className="w-2 h-2 rounded-full bg-fg/15" />
                <span className="w-2 h-2 rounded-full bg-fg/15" />
              </div>
              <div className="min-w-0 px-3 py-1 rounded-[6px] bg-night border border-edge text-xs text-haze truncate max-w-[200px] sm:max-w-[260px]">
                app.rushless.in/app/live
              </div>
              <div className="w-10 hidden sm:block" aria-hidden="true" />
            </div>

            <LiveMiniDashboard />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
