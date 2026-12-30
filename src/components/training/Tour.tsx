import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import type { TourStop } from '../../lib/trainingTour';
import { PRIMARY, SMALL } from './ui';

/**
 * The tour guide card (#132). It sits over the page without covering it: the workspace moves to
 * each section behind the card, and the menu entry it is talking about is ringed.
 */
export default function Tour({ stops, at, onGo, onEnd }: { stops: TourStop[]; at: number; onGo: (at: number) => void; onEnd: () => void }) {
  const stop = stops[at];
  const last = at === stops.length - 1;
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => card.current?.focus({ preventScroll: true }), []);
  return (
    <motion.div
      ref={card}
      role="dialog"
      aria-labelledby="tour-title"
      tabIndex={-1}
      onKeyDown={(e) => { if (e.key === 'Escape') onEnd(); }}
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed z-50 bottom-3 inset-x-3 sm:left-auto sm:right-5 sm:bottom-5 sm:w-96 max-h-[60vh] overflow-y-auto bento-card p-5 rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.6)] focus:outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="m-0 text-[10px] uppercase tracking-widest font-bold text-dssg-orange">Tour guide · Stop {at + 1} of {stops.length}</p>
        <button type="button" onClick={onEnd} aria-label="End the tour" className="w-11 h-11 -mt-3 -mr-3 inline-flex items-center justify-center text-slate-500"><X size={18} aria-hidden="true" /></button>
      </div>
      <div className="mission-track mb-3" aria-hidden="true"><motion.div initial={false} animate={{ width: `${((at + 1) / stops.length) * 100}%` }} /></div>
      <motion.div key={stop.section} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} aria-live="polite">
        <h2 id="tour-title" className="m-0 text-lg font-display font-bold text-dssg-blue">{stop.title}</h2>
        <p className="m-0 mt-2 text-sm text-slate-700 leading-relaxed">{stop.about}</p>
        <p className="m-0 mt-2 text-sm text-slate-900 font-bold leading-relaxed">{stop.todo}</p>
      </motion.div>
      <div className="flex items-center justify-between gap-3 mt-4">
        {/* aria-disabled, not disabled: a disabled button drops the keyboard's focus, and Escape with it. */}
        <button type="button" aria-disabled={at === 0} onClick={() => { if (at > 0) onGo(at - 1); }} className={`${SMALL} inline-flex items-center gap-2 ${at === 0 ? 'opacity-50' : ''}`}><ArrowLeft size={14} aria-hidden="true" /> Back</button>
        <button type="button" onClick={() => (last ? onEnd() : onGo(at + 1))} className={`${PRIMARY} inline-flex items-center gap-2 text-sm`}>
          {last ? 'Finish' : 'Next'} {!last && <ArrowRight size={14} aria-hidden="true" />}
        </button>
      </div>
    </motion.div>
  );
}
