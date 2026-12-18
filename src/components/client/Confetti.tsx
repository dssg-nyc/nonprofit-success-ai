import { useMemo } from 'react';
import { motion } from 'motion/react';

/** A confetti burst from the middle of the screen (#90). Decorative. */

const COLORS = ['#F47E2D', '#002D72', '#10B981', '#FBBF24', '#EC4899', '#38BDF8'];

export default function Confetti({ count, seed }: { count: number; seed: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        // A cheap deterministic spread so re-renders don't reshuffle the burst.
        const r = (n: number) => Math.abs(Math.sin(seed * 9301 + i * 49297 + n * 233)) % 1;
        return {
          id: i,
          x: (r(1) - 0.5) * 900,
          y: -200 - r(2) * 420,
          rotate: r(3) * 720 - 360,
          size: 6 + r(4) * 8,
          color: COLORS[i % COLORS.length],
          delay: r(5) * 0.15,
          round: r(6) > 0.6,
        };
      }),
    [count, seed],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden="true">
      <div className="absolute left-1/2 top-[45%]">
        {pieces.map((p) => (
          <motion.span
            key={p.id}
            className="absolute block"
            style={{ width: p.size, height: p.round ? p.size : p.size * 0.45, background: p.color, borderRadius: p.round ? 999 : 2 }}
            initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.6 }}
            animate={{
              x: [0, p.x * 0.6, p.x],
              y: [0, p.y, p.y + 900],
              rotate: p.rotate,
              opacity: [1, 1, 0],
              scale: 1,
            }}
            transition={{ duration: 2.4, delay: p.delay, ease: [0.2, 0.7, 0.4, 1], times: [0, 0.35, 1] }}
          />
        ))}
      </div>
    </div>
  );
}
