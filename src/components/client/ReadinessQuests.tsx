import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Circle } from 'lucide-react';
import type { ClientJourneyStep } from '../../lib/clientJourney';
import { questProgress } from '../../lib/journeyQuests';
import ProgressRing from './ProgressRing';
import type { CelebrationEvent } from './useCelebration';

/**
 * Readiness quests for one step (#87, #90): small things the client's team can do while
 * DSSG works, so the next meeting goes faster. Saved on the account. Each check plays a
 * ding; finishing a step's quests earns a bigger celebration.
 */
export default function ReadinessQuests({
  step,
  checked,
  onToggle,
  celebrate,
  error,
  heading = 'Get ready while you wait',
  savedNote = 'Saved to your account.',
}: {
  step: Pick<ClientJourneyStep, 'quests' | 'title'>;
  checked: ReadonlySet<string>;
  onToggle: (id: string) => Promise<boolean>;
  celebrate: (e: CelebrationEvent) => void;
  error?: string | null;
  heading?: string;
  savedNote?: string;
}) {
  const reduce = useReducedMotion();
  const quests = step.quests ?? [];
  if (quests.length === 0) return null;
  const { done, total } = questProgress(step, checked);

  const toggle = async (id: string) => {
    const nowChecked = await onToggle(id);
    if (!nowChecked) return;
    if (done + 1 === total) {
      celebrate({ kind: 'questsDone', title: 'All quests done!', detail: `Your team is ready for ${step.title}.` });
    } else {
      celebrate({ kind: 'quest', title: 'Quest complete', detail: `${done + 1} of ${total} done` });
    }
  };

  return (
    <section className="t-card bg-white border border-slate-200 rounded-2xl p-5" aria-label="Readiness quests">
      <div className="flex items-center gap-3 mb-3">
        <ProgressRing done={done} total={total} />
        <div>
          <h2 className="text-base font-bold text-slate-900">{heading}</h2>
          <p className="text-xs text-slate-500">
            {done === total ? 'All done. Your team is ready for this step.' : `${done} of ${total} done. Each one makes the next meeting faster.`}
          </p>
        </div>
      </div>
      <ul className="space-y-2">
        {quests.map((q, i) => {
          const isDone = checked.has(q.id);
          return (
            <motion.li
              key={q.id}
              initial={reduce ? false : { opacity: 0, x: -16 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
            >
              <motion.button
                type="button"
                role="checkbox"
                aria-checked={isDone}
                onClick={() => void toggle(q.id)}
                whileTap={reduce ? undefined : { scale: 0.97 }}
                className={`w-full flex items-start gap-3 text-left rounded-xl border p-3 text-sm transition-colors ${
                  isDone ? 'border-emerald-200 bg-emerald-50 text-slate-500' : 'border-slate-200 hover:border-dssg-blue text-slate-700'
                }`}
              >
                <span className="relative w-5 h-5 shrink-0 mt-0.5">
                  <AnimatePresence initial={false} mode="wait">
                    {isDone ? (
                      <motion.span
                        key="done"
                        initial={reduce ? false : { scale: 0, rotate: -90 }}
                        animate={{ scale: 1, rotate: 0 }}
                        exit={{ scale: 0 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                        className="absolute inset-0 rounded-full bg-emerald-500 text-white flex items-center justify-center"
                      >
                        <Check size={13} strokeWidth={3} aria-hidden="true" />
                      </motion.span>
                    ) : (
                      <motion.span key="todo" initial={false} exit={{ scale: 0 }} className="absolute inset-0 text-slate-300">
                        <Circle size={20} aria-hidden="true" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                <span className={isDone ? 'line-through' : ''}>{q.label}</span>
              </motion.button>
            </motion.li>
          );
        })}
      </ul>
      {error && <p className="text-xs text-red-600 mt-3">{error}</p>}
      <p className="text-[11px] text-slate-400 mt-3">{savedNote}</p>
    </section>
  );
}
