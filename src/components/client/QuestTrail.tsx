import { useEffect, useRef, useState } from 'react';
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
import {
  Check,
  Compass,
  Flag,
  Lock,
  Map as MapIcon,
  Rocket,
  Scale,
  Send,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { ClientJourneyStepId, ClientJourneyStepState } from '../../lib/clientJourney';
import { clientStepPagePath } from '../../lib/clientJourney';
import { questProgress } from '../../lib/journeyQuests';
import ProgressRing from './ProgressRing';
import {
  DESKTOP_LAYOUT,
  MOBILE_LAYOUT,
  TRAIL_WIDTH,
  checkpoint,
  currentFraction,
  pathFractionFromScroll,
  pointAt,
  trailHeight,
  trailPath,
  type TrailLayout,
} from './trailGeometry';

/**
 * The quest trail (#90): the client's journey as a winding path they explore by scrolling.
 *
 * - The path draws itself as the client scrolls down.
 * - An explorer marker walks the path with the scroll and stops at the current step.
 * - Each step is a checkpoint with a floating landmark; its card slides in from the side.
 * - Scenery drifts at different speeds behind the path (parallax).
 *
 * With "reduce motion" set, everything is drawn in place: full path, marker at the
 * current step, no drifting or sliding.
 */

const LANDMARK: Record<ClientJourneyStepId, LucideIcon> = {
  application_approved: Send,
  initial_meeting: Users,
  budget_check: Scale,
  data_ethics_committee: ShieldCheck,
  scoping: MapIcon,
  hackathon_ready: Rocket,
  membership: Flag,
};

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

/** Drifting scenery behind the trail. */
function Scenery({ progress, height }: { progress: MotionValue<number>; height: number }) {
  const far = useTransform(progress, [0, 1], [0, -120]);
  const near = useTransform(progress, [0, 1], [0, -320]);
  const rows = Math.max(1, Math.round(height / 250));
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <motion.div style={{ y: far }} className="absolute inset-0">
        {Array.from({ length: rows }, (_, i) => (
          <div
            key={`cloud-${i}`}
            className="absolute rounded-full bg-white/70 blur-[1px]"
            style={{ top: i * 250 + 40, left: i % 2 ? '62%' : '8%', width: 120 + (i % 3) * 40, height: 34 }}
          />
        ))}
      </motion.div>
      <motion.div style={{ y: near }} className="absolute inset-0">
        {Array.from({ length: rows * 2 }, (_, i) => (
          <svg
            key={`tree-${i}`}
            viewBox="0 0 40 60"
            className="absolute w-8 h-12 opacity-70"
            style={{ top: i * 130 + 90, left: i % 2 ? `${86 + (i % 3) * 3}%` : `${2 + (i % 4) * 2}%` }}
          >
            <polygon points="20,2 38,44 2,44" className="fill-emerald-300" />
            <polygon points="20,14 34,50 6,50" className="fill-emerald-400" />
            <rect x="17" y="48" width="6" height="10" className="fill-amber-700/60" />
          </svg>
        ))}
      </motion.div>
    </div>
  );
}

function Checkpoint({
  step,
  index,
  layout,
  height,
  done,
  total,
  reduce,
}: {
  step: ClientJourneyStepState;
  index: number;
  layout: TrailLayout;
  height: number;
  done: number;
  total: number;
  reduce: boolean;
}) {
  const p = checkpoint(index, layout);
  const isDone = step.status === 'completed';
  const isCurrent = step.status === 'current';
  const Landmark = LANDMARK[step.id];
  const leftSide = index % 2 === 0;
  const desktop = layout === DESKTOP_LAYOUT;

  // Desktop: the card sits opposite its checkpoint. Mobile: always to the right.
  const cardStyle = desktop
    ? leftSide
      ? { left: '40%', width: '54%' }
      : { left: '6%', width: '54%' }
    : { left: '27%', right: 0 };
  const from = desktop ? (leftSide ? 70 : -70) : 50;

  return (
    <>
      {/* The checkpoint node. */}
      <motion.div
        className="absolute -translate-x-1/2 -translate-y-1/2 z-20"
        style={{ left: pct(p.x, TRAIL_WIDTH), top: pct(p.y, height) }}
        initial={reduce ? false : { scale: 0, rotate: -45 }}
        whileInView={{ scale: 1, rotate: 0 }}
        viewport={{ once: true, margin: '-15% 0px' }}
        transition={{ type: 'spring', stiffness: 260, damping: 16 }}
      >
        {isCurrent && !reduce && (
          <motion.span
            className="absolute inset-0 rounded-full bg-dssg-orange/40"
            animate={{ scale: [1, 1.9], opacity: [0.6, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            aria-hidden="true"
          />
        )}
        <span
          className={`relative w-12 h-12 rounded-full flex items-center justify-center border-4 shadow-lg ${
            isDone
              ? 'bg-emerald-500 border-emerald-200 text-white'
              : isCurrent
                ? 'bg-dssg-orange border-orange-200 text-white'
                : 'bg-white border-slate-200 text-slate-300'
          }`}
        >
          {isDone ? <Check size={22} strokeWidth={3} aria-hidden="true" /> : isCurrent ? <Landmark size={20} aria-hidden="true" /> : <Lock size={18} aria-hidden="true" />}
        </span>
      </motion.div>

      {/* A floating landmark beside the checkpoint (desktop only: mobile has no room). */}
      {desktop && (
        <motion.div
          className="absolute z-10 -translate-y-1/2 pointer-events-none"
          style={{ left: pct(p.x + (leftSide ? -150 : 90), TRAIL_WIDTH), top: pct(p.y - 40, height) }}
          animate={reduce ? undefined : { y: [0, -10, 0] }}
          transition={{ duration: 3 + (index % 3), repeat: Infinity, ease: 'easeInOut' }}
          aria-hidden="true"
        >
          <span
            className={`flex items-center justify-center w-14 h-14 rounded-2xl rotate-6 shadow-md ${
              isDone ? 'bg-emerald-100 text-emerald-600' : isCurrent ? 'bg-orange-100 text-dssg-orange' : 'bg-slate-100 text-slate-300'
            }`}
          >
            <Landmark size={26} />
          </span>
        </motion.div>
      )}

      {/* The step card. */}
      <motion.div
        className="absolute z-30 -translate-y-1/2"
        style={{ ...cardStyle, top: pct(p.y, height) }}
        initial={reduce ? false : { opacity: 0, x: from, rotate: from > 0 ? 3 : -3 }}
        whileInView={{ opacity: 1, x: 0, rotate: 0 }}
        viewport={{ once: true, margin: '-10% 0px' }}
        transition={{ type: 'spring', stiffness: 120, damping: 18 }}
      >
        <Link
          to={clientStepPagePath(step)}
          aria-current={isCurrent ? 'step' : undefined}
          className={`group block bg-white rounded-2xl border p-4 sm:p-5 transition-all hover:-translate-y-1 hover:shadow-xl ${
            isCurrent ? 'border-dssg-orange shadow-lg shadow-orange-900/10' : 'border-slate-200 shadow-sm'
          } ${step.status === 'upcoming' ? 'opacity-85' : ''}`}
        >
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="m-0 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Stage {index + 1}</p>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <h3 className="m-0 text-base sm:text-lg font-bold text-slate-900 group-hover:text-dssg-blue">{step.title}</h3>
                {isCurrent && (
                  <span className="text-[9px] font-bold uppercase tracking-widest text-white bg-dssg-orange rounded-full px-2 py-0.5">
                    You are here
                  </span>
                )}
                {isDone && (
                  <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5">
                    Done
                  </span>
                )}
              </div>
              <p className="m-0 text-sm text-slate-600 leading-relaxed mt-1 line-clamp-3">{step.summary}</p>
            </div>
            {total > 0 && !isDone && (
              <div className="flex flex-col items-center gap-1 shrink-0" title={`${done} of ${total} readiness quests done`}>
                <ProgressRing done={done} total={total} size={38} />
                <span className="text-[10px] font-bold text-slate-400">
                  {done}/{total}
                </span>
              </div>
            )}
          </div>
        </Link>
      </motion.div>
    </>
  );
}

export default function QuestTrail({
  steps,
  checked,
}: {
  steps: readonly ClientJourneyStepState[];
  checked: ReadonlySet<string>;
}) {
  const reduce = useReducedMotion() ?? false;
  const desktop = useIsDesktop();
  const layout = desktop ? DESKTOP_LAYOUT : MOBILE_LAYOUT;
  const n = steps.length;
  const height = trailHeight(n, layout);
  const d = trailPath(n, layout);
  const currentIndex = steps.findIndex((s) => s.status === 'current');
  const stopAt = currentFraction(currentIndex, n);

  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 65%', 'end 65%'] });
  const raw = useTransform(scrollYProgress, (p) => pathFractionFromScroll(p, n, layout));
  const drawn = useSpring(raw, { stiffness: 90, damping: 22, mass: 0.4 });

  // The explorer follows the scroll down the path but never past the current step.
  const [marker, setMarker] = useState(() => pointAt(reduce ? stopAt : 0, n, layout));
  useMotionValueEvent(drawn, 'change', (f) => {
    if (!reduce) setMarker(pointAt(Math.min(f, stopAt), n, layout));
  });
  useEffect(() => {
    setMarker(pointAt(reduce ? stopAt : Math.min(drawn.get(), stopAt), n, layout));
  }, [reduce, stopAt, n, layout, drawn]);
  const arrived = reduce || Math.abs(marker.y - pointAt(stopAt, n, layout).y) < 2;

  if (n === 0) return null;

  return (
    <section aria-label="Your quest map">
      <div
        ref={ref}
        className="relative rounded-3xl bg-gradient-to-b from-sky-50 via-emerald-50/60 to-amber-50/70 border border-slate-200/70 overflow-hidden"
        style={{ height }}
      >
        <Scenery progress={scrollYProgress} height={height} />

        <svg
          viewBox={`0 0 ${TRAIL_WIDTH} ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full z-0"
          aria-hidden="true"
        >
          {/* The trail ahead: a faint dotted path. */}
          <path d={d} fill="none" stroke="#cbd5e1" strokeWidth={10} strokeLinecap="round" strokeDasharray="2 22" vectorEffect="non-scaling-stroke" />
          {/* The explored trail: draws itself as you scroll. */}
          <motion.path
            d={d}
            fill="none"
            stroke="url(#trail-gradient)"
            strokeWidth={8}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ pathLength: reduce ? 1 : drawn }}
          />
          <defs>
            <linearGradient id="trail-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="60%" stopColor="#F47E2D" />
              <stop offset="100%" stopColor="#002D72" />
            </linearGradient>
          </defs>
        </svg>

        {steps.map((step, i) => {
          const { done, total } = questProgress(step, checked);
          return <Checkpoint key={step.id} step={step} index={i} layout={layout} height={height} done={done} total={total} reduce={reduce} />;
        })}

        {/* The explorer: you. */}
        {currentIndex >= 0 && (
          <div
            className="absolute z-40 pointer-events-none"
            style={{ left: pct(marker.x, TRAIL_WIDTH), top: pct(marker.y, height), transform: 'translate(-50%, -135%)' }}
            aria-hidden="true"
          >
            <motion.div
              animate={reduce ? undefined : arrived ? { y: [0, -8, 0] } : { rotate: [-6, 6, -6] }}
              transition={{ duration: arrived ? 1.4 : 0.5, repeat: Infinity, ease: 'easeInOut' }}
              className="flex flex-col items-center"
            >
              <span className="mb-1 rounded-full bg-dssg-blue text-white text-[10px] font-bold px-2 py-0.5 shadow">You</span>
              <span className="w-9 h-9 rounded-full bg-white border-2 border-dssg-blue text-dssg-blue flex items-center justify-center shadow-lg">
                <Compass size={20} />
              </span>
            </motion.div>
          </div>
        )}
      </div>
    </section>
  );
}
