import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ChevronDown, Mountain } from 'lucide-react';
import SoundToggle from './SoundToggle';

/**
 * The top of the journey (#90): a sky with hills that part as the client scrolls into the
 * quest. Three layers move at different speeds. Static with "reduce motion".
 */
export default function QuestHero({
  orgName,
  stageNumber,
  stageCount,
  currentTitle,
}: {
  orgName: string | null;
  stageNumber: number | null;
  stageCount: number;
  currentTitle: string | null;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const sun = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const far = useTransform(scrollYProgress, [0, 1], [0, 70]);
  const near = useTransform(scrollYProgress, [0, 1], [0, 20]);
  const text = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const s = (v: typeof sun) => (reduce ? undefined : v);

  return (
    <div ref={ref} className="relative h-[420px] sm:h-[460px] overflow-hidden rounded-3xl bg-gradient-to-b from-dssg-blue via-sky-700 to-sky-300">
      <motion.div style={{ y: s(sun) }} className="absolute right-[12%] top-16 w-24 h-24 rounded-full bg-amber-200 shadow-[0_0_80px_30px_rgba(253,230,138,0.45)]" aria-hidden="true" />
      <motion.svg style={{ y: s(far) }} viewBox="0 0 1200 300" preserveAspectRatio="none" className="absolute bottom-0 w-full h-48" aria-hidden="true">
        <path d="M0 220 L180 120 L330 200 L520 80 L700 190 L880 110 L1050 180 L1200 130 L1200 300 L0 300 Z" className="fill-sky-900/40" />
      </motion.svg>
      <motion.svg style={{ y: s(near) }} viewBox="0 0 1200 300" preserveAspectRatio="none" className="absolute bottom-0 w-full h-36" aria-hidden="true">
        <path d="M0 240 C200 170 380 260 600 210 C820 160 1000 250 1200 200 L1200 300 L0 300 Z" className="fill-emerald-600/80" />
        <path d="M0 270 C260 230 460 290 700 260 C900 235 1080 280 1200 260 L1200 300 L0 300 Z" className="fill-emerald-700" />
      </motion.svg>

      <motion.div style={{ y: s(text), opacity: s(fade) }} className="relative z-10 h-full flex flex-col px-6 sm:px-10 pt-8 text-white">
        <div className="flex justify-end">
          <SoundToggle />
        </div>
        <motion.p
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.25em] text-amber-200"
        >
          <Mountain size={14} aria-hidden="true" /> Your pro bono quest
        </motion.p>
        <motion.h1
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mt-2 mb-0 text-3xl sm:text-5xl font-display font-bold tracking-tight max-w-2xl text-white"
        >
          {orgName ? `${orgName}, your adventure with DSSG NYC` : 'Your adventure with DSSG NYC'}
        </motion.h1>
        <motion.p
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25 }}
          className="mt-3 text-sm sm:text-base text-blue-50 max-w-xl"
        >
          {stageNumber
            ? `Stage ${stageNumber} of ${stageCount}: ${currentTitle}. Scroll down to explore your trail.`
            : 'Every stage on your trail, from application to Ready to build.'}
        </motion.p>
        <motion.div
          className="mt-auto mb-24 self-center flex flex-col items-center text-xs font-bold uppercase tracking-widest text-white/80"
          animate={reduce ? undefined : { y: [0, 8, 0] }}
          transition={{ duration: 1.6, repeat: Infinity }}
          aria-hidden="true"
        >
          Scroll to begin
          <ChevronDown size={20} />
        </motion.div>
      </motion.div>
    </div>
  );
}
