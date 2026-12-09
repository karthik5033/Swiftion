import { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { SceneSkeleton } from '../three/SceneSkeleton';
import { useReducedMotion } from '../three/useReducedMotion';

const CityScene = lazy(() => import('../three/CityScene'));

export function Hero() {
  const reducedMotion = useReducedMotion();

  const easeCurve: [number, number, number, number] = [0.22, 1, 0.36, 1];

  return (
    <section className="relative overflow-hidden border-b border-line bg-paper">
      <div className="max-w-[1200px] mx-auto px-6 pt-14 pb-16 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
          <div className="lg:col-span-6 relative z-10">
            <motion.h1
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: easeCurve }}
              className="text-[40px] sm:text-[52px] lg:text-[64px] font-semibold tracking-[-0.03em] leading-[1.05] text-ink"
            >
              <span className="block">Faster deliveries</span>
              <span className="block">without faster riders.</span>
            </motion.h1>

            <motion.p
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.12, ease: easeCurve }}
              className="mt-6 text-base sm:text-lg leading-[1.6] text-slate max-w-[520px]"
            >
              Swiftion runs dark-store picking, pre-rush positioning, and society-gate routing across Bengaluru South so orders land earlier at the same urban road speed.
            </motion.p>

            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.22, ease: easeCurve }}
              className="mt-8 flex flex-wrap items-center gap-3"
            >
              <Link
                to="/login"
                className="inline-flex items-center justify-center px-5 py-3 text-sm font-medium bg-ink text-paper hover:bg-ink/90 rounded-[6px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2"
              >
                Open control room
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center px-5 py-3 text-sm font-medium border border-line text-ink hover:bg-mist rounded-[6px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2"
              >
                See how it works
              </a>
            </motion.div>

            <motion.p
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.34, ease: easeCurve }}
              className="mt-5 text-sm text-faint tabular-nums"
            >
              Tested on 7 Bengaluru scenarios, 10 seeds each
            </motion.p>
          </div>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.14, ease: easeCurve }}
            className="lg:col-span-6 relative"
          >
            <div className="h-[340px] sm:h-[420px] lg:h-[540px] lg:-mr-24 xl:-mr-36">
              <Suspense fallback={<SceneSkeleton />}>
                <CityScene stage={0} />
              </Suspense>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
