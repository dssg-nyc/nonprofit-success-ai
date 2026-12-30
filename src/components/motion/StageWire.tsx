import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface WireStop {
  id: string;
  label: string;
  state: 'done' | 'current' | 'ahead';
  to?: string;
}

/** The training week's circuit, for any journey: nodes spring in and the wire lights up to "you are here". */
export default function StageWire({ stops, label, named = false }: { stops: readonly WireStop[]; label: string; /** Short names that still fit under the nodes on a phone. */ named?: boolean }) {
  if (stops.length < 2) return null;
  const current = stops.findIndex((s) => s.state === 'current');
  const reached = current >= 0 ? current : stops.filter((s) => s.state === 'done').length - 1;
  const edge = `${50 / stops.length}%`;
  return (
    <section className="t-card bg-white border border-slate-200 rounded-2xl p-4 sm:p-5" aria-label={label}>
      <p className="m-0 mb-4 text-[10px] font-bold uppercase tracking-[0.2em] text-dssg-blue">{label}</p>
      <div className="relative">
        <div className="t-wire" style={{ left: edge, right: edge }} aria-hidden="true">
          <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: Math.max(0, reached) / (stops.length - 1) }} transition={{ duration: 1.1, ease: 'easeOut' }} />
        </div>
        <ol className="relative grid m-0 p-0 list-none" style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}>
          {stops.map((s, i) => {
            const body = (
              <>
                <span className={`w-13 h-13 max-sm:w-9 max-sm:h-9 max-sm:mt-2 rounded-full border-[3px] bg-neon-night flex items-center justify-center font-bold ${
                  s.state === 'done' ? 'border-neon-green text-neon-green' : s.state === 'current' ? 't-next border-dssg-orange text-dssg-orange' : 'border-neon-dim text-slate-400'
                }`}>
                  {s.state === 'done' ? <Check size={18} aria-hidden="true" /> : i + 1}
                </span>
                <span className={`text-xs font-bold text-center px-0.5 ${named ? '' : 'max-sm:sr-only'} ${s.state === 'current' ? 'text-dssg-orange' : 'text-slate-600'}`}>{s.label}</span>
              </>
            );
            return (
              <motion.li key={s.id} aria-current={s.state === 'current' ? 'step' : undefined} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 16, delay: 0.15 + i * 0.1 }}>
                {s.to ? (
                  <Link to={s.to} className="flex flex-col items-center gap-2 no-underline hover:no-underline hover:-translate-y-1" aria-label={`${s.label}: ${s.state === 'done' ? 'done' : s.state === 'current' ? 'you are here' : 'coming up'}`}>{body}</Link>
                ) : (
                  <div className="flex flex-col items-center gap-2">{body}</div>
                )}
              </motion.li>
            );
          })}
        </ol>
      </div>
      {current >= 0 && <p className="sm:hidden m-0 mt-3 text-center text-xs font-bold text-dssg-orange">You are here: {stops[current].label}</p>}
    </section>
  );
}
