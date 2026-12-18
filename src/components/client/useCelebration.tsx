import { useCallback, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { PartyPopper, Sparkles, Trophy } from 'lucide-react';
import Confetti from './Confetti';
import { playSound, type JourneySound } from './sound';

/**
 * Milestone celebrations (#90): a confetti burst, a toast and a sound. Only for real
 * progress — a quest the team checked off, or a stage DSSG completed. With "reduce motion"
 * set, the confetti is skipped and the toast simply appears.
 */

export interface CelebrationEvent {
  kind: JourneySound;
  title: string;
  detail?: string;
}

const ICON: Record<JourneySound, typeof Sparkles> = {
  quest: Sparkles,
  questsDone: Sparkles,
  milestone: PartyPopper,
  finale: Trophy,
};

export function useCelebration() {
  const reduce = useReducedMotion();
  const [event, setEvent] = useState<(CelebrationEvent & { id: number }) | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const celebrate = useCallback((e: CelebrationEvent) => {
    playSound(e.kind);
    window.clearTimeout(timer.current);
    setEvent({ ...e, id: Date.now() });
    timer.current = window.setTimeout(() => setEvent(null), e.kind === 'quest' ? 1800 : 3600);
  }, []);

  const bigBurst = event && event.kind !== 'quest';
  const Icon = event ? ICON[event.kind] : Sparkles;

  const node = (
    <>
      {event && !reduce && <Confetti key={event.id} count={bigBurst ? 90 : 24} seed={event.id} />}
      <div className="fixed inset-x-0 bottom-6 z-[61] flex justify-center px-4 pointer-events-none" role="status" aria-live="polite">
        <AnimatePresence>
          {event && (
            <motion.div
              key={event.id}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.8 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 380, damping: 22 }}
              className={`pointer-events-auto flex items-center gap-3 rounded-2xl px-5 py-3 shadow-2xl ${
                bigBurst ? 'bg-dssg-blue text-white' : 'bg-white text-slate-900 border border-slate-200'
              }`}
            >
              <motion.span
                animate={reduce ? undefined : { rotate: [0, -15, 15, -8, 0], scale: [1, 1.25, 1] }}
                transition={{ duration: 0.7 }}
                className={bigBurst ? 'text-dssg-orange-light' : 'text-dssg-orange'}
              >
                <Icon size={bigBurst ? 26 : 20} aria-hidden="true" />
              </motion.span>
              <span>
                <strong className="block text-sm">{event.title}</strong>
                {event.detail && <span className={`text-xs ${bigBurst ? 'text-blue-100' : 'text-slate-500'}`}>{event.detail}</span>}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );

  return { celebrate, node };
}
