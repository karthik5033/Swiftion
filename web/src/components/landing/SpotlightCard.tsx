import type { MouseEvent, ReactNode } from 'react';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import { useReducedMotion } from '../three/useReducedMotion';

const REVEAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function SectionEyebrow({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={clsx(
        'inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-haze',
        className,
      )}
    >
      {/* Coframe-style 2x2 grid glyph */}
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="text-glow">
        <rect x="0" y="0" width="4" height="4" fill="currentColor" />
        <rect x="6" y="0" width="4" height="4" fill="currentColor" opacity="0.45" />
        <rect x="0" y="6" width="4" height="4" fill="currentColor" opacity="0.45" />
        <rect x="6" y="6" width="4" height="4" fill="currentColor" />
      </svg>
      {children}
    </p>
  );
}

export function Reveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, delay, ease: REVEAL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'article';
}

export function SpotlightCard({
  children,
  className = '',
  as = 'div',
}: SpotlightCardProps) {
  const handleMouseMove = (event: MouseEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    event.currentTarget.style.setProperty('--spot-x', `${x}px`);
    event.currentTarget.style.setProperty('--spot-y', `${y}px`);
  };

  const Component = as;

  return (
    <Component
      onMouseMove={handleMouseMove}
      className={clsx(
        'group relative overflow-hidden rounded-2xl border border-edge bg-night-2 shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[transform,border-color] duration-300 hover:-translate-y-0.5 hover:border-fg/20',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(520px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgb(var(--glow) / 0.08), transparent 60%)',
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </Component>
  );
}
