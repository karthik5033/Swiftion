import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { useReducedMotion } from '../three/useReducedMotion';
import { LiveMiniDashboard } from './LiveMiniDashboard';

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
    <section className="border-b border-line bg-mist/40">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-[72px] md:py-[128px]">
        <div className="max-w-[600px]">
          <h2 className="text-[32px] sm:text-[36px] lg:text-[48px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
            See your fleet and the ghost baseline side by side
          </h2>
          <p className="mt-4 text-base leading-[1.6] text-slate">
            The control room replays the unbatched baseline fleet on the exact same order stream and seed so shift leads can inspect every minute saved.
          </p>
        </div>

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
            className="rounded-[20px] border border-line bg-paper shadow-soft overflow-hidden"
          >
            {/* Browser window chrome */}
            <div className="h-11 px-4 border-b border-line bg-mist/70 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-line" />
                <span className="w-2.5 h-2.5 rounded-full bg-line" />
                <span className="w-2.5 h-2.5 rounded-full bg-line" />
              </div>
              <div className="min-w-0 px-3 py-1 rounded-[6px] bg-paper border border-line text-xs text-faint truncate max-w-[200px] sm:max-w-[260px]">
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
