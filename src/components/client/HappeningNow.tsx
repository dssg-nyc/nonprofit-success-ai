import { Link } from 'react-router-dom';
import { ArrowRight, Clock, User } from 'lucide-react';
import type { ClientJourneyStepState } from '../../lib/clientJourney';
import type { JourneyStatusView } from '../../lib/journeyProgress';
import { clientStepPagePath } from '../../lib/clientJourney';
import { questProgress } from '../../lib/journeyQuests';
import { partnerPulseNote } from '../../agents/pulse/partnerNote';
import { usePulseSignal } from '../pulse/usePulseSignal';
import ProgressRing from './ProgressRing';

/**
 * "What's happening now" (#87): the current step, what is going on, how long
 * it usually takes, and who acts next — so a wait never feels silent.
 *
 * With `engagement` (the stage row the current step mirrors), it also shows Pulse's two
 * facts in the partner's words: how long the step has been open and when something last
 * happened (#136). Pulse's staff status and reasons are not shown here.
 */
export default function HappeningNow({
  step,
  checked,
  status,
  engagement = null,
}: {
  /** The in-progress stage row for the current step, when there is one. */
  engagement?: { id: string; stage: string } | null;
  step: ClientJourneyStepState | null;
  checked: ReadonlySet<string>;
  status?: JourneyStatusView | null;
}) {
  const pulse = usePulseSignal(step && engagement ? engagement.id : null);
  const note =
    step && engagement && pulse.phase === 'ready' ? partnerPulseNote(pulse.result.data, engagement.stage) : null;
  if (!step) {
    return (
      <section className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5" aria-label="What's happening now">
        <h2 className="font-bold text-emerald-800">Your journey is complete</h2>
        <p className="text-sm text-emerald-700 mt-1">Your project is ready to build. Thank you for working with DSSG NYC.</p>
      </section>
    );
  }
  const { done, total } = questProgress(step, checked);

  return (
    <section className="t-card bg-white border-2 border-dssg-blue rounded-2xl p-5 space-y-3" aria-label="What's happening now">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-dssg-blue">What’s happening now · {step.title}</p>
      <p className="text-slate-800 leading-relaxed">{step.happeningNow}</p>
      <dl className="grid sm:grid-cols-2 gap-2 text-sm">
        <div className="flex items-center gap-2 text-slate-600">
          <Clock size={16} className="text-slate-400" aria-hidden="true" />
          <dt className="sr-only">Typical wait</dt>
          <dd>
            <span className="text-slate-400">Typical wait:</span> {step.typicalWait}
          </dd>
        </div>
        <div className="flex items-center gap-2 text-slate-600">
          <User size={16} className="text-slate-400" aria-hidden="true" />
          <dt className="sr-only">Who acts next</dt>
          <dd>
            <span className="text-slate-400">{status?.contactName ? 'Your DSSG contact:' : 'Next move:'}</span>{' '}
            {status?.contactName ? `${status.contactName}${status.contactRole ? `, ${status.contactRole}` : ''}` : step.nextHuman}
          </dd>
        </div>
      </dl>
      {note && (
        <p className="text-sm text-slate-600" aria-label="Progress on this step">
          {note.elapsed}
          {note.lastActivity ? ` ${note.lastActivity}` : ''}
          {note.overdue && (
            <span className="block mt-1 text-amber-700">
              This is longer than this step usually takes.{' '}
              {status?.contactName ? `${status.contactName} can tell you what it is waiting on.` : 'Your DSSG contact can tell you what it is waiting on.'}
            </span>
          )}
        </p>
      )}
      {total > 0 && (
        <Link
          to={clientStepPagePath(step)}
          className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 hover:bg-slate-100 transition-colors"
        >
          <ProgressRing done={done} total={total} size={36} />
          <span className="text-sm text-slate-700 flex-1">
            <strong>Get ready while you wait:</strong> {done} of {total} readiness quests done
          </span>
          <ArrowRight size={16} className="text-slate-400" />
        </Link>
      )}
    </section>
  );
}
