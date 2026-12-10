import { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'framer-motion';

interface Point {
  x: number;
  y: number;
}

const APPROACH_CURVE: readonly [Point, Point, Point, Point] = [
  { x: 314, y: 218 },
  { x: 272, y: 218 },
  { x: 238, y: 194 },
  { x: 204, y: 174 },
];

const OUTBOUND_CURVE: readonly [Point, Point, Point, Point] = [
  { x: 204, y: 174 },
  { x: 296, y: 174 },
  { x: 360, y: 120 },
  { x: 448, y: 114 },
];

const PHASES = [
  'Out of stock at nearest store',
  'Rerouted to HSR Sector 2',
  'Bag ready as rider arrives',
] as const;

const RESTING_PROGRESS = 0.9;
const LOOP_DURATION_S = 7.2;

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function cubicPoint(
  curve: readonly [Point, Point, Point, Point],
  u: number,
  axis: 'x' | 'y',
): number {
  const mt = 1 - u;
  const p0 = curve[0][axis];
  const p1 = curve[1][axis];
  const p2 = curve[2][axis];
  const p3 = curve[3][axis];
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * u * p1 +
    3 * mt * u * u * p2 +
    u * u * u * p3
  );
}

function sampleRiderAxis(v: number, axis: 'x' | 'y'): number {
  if (v <= 0.36) return APPROACH_CURVE[0][axis];
  if (v <= 0.62) {
    const u = easeInOutCubic((v - 0.36) / (0.62 - 0.36));
    return cubicPoint(APPROACH_CURVE, u, axis);
  }
  if (v < 0.64) return OUTBOUND_CURVE[0][axis];
  if (v <= 0.88) {
    const u = easeInOutCubic((v - 0.64) / (0.88 - 0.64));
    return cubicPoint(OUTBOUND_CURVE, u, axis);
  }
  return OUTBOUND_CURVE[3][axis];
}

export function LeverStoreAnimation() {
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef, { amount: 0.25 });
  const prefersReduced = useReducedMotion() ?? false;

  const cycle = useMotionValue(prefersReduced ? RESTING_PROGRESS : 0);
  const [phase, setPhase] = useState<0 | 1 | 2>(prefersReduced ? 2 : 0);

  useMotionValueEvent(cycle, 'change', (latest) => {
    if (prefersReduced) return;
    const next: 0 | 1 | 2 = latest < 0.28 ? 0 : latest < 0.61 ? 1 : 2;
    setPhase((prev) => (prev === next ? prev : next));
  });

  useEffect(() => {
    if (prefersReduced) {
      cycle.set(RESTING_PROGRESS);
      setPhase(2);
      return;
    }
    if (!isInView) {
      return;
    }
    cycle.set(0);
    setPhase(0);
    const controls = animate(cycle, 1, {
      duration: LOOP_DURATION_S,
      repeat: Infinity,
      ease: 'linear',
    });
    return () => controls.stop();
  }, [isInView, prefersReduced, cycle]);

  const orderPinOpacity = useTransform(cycle, [0, 0.06, 0.95, 1], [0.25, 1, 1, 0.25]);
  const deliveredOpacity = useTransform(cycle, [0.85, 0.89, 0.95, 1], [0, 1, 1, 0]);

  const dashedRouteOpacity = useTransform(cycle, [0, 0.06, 0.18, 0.28], [0, 0.9, 0.9, 0]);
  const stockoutTagOpacity = useTransform(
    cycle,
    [0, 0.07, 0.11, 0.15, 0.19, 0.23, 0.95, 1],
    [0, 0, 1, 0.3, 1, 1, 1, 0],
  );
  const koramangalaAmberOpacity = useTransform(
    cycle,
    [0, 0.07, 0.12, 0.22, 0.32, 0.95, 1],
    [0, 0, 1, 0.75, 0.4, 0.4, 0],
  );

  const hsrActiveOpacity = useTransform(cycle, [0.24, 0.3, 0.95, 1], [0, 1, 1, 0]);
  const tealRouteLength = useTransform(cycle, [0, 0.26, 0.44, 1], [0, 0, 1, 1]);
  const tealRouteOpacity = useTransform(cycle, [0, 0.25, 0.28, 0.95, 1], [0, 0, 1, 1, 0]);

  const slot1Opacity = useTransform(cycle, [0.34, 0.42, 0.95, 1], [0, 1, 1, 0]);
  const slot2Opacity = useTransform(cycle, [0.43, 0.51, 0.95, 1], [0, 1, 1, 0]);
  const slot3Opacity = useTransform(cycle, [0.52, 0.61, 0.95, 1], [0, 1, 1, 0]);

  const approachLineOpacity = useTransform(cycle, [0.3, 0.36, 0.95, 1], [0, 0.75, 0.75, 0]);

  const bagReadyOpacity = useTransform(cycle, [0.6, 0.63, 0.95, 1], [0, 1, 1, 0]);
  const checkLength = useTransform(cycle, [0.61, 0.66], [0, 1]);

  const handoffRingR = useTransform(cycle, [0.6, 0.62, 0.72], [4, 5, 17]);
  const handoffRingOpacity = useTransform(cycle, [0.6, 0.62, 0.72], [0, 0.8, 0]);

  const riderX = useTransform(cycle, (v) => sampleRiderAxis(v, 'x'));
  const riderY = useTransform(cycle, (v) => sampleRiderAxis(v, 'y'));
  const riderOpacity = useTransform(cycle, [0.33, 0.37, 0.94, 0.99], [0, 1, 1, 0]);

  return (
    <div
      ref={containerRef}
      className="rounded-[12px] border border-line bg-paper p-3.5 sm:p-4"
      role="group"
      aria-label="Animation showing an order rerouted from out-of-stock Koramangala to HSR Sector 2, where picker packing finishes just as the incoming rider arrives for a zero-wait handoff."
    >
      <svg
        viewBox="0 0 560 238"
        className="w-full h-[222px] sm:h-[244px]"
        fill="none"
        aria-hidden="true"
      >
        {/* Dashed grey route from Koramangala (fades out on stock-out) */}
        <motion.path
          d="M 196 58 C 296 58, 360 108, 448 114"
          stroke="#A7ADB3"
          strokeWidth={1.5}
          strokeDasharray="5 5"
          strokeLinecap="round"
          style={{ opacity: prefersReduced ? 0 : dashedRouteOpacity }}
        />

        {/* Incoming rider approach path into HSR Sector 2 */}
        <motion.path
          d="M 314 218 C 272 218, 238 194, 204 174"
          stroke="#0F6E68"
          strokeWidth={1.5}
          strokeDasharray="3 4"
          strokeLinecap="round"
          style={{ opacity: prefersReduced ? 0.75 : approachLineOpacity }}
        />
        <motion.text
          x={320}
          y={222}
          fill="#5B626B"
          fontSize={11}
          fontWeight={500}
          style={{ opacity: prefersReduced ? 0.9 : approachLineOpacity }}
        >
          Incoming rider
        </motion.text>

        {/* Solid teal delivery route from HSR Sector 2 to Order pin */}
        <motion.path
          d="M 204 174 C 296 174, 360 120, 448 114"
          stroke="#0F6E68"
          strokeWidth={1.75}
          strokeLinecap="round"
          // reduced motion parks the cycle at RESTING_PROGRESS, where both resolve to 1
          style={{ pathLength: tealRouteLength, opacity: tealRouteOpacity }}
        />

        {/* Store 1: Koramangala (nearest) */}
        <rect
          x={24}
          y={20}
          width={172}
          height={76}
          rx={8}
          fill="#FFFFFF"
          stroke="#E3E5E1"
          strokeWidth={1.5}
        />
        <motion.rect
          x={24}
          y={20}
          width={172}
          height={76}
          rx={8}
          fill="none"
          stroke="#B7791F"
          strokeWidth={1.5}
          style={{ opacity: prefersReduced ? 0.45 : koramangalaAmberOpacity }}
        />
        <text x={38} y={42} fill="#1A1D21" fontSize={13} fontWeight={600}>
          Koramangala
        </text>
        <text x={38} y={57} fill="#8D939A" fontSize={11}>
          Nearest store
        </text>

        <motion.g style={{ opacity: prefersReduced ? 1 : stockoutTagOpacity }}>
          <rect
            x={38}
            y={66}
            width={82}
            height={20}
            rx={4}
            fill="#FFFFFF"
            stroke="#B7791F"
            strokeWidth={1.25}
          />
          <text
            x={79}
            y={79.5}
            textAnchor="middle"
            fill="#B7791F"
            fontSize={10.5}
            fontWeight={500}
          >
            Out of stock
          </text>
        </motion.g>

        {/* Store 2: HSR Sector 2 */}
        <rect
          x={24}
          y={124}
          width={180}
          height={96}
          rx={8}
          fill="#FFFFFF"
          stroke="#1A1D21"
          strokeWidth={1.5}
        />
        <motion.rect
          x={24}
          y={124}
          width={180}
          height={96}
          rx={8}
          fill="none"
          stroke="#0F6E68"
          strokeWidth={1.5}
          style={{ opacity: prefersReduced ? 1 : hsrActiveOpacity }}
        />
        <text x={38} y={146} fill="#1A1D21" fontSize={13} fontWeight={600}>
          HSR Sector 2
        </text>
        <text x={38} y={166} fill="#5B626B" fontSize={11}>
          Picker queue
        </text>

        {/* 3-slot picker-queue bar */}
        {[38, 66, 94].map((slotX, idx) => {
          const fillOpacity = idx === 0 ? slot1Opacity : idx === 1 ? slot2Opacity : slot3Opacity;
          return (
            <g key={slotX}>
              <rect
                x={slotX}
                y={175}
                width={22}
                height={10}
                rx={3}
                fill="#FFFFFF"
                stroke="#E3E5E1"
                strokeWidth={1.25}
              />
              <motion.rect
                x={slotX}
                y={175}
                width={22}
                height={10}
                rx={3}
                fill="#0F6E68"
                style={{ opacity: prefersReduced ? 1 : fillOpacity }}
              />
            </g>
          );
        })}

        {/* Bag tile at HSR Sector 2 */}
        <rect
          x={154}
          y={148}
          width={36}
          height={36}
          rx={7}
          fill="#FFFFFF"
          stroke="#E3E5E1"
          strokeWidth={1.5}
        />
        <path
          d="M 166 161 V 158 C 166 155.5 168.2 154 172 154 C 175.8 154 178 155.5 178 158 V 161"
          stroke="#8D939A"
          strokeWidth={1.35}
          strokeLinecap="round"
        />
        <rect
          x={163}
          y={161}
          width={18}
          height={15}
          rx={3}
          stroke="#8D939A"
          strokeWidth={1.35}
        />

        <motion.g style={{ opacity: prefersReduced ? 1 : bagReadyOpacity }}>
          <rect
            x={154}
            y={148}
            width={36}
            height={36}
            rx={7}
            fill="#E3F1EF"
            stroke="#0F6E68"
            strokeWidth={1.5}
          />
          <motion.path
            d="M 164 166.5 L 170 172.5 L 181 160.5"
            stroke="#0F6E68"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ pathLength: checkLength }}
          />
        </motion.g>
        <text x={172} y={200} textAnchor="middle" fill="#8D939A" fontSize={10.5}>
          Bag
        </text>

        {/* Zero-wait handoff ring pulse at HSR bay */}
        <motion.circle
          cx={204}
          cy={174}
          r={handoffRingR}
          fill="none"
          stroke="#0F6E68"
          strokeWidth={1.5}
          style={{ opacity: prefersReduced ? 0 : handoffRingOpacity }}
        />

        {/* Order pin on the right */}
        <motion.g style={{ opacity: prefersReduced ? 1 : orderPinOpacity }}>
          <circle
            cx={470}
            cy={114}
            r={22}
            fill="#FFFFFF"
            stroke="#1A1D21"
            strokeWidth={1.5}
          />
          <motion.circle
            cx={470}
            cy={114}
            r={22}
            fill="#E3F1EF"
            stroke="#0F6E68"
            strokeWidth={1.5}
            style={{ opacity: prefersReduced ? 1 : deliveredOpacity }}
          />
          <path
            d="M 470 101 C 464.5 101 460 105.4 460 110.8 C 460 117.7 470 127 470 127 C 470 127 480 117.7 480 110.8 C 480 105.4 475.5 101 470 101 Z"
            fill="#FFFFFF"
            stroke="#1A1D21"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <circle cx={470} cy={110.5} r={3} fill="#0F6E68" />
          <text
            x={470}
            y={152}
            textAnchor="middle"
            fill="#1A1D21"
            fontSize={12}
            fontWeight={500}
          >
            Order pin
          </text>
        </motion.g>

        {/* Rider dot traveling to HSR bay then to Order pin */}
        <motion.circle
          cx={prefersReduced ? 448 : riderX}
          cy={prefersReduced ? 114 : riderY}
          r={9}
          fill="#E3F1EF"
          stroke="#0F6E68"
          strokeWidth={1.25}
          style={{ opacity: prefersReduced ? 1 : riderOpacity }}
        />
        <motion.circle
          cx={prefersReduced ? 448 : riderX}
          cy={prefersReduced ? 114 : riderY}
          r={4.5}
          fill="#0F6E68"
          style={{ opacity: prefersReduced ? 1 : riderOpacity }}
        />
      </svg>

      {/* Phase caption row */}
      <div className="mt-2 pt-2.5 border-t border-line flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs">
        {PHASES.map((label, idx) => {
          const active = phase === idx;
          return (
            <div
              key={label}
              className={`inline-flex items-center gap-1.5 transition-colors ${
                active ? 'text-ink font-medium' : 'text-faint'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                  active ? 'bg-teal' : 'bg-line'
                }`}
                aria-hidden="true"
              />
              <span>{label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
