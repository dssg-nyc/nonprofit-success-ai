import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { Check, Rocket } from 'lucide-react';
import type { ClientJourneyStepState } from '../../lib/clientJourney';
import { questProgress } from '../../lib/journeyQuests';
import { mapThemeInfo, type MapTheme, type MapThemeInfo } from './mapTheme';
import {
  TRAIL_WIDTH,
  checkpoint,
  currentFraction,
  layoutFor,
  pathFractionFromScroll,
  pointAt,
  trailHeight,
  trailPath,
  type TrailLayout,
} from './trailGeometry';

/**
 * The journey map (#90, #91): the client's journey in a neon, 80s-arcade look in Data
 * Diplomats colours, explored by scrolling. Two themes share one engine:
 *
 * - Neon subway (default): one straight line; each stage is a station.
 * - Space voyage: a winding orbit; each stage is a planet.
 *
 * As the client scrolls, the traveled line lights up in orange up to their current stage,
 * a marker (a train, or a rocket) rides it and stops there, stations and cards arrive, and
 * the background drifts (a grid for the subway, stars for space). Orange is where you are,
 * green is cleared, blue is still ahead.
 *
 * With "reduce motion" set, everything is drawn in place: the line lit to the current
 * stage, the marker parked there, no drifting or sliding.
 */

/** One stop on the map. Client steps and training weeks (#124) both fit. */
export type TrailStop = Pick<ClientJourneyStepState, 'title' | 'summary' | 'status' | 'quests'> & { id: string; path: string };

const ORANGE = '#F47E2D';
const DIM = '#1E4A8F';

function useIsDesktop(): boolean {
  const query = '(min-width: 768px)';
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setDesktop(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return desktop;
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`;

const GRID: CSSProperties = {
  backgroundImage:
    'linear-gradient(rgba(76,155,255,0.10) 1px, transparent 1px), linear-gradient(90deg, rgba(76,155,255,0.10) 1px, transparent 1px)',
  backgroundSize: '44px 44px',
};

/** Deterministic star positions, so the sky does not reshuffle on every render. */
function stars(count: number, seed: number): { x: number; y: number; r: number }[] {
  let s = seed;
  const next = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  return Array.from({ length: count }, () => ({ x: next() * 100, y: next() * 100, r: next() }));
}

/** Drifting background: a neon grid with lights for the subway, two starfields for space. */
function Scenery({ theme, progress, height }: { theme: MapTheme; progress: MotionValue<number>; height: number }) {
  const far = useTransform(progress, [0, 1], [0, -120]);
  const near = useTransform(progress, [0, 1], [0, -320]);
  const farStars = useMemo(() => stars(Math.round(height / 14), 7), [height]);
  const nearStars = useMemo(() => stars(Math.round(height / 40), 42), [height]);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      {theme === 'subway' ? (
        <>
          <motion.div style={{ ...GRID, y: far }} className="absolute inset-x-0 top-0 h-[calc(100%+160px)]" />
          <motion.div style={{ y: near }} className="absolute inset-x-0 top-0 h-[calc(100%+400px)]">
            {nearStars.map((p, i) => (
              <span
                key={i}
                className="absolute w-1 h-1 rounded-full"
                style={{
                  left: `${i % 2 ? 92 + p.r * 6 : 1 + p.r * 3}%`,
                  top: `${p.y}%`,
                  background: i % 3 ? '#4C9BFF' : ORANGE,
                  boxShadow: `0 0 8px ${i % 3 ? '#4C9BFF' : ORANGE}`,
                }}
              />
            ))}
          </motion.div>
        </>
      ) : (
        <>
          <motion.div style={{ y: far }} className="absolute inset-x-0 top-0 h-[calc(100%+160px)]">
            {farStars.map((p, i) => (
              <span
                key={i}
                className="absolute rounded-full bg-white"
                style={{ left: `${p.x}%`, top: `${p.y}%`, width: 1 + p.r, height: 1 + p.r, opacity: 0.35 + p.r * 0.4 }}
              />
            ))}
            <span className="absolute right-[6%] top-[30%] w-64 h-64 rounded-full bg-[radial-gradient(circle,rgba(76,155,255,0.16),transparent_70%)]" />
            <span className="absolute left-[4%] top-[70%] w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(244,126,45,0.12),transparent_70%)]" />
          </motion.div>
          <motion.div style={{ y: near }} className="absolute inset-x-0 top-0 h-[calc(100%+400px)]">
            {nearStars.map((p, i) => (
              <span
                key={i}
                className="absolute rounded-full bg-white"
                style={{ left: `${p.x}%`, top: `${p.y}%`, width: 2 + p.r, height: 2 + p.r, boxShadow: '0 0 6px #fff' }}
              />
            ))}
          </motion.div>
        </>
      )}
    </div>
  );
}

/** A station (subway) or a planet (space). */
function Node({ theme, status, index, reduce }: { theme: MapTheme; status: ClientJourneyStepState['status']; index: number; reduce: boolean }) {
  const isDone = status === 'completed';
  const isCurrent = status === 'current';

  if (theme === 'subway') {
    const ring = isCurrent
      ? 'w-12 h-12 border-dssg-orange shadow-[0_0_0_6px_rgba(244,126,45,0.18),0_0_22px_#F47E2D]'
      : isDone
        ? 'w-10 h-10 border-neon-green text-neon-green shadow-[0_0_10px_rgba(79,191,139,0.5)]'
        : 'w-10 h-10 border-neon-dim';
    return (
      <span className={`relative flex items-center justify-center rounded-full bg-neon-night border-[5px] ${ring}`}>
        {isDone && <Check size={18} strokeWidth={3} aria-hidden="true" />}
        {isCurrent && <span className="w-3 h-3 rounded-full bg-dssg-orange" />}
        {isCurrent && !reduce && (
          <motion.span
            className="absolute -inset-1 rounded-full border-2 border-dssg-orange"
            animate={{ scale: [1, 1.6], opacity: [0.7, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            aria-hidden="true"
          />
        )}
      </span>
    );
  }

  const fill = isDone
    ? 'bg-[radial-gradient(circle_at_35%_30%,#A7F3D0,#2F6B52_70%)] shadow-[0_0_14px_rgba(79,191,139,0.45)]'
    : isCurrent
      ? 'bg-[radial-gradient(circle_at_35%_30%,#FDD5B1,#F47E2D_55%,#C9530E)] shadow-[0_0_28px_rgba(244,126,45,0.7)]'
      : 'bg-[radial-gradient(circle_at_35%_30%,#5B7DB8,#1E3A6E_70%)] opacity-80';
  return (
    <span className={`relative block rounded-full ${isCurrent ? 'w-16 h-16' : 'w-12 h-12'} ${fill}`}>
      {index % 3 === 2 && (
        <span className="absolute left-1/2 top-1/2 w-[190%] h-[36%] -translate-x-1/2 -translate-y-1/2 -rotate-[18deg] rounded-[50%] border-2 border-neon-sand/70" />
      )}
      {isDone && (
        <span className="absolute -right-1 -top-1 w-5 h-5 rounded-full bg-neon-night border-2 border-neon-green text-neon-green flex items-center justify-center">
          <Check size={11} strokeWidth={3} aria-hidden="true" />
        </span>
      )}
      {isCurrent && !reduce && (
        <motion.span
          className="absolute -inset-2 rounded-full border-2 border-dssg-orange"
          animate={{ scale: [1, 1.5], opacity: [0.6, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
          aria-hidden="true"
        />
      )}
    </span>
  );
}

function Stop({
  step,
  index,
  theme,
  info,
  layout,
  desktop,
  height,
  done,
  total,
  reduce,
}: {
  step: TrailStop;
  index: number;
  theme: MapTheme;
  info: MapThemeInfo;
  layout: TrailLayout;
  desktop: boolean;
  height: number;
  done: number;
  total: number;
  reduce: boolean;
}) {
  const p = checkpoint(index, layout);
  const isDone = step.status === 'completed';
  const isCurrent = step.status === 'current';
  const leftSide = index % 2 === 0;

  // Subway: cards to the right of the line. Space, desktop: opposite the planet. Mobile: right.
  const cardStyle =
    theme === 'subway'
      ? desktop
        ? { left: '13%', right: '2%' }
        : { left: '22%', right: 0 }
      : desktop
        ? leftSide
          ? { left: '40%', width: '54%' }
          : { left: '6%', width: '54%' }
        : { left: '27%', right: 0 };
  const from = theme === 'space' && desktop ? (leftSide ? 70 : -70) : 50;

  const border = isCurrent
    ? 'border-dssg-orange shadow-[0_0_22px_rgba(244,126,45,0.45)]'
    : isDone
      ? 'border-neon-green/70'
      : 'border-neon-dim';

  return (
    <>
      <motion.div
        className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
        style={{ left: pct(p.x, TRAIL_WIDTH), top: pct(p.y, height) }}
        initial={reduce ? false : { scale: 0, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={{ once: true, margin: '-15% 0px' }}
        transition={{ type: 'spring', stiffness: 260, damping: 16 }}
      >
        <Node theme={theme} status={step.status} index={index} reduce={reduce} />
      </motion.div>

      {/* The card slides in, and its sign flickers on like a neon tube. */}
      <motion.div
        className="absolute z-30 -translate-y-1/2"
        style={{ ...cardStyle, top: pct(p.y, height) }}
        initial={reduce ? false : { opacity: 0, x: from }}
        whileInView={{ opacity: [0, 1, 0.55, 1], x: 0 }}
        viewport={{ once: true, margin: '-10% 0px' }}
        transition={{ type: 'spring', stiffness: 120, damping: 18, opacity: { duration: 0.6, times: [0, 0.4, 0.6, 1] } }}
      >
        <Link
          to={step.path}
          aria-current={isCurrent ? 'step' : undefined}
          className={`group block no-underline hover:no-underline bg-neon-panel/95 rounded-xl border-2 p-4 sm:p-5 transition-all hover:-translate-y-1 hover:border-neon-sand ${border}`}
        >
          <p className="m-0 font-pixel text-lg leading-none uppercase text-[#8DB8FF]">
            {info.stageNoun} {String(index + 1).padStart(2, '0')}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <h3
              className={`m-0 font-arcade font-semibold uppercase tracking-wide text-sm sm:text-base ${
                step.status === 'upcoming' ? 'text-[#8FA6CF]' : 'text-white'
              }`}
            >
              {step.title}
            </h3>
            {isCurrent && (
              <span className="font-pixel text-lg leading-none uppercase text-neon-night bg-dssg-orange px-2 py-0.5 shadow-[0_0_12px_#F47E2D]">
                ◀ {info.hereTag}
              </span>
            )}
            {isDone && <span className="font-pixel text-lg leading-none uppercase text-neon-green">✓ {info.doneTag}</span>}
          </div>
          <p className="m-0 text-sm text-neon-ink leading-relaxed mt-1.5 line-clamp-3">{step.summary}</p>
          {total > 0 && !isDone && (
            <p className="m-0 mt-2 font-pixel text-lg leading-none uppercase text-neon-green">
              Side quests {done}/{total}{' '}
              <span aria-hidden="true">
                {'▮'.repeat(done)}
                {'▯'.repeat(Math.max(0, total - done))}
              </span>
            </p>
          )}
        </Link>
      </motion.div>
    </>
  );
}

/** What travels with you: a train of light on the subway, a rocket in space. */
function Marker({ theme, moving, reduce }: { theme: MapTheme; moving: boolean; reduce: boolean }) {
  return (
    <motion.div
      animate={reduce ? undefined : moving ? { x: [-1, 1, -1] } : { y: [0, -6, 0] }}
      transition={{ duration: moving ? 0.3 : 1.4, repeat: Infinity, ease: 'easeInOut' }}
      className="flex flex-col items-center"
    >
      <span className="mb-1 font-pixel text-base leading-none uppercase text-neon-night bg-neon-sand px-1.5 py-0.5">You</span>
      {theme === 'subway' ? (
        <span className="relative block w-6 h-11 rounded-lg bg-dssg-orange shadow-[0_0_18px_#F47E2D] border-2 border-neon-sand">
          <span className="absolute left-1 right-1 top-1.5 h-2.5 rounded-sm bg-neon-night/80" />
          <span className="absolute bottom-1 left-1 w-1.5 h-1.5 rounded-full bg-white" />
          <span className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full bg-white" />
        </span>
      ) : (
        <span className="w-10 h-10 rounded-full bg-neon-night border-2 border-dssg-orange text-dssg-orange flex items-center justify-center shadow-[0_0_16px_#F47E2D]">
          <Rocket size={20} className={moving ? 'rotate-90' : ''} />
        </span>
      )}
    </motion.div>
  );
}

export default function QuestTrail({
  steps,
  checked,
  theme,
}: {
  steps: readonly TrailStop[];
  checked: ReadonlySet<string>;
  theme: MapTheme;
}) {
  const reduce = useReducedMotion() ?? false;
  const desktop = useIsDesktop();
  const info = mapThemeInfo(theme);
  const layout = layoutFor(theme, desktop);
  const n = steps.length;
  const height = trailHeight(n, layout);
  const d = trailPath(n, layout);
  const currentIndex = steps.findIndex((s) => s.status === 'current');
  const stopAt = currentFraction(currentIndex, n);

  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 65%', 'end 65%'] });
  const raw = useTransform(scrollYProgress, (p) => pathFractionFromScroll(p, n, layout));
  const drawn = useSpring(raw, { stiffness: 90, damping: 22, mass: 0.4 });
  // The traveled line lights up with the scroll, but only as far as the current stage.
  const lit = useTransform(drawn, (f) => Math.min(f, stopAt));

  const [marker, setMarker] = useState(() => pointAt(reduce ? stopAt : 0, n, layout));
  useMotionValueEvent(lit, 'change', (f) => {
    if (!reduce) setMarker(pointAt(f, n, layout));
  });
  useEffect(() => {
    setMarker(pointAt(reduce ? stopAt : lit.get(), n, layout));
  }, [reduce, stopAt, n, layout, lit]);
  const arrived = reduce || Math.abs(marker.y - pointAt(stopAt, n, layout).y) < 2;

  if (n === 0) return null;

  const subway = theme === 'subway';

  return (
    <section aria-label={subway ? 'Your subway map' : 'Your space map'}>
      <div
        ref={ref}
        className="relative rounded-3xl bg-neon-night border border-[#0056B3]/50 overflow-hidden shadow-[inset_0_0_80px_rgba(0,45,114,0.8)]"
        style={{ height }}
      >
        <Scenery theme={theme} progress={scrollYProgress} height={height} />

        <svg
          viewBox={`0 0 ${TRAIL_WIDTH} ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full z-0"
          aria-hidden="true"
        >
          {/* The line ahead. */}
          <path
            d={d}
            fill="none"
            stroke={DIM}
            strokeWidth={subway ? 10 : 4}
            strokeLinecap="round"
            strokeDasharray={subway ? undefined : '2 14'}
            vectorEffect="non-scaling-stroke"
          />
          {/* The traveled line: a soft glow under a bright core, lit as you scroll. */}
          <motion.path
            d={d}
            fill="none"
            stroke={ORANGE}
            strokeOpacity={0.28}
            strokeWidth={subway ? 24 : 16}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ pathLength: reduce ? stopAt : lit }}
          />
          <motion.path
            d={d}
            fill="none"
            stroke={ORANGE}
            strokeWidth={subway ? 10 : 5}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ pathLength: reduce ? stopAt : lit }}
          />
        </svg>

        {steps.map((step, i) => {
          const { done, total } = questProgress(step, checked);
          return (
            <Stop
              key={step.id}
              step={step}
              index={i}
              theme={theme}
              info={info}
              layout={layout}
              desktop={desktop}
              height={height}
              done={done}
              total={total}
              reduce={reduce}
            />
          );
        })}

        {currentIndex >= 0 && (
          <div
            data-testid="journey-marker"
            className="absolute z-40 pointer-events-none"
            style={{ left: pct(marker.x, TRAIL_WIDTH), top: pct(marker.y, height), transform: 'translate(-50%, -125%)' }}
            aria-hidden="true"
          >
            <Marker theme={theme} moving={!arrived} reduce={reduce} />
          </div>
        )}
      </div>
    </section>
  );
}
