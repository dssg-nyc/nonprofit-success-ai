import { useRef, type CSSProperties } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ChevronDown, Rocket } from 'lucide-react';
import MapThemePicker from './MapThemePicker';
import SoundToggle from './SoundToggle';
import { mapThemeInfo, type MapTheme } from './mapTheme';

/** The striped synthwave sun, sand to orange. */
const SUN: CSSProperties = {
  background: 'linear-gradient(#F9B27A, #F47E2D 55%, #C9530E)',
  WebkitMaskImage: 'repeating-linear-gradient(#000 0 18px, transparent 18px 24px)',
  maskImage: 'repeating-linear-gradient(#000 0 18px, transparent 18px 24px)',
  boxShadow: '0 0 60px rgba(244,126,45,0.55)',
};

/** The perspective neon grid floor. */
const GRID: CSSProperties = {
  backgroundImage: 'linear-gradient(#4C9BFF 2px, transparent 2px), linear-gradient(90deg, #4C9BFF 2px, transparent 2px)',
  backgroundSize: '56px 36px',
  transform: 'perspective(240px) rotateX(58deg)',
  transformOrigin: 'center top',
};

const STARS: CSSProperties = {
  backgroundImage: [
    'radial-gradient(1.5px 1.5px at 8% 14%, #fff, transparent)',
    'radial-gradient(1px 1px at 22% 40%, #C7D4EA, transparent)',
    'radial-gradient(1.5px 1.5px at 37% 18%, #fff, transparent)',
    'radial-gradient(1px 1px at 51% 52%, #fff, transparent)',
    'radial-gradient(1px 1px at 63% 9%, #C7D4EA, transparent)',
    'radial-gradient(1.5px 1.5px at 78% 33%, #fff, transparent)',
    'radial-gradient(1px 1px at 91% 58%, #fff, transparent)',
    'radial-gradient(1px 1px at 14% 70%, #C7D4EA, transparent)',
  ].join(', '),
};

/**
 * The top of the journey (#90, #91): a neon night sky in Data Diplomats colours. The subway
 * theme sets a striped sun over a neon grid; the space voyage sets a ringed orange planet
 * over a starfield. Layers drift at different speeds as the client scrolls into the map.
 * Static with "reduce motion". The map style picker and the sound switch sit top right.
 */
export default function QuestHero({
  orgName,
  stageNumber,
  stageCount,
  currentTitle,
  theme,
  onThemeChange,
  heading,
  kicker,
}: {
  orgName: string | null;
  stageNumber: number | null;
  stageCount: number;
  currentTitle: string | null;
  theme: MapTheme;
  onThemeChange: (theme: MapTheme) => void;
  /** Replaces the client's title and line name, for the training journey (#124). */
  heading?: string;
  kicker?: string;
}) {
  const reduce = useReducedMotion();
  const info = mapThemeInfo(theme);
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const sky = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const floor = useTransform(scrollYProgress, [0, 1], [0, 30]);
  const text = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const s = (v: typeof sky) => (reduce ? undefined : v);
  const subway = theme === 'subway';

  const title = heading ?? (subway
    ? orgName
      ? `${orgName}: your ride on the Pro Bono Line`
      : 'Your ride on the Pro Bono Line'
    : orgName
      ? `${orgName}: your voyage with DSSG NYC`
      : 'Your voyage with DSSG NYC');

  return (
    <div ref={ref} className="relative h-[440px] sm:h-[470px] rounded-3xl bg-gradient-to-b from-[#00163A] via-[#002D72] to-[#0A3A8A]">
      {/* Scenery, clipped to the rounded hero. The picker menu stays outside the clip. */}
      <div className="absolute inset-0 overflow-hidden rounded-3xl" aria-hidden="true">
        {!subway && <motion.div style={{ ...STARS, y: s(floor) }} className="absolute inset-0 opacity-90" />}
        <motion.div style={{ y: s(sky) }} className="absolute -right-5 top-[192px] opacity-90 sm:opacity-100 sm:right-[10%] sm:top-[120px]">
          {subway ? (
            <div className="w-24 h-24 sm:w-44 sm:h-44 rounded-full" style={SUN} />
          ) : (
            <div className="relative w-24 h-24 sm:w-40 sm:h-40">
              <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_30%,#FDD5B1,#F47E2D_55%,#C9530E)] shadow-[0_0_60px_rgba(244,126,45,0.55)]" />
              <div className="absolute left-1/2 top-1/2 w-[170%] h-[34%] -translate-x-1/2 -translate-y-1/2 -rotate-[18deg] rounded-[50%] border-[3px] border-neon-sand/80" />
            </div>
          )}
        </motion.div>
        {subway ? (
          <motion.div
            style={{ y: s(floor) }}
            className="absolute -left-1/3 -right-1/3 bottom-0 h-36 overflow-hidden border-t-2 border-neon-blue/70 bg-[linear-gradient(#00163A,#00122E)] shadow-[0_-8px_30px_rgba(76,155,255,0.35)]"
          >
            <div className="absolute inset-x-0 top-0 h-[300%] opacity-80" style={GRID} />
          </motion.div>
        ) : (
          <motion.div style={{ y: s(floor) }} className="absolute -left-10 -right-10 -bottom-24 h-48 rounded-[50%] bg-[radial-gradient(ellipse_at_50%_0%,#1E4A8F,#00122E_70%)] border-t-2 border-neon-blue/60" />
        )}
      </div>

      <motion.div style={{ y: s(text), opacity: s(fade) }} className="relative z-10 h-full flex flex-col px-6 sm:px-10 pt-6 sm:pt-8 text-white">
        <div className="flex flex-wrap justify-end gap-2">
          <MapThemePicker theme={theme} onChange={onThemeChange} />
          <SoundToggle />
        </div>
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-5 flex items-center gap-3"
        >
          {subway ? (
            <span
              className="w-10 h-10 rounded-full bg-dssg-orange text-neon-night font-arcade font-extrabold text-xl flex items-center justify-center shadow-[0_0_14px_#F47E2D]"
              aria-hidden="true"
            >
              {kicker?.[0] ?? 'P'}
            </span>
          ) : (
            <span className="w-10 h-10 rounded-full border-2 border-dssg-orange text-dssg-orange flex items-center justify-center shadow-[0_0_14px_#F47E2D]" aria-hidden="true">
              <Rocket size={20} />
            </span>
          )}
          <span className="font-pixel text-xl uppercase tracking-wider text-neon-sand">{kicker ?? info.kicker}</span>
        </motion.div>
        <motion.h1
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mt-3 mb-0 font-arcade font-extrabold uppercase tracking-wide text-2xl sm:text-4xl leading-tight max-w-2xl text-white [text-shadow:0_0_14px_rgba(244,126,45,0.8)]"
        >
          {title}
        </motion.h1>
        <motion.p
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25 }}
          className="mt-3 mb-0 font-pixel text-xl uppercase text-neon-sand max-w-xl"
        >
          {stageNumber
            ? `${info.stageNoun} ${stageNumber} of ${stageCount} · ${currentTitle}`
            : `Every ${info.stageNoun.toLowerCase()}, from application to Ready to build`}
        </motion.p>
        <motion.div
          className="mt-auto mb-8 self-center flex flex-col items-center font-pixel text-lg uppercase tracking-widest text-white/85"
          animate={reduce ? undefined : { y: [0, 8, 0] }}
          transition={{ duration: 1.6, repeat: Infinity }}
          aria-hidden="true"
        >
          {info.travel}
          <ChevronDown size={20} />
        </motion.div>
      </motion.div>
    </div>
  );
}
