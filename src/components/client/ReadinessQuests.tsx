import { CheckCircle, Circle } from 'lucide-react';
import type { ClientJourneyStep } from '../../lib/clientJourney';
import { questProgress } from '../../lib/journeyQuests';
import ProgressRing from './ProgressRing';

/**
 * Readiness quests for one step (#87): small things the client's team can do
 * while DSSG works, so the next meeting goes faster. Checked state lives in
 * this browser for now.
 */
export default function ReadinessQuests({
  step,
  checked,
  onToggle,
}: {
  step: Pick<ClientJourneyStep, 'quests'>;
  checked: ReadonlySet<string>;
  onToggle: (id: string) => void;
}) {
  const quests = step.quests ?? [];
  if (quests.length === 0) return null;
  const { done, total } = questProgress(step, checked);

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5" aria-label="Readiness quests">
      <div className="flex items-center gap-3 mb-3">
        <ProgressRing done={done} total={total} />
        <div>
          <h2 className="text-base font-bold text-slate-900">Get ready while you wait</h2>
          <p className="text-xs text-slate-500">
            {done === total ? 'All done. Your team is ready for this step.' : `${done} of ${total} done. Each one makes the next meeting faster.`}
          </p>
        </div>
      </div>
      <ul className="space-y-2">
        {quests.map((q) => {
          const isDone = checked.has(q.id);
          return (
            <li key={q.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={isDone}
                onClick={() => onToggle(q.id)}
                className={`w-full flex items-start gap-3 text-left rounded-xl border p-3 text-sm transition-colors ${
                  isDone ? 'border-emerald-200 bg-emerald-50 text-slate-500' : 'border-slate-200 hover:border-dssg-blue text-slate-700'
                }`}
              >
                {isDone ? (
                  <CheckCircle size={18} className="text-emerald-500 shrink-0 mt-0.5 motion-safe:animate-[pulse_0.4s_ease-out_1]" />
                ) : (
                  <Circle size={18} className="text-slate-300 shrink-0 mt-0.5" />
                )}
                <span className={isDone ? 'line-through' : ''}>{q.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-[11px] text-slate-400 mt-3">Your checks are saved in this browser.</p>
    </section>
  );
}
