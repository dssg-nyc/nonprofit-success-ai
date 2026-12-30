import { useState } from 'react';
import { Check, ExternalLink, Users } from 'lucide-react';
import { handbookLink } from '../../lib/trainingHomework';
import type { TrainingState } from '../../lib/trainingState';
import { WORKSHOPS, workshopExercises, workshopOf, type Workshop } from '../../lib/trainingWorkshops';
import { useRun } from './useRun';
import type { Run } from './useTraining';
import { Note, PageHead, SMALL, Switch } from './ui';

/** One workshop's team exercises. A tick is the learner's own note that they did it. */
export function ExerciseCards({ state, workshop, run, titled = true }: { state: TrainingState; workshop: Workshop; run: Run; titled?: boolean }) {
  const { go, busy, error } = useRun(run);
  return (
    <section aria-label={`Team exercises for workshop ${workshop.number}`} className="space-y-3">
      {titled && <h2 className="m-0 flex items-center gap-2 text-base font-bold text-dssg-blue"><Users size={18} aria-hidden="true" /> Team exercises</h2>}
      <div className="grid md:grid-cols-2 gap-3">
        {workshopExercises(workshop).map((x) => {
          const open = x.lesson <= state.cohort.open_week;
          const done = state.weeks[x.lesson - 1].done.includes(x.id);
          return (
            <article key={x.id} className="t-card bg-white border border-emerald-200 rounded-2xl p-5 space-y-3">
              <h3 className="m-0 text-base font-display font-bold text-dssg-blue">{x.title}</h3>
              <ol className="m-0 pl-5 list-decimal space-y-2 text-sm text-slate-700 leading-relaxed">
                {x.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
              <p className="m-0"><a href={handbookLink(x.heading)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 min-h-11 text-xs font-bold underline">{x.from} <ExternalLink size={13} aria-hidden="true" /></a></p>
              {x.ours && <Note>Added by us: {x.ours}</Note>}
              <button
                type="button"
                aria-pressed={done}
                aria-label={`${x.title}: we did this`}
                disabled={busy || !open}
                onClick={() => void go({ type: 'item', item: x.id, done: !done })}
                className={`${SMALL} inline-flex items-center gap-2 ${done ? 'border-emerald-200 text-emerald-700' : ''}`}
              >
                {done && <Check size={14} aria-hidden="true" />} {done ? 'Done' : open ? 'We did this' : 'Opens with the lesson'}
              </button>
            </article>
          );
        })}
      </div>
      {error}
      <Note>Do these out loud together. Only your tick is saved.</Note>
    </section>
  );
}

export function WorkshopSwitch({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return <Switch label="Workshop" value={String(value)} onChange={(id) => onChange(Number(id))} options={WORKSHOPS.map((w) => ({ id: String(w.number), label: `Workshop ${w.number}` }))} />;
}

export default function Exercises({ state, run }: { state: TrainingState; run: Run }) {
  const [number, setNumber] = useState(workshopOf(state.cohort.open_week).number);
  const workshop = WORKSHOPS[number - 1];
  const when = state.role === 'fellow' ? `${workshop.sunday} in class, then with your squad ${workshop.squadWeek}.` : `With your squad, ${workshop.squadWeek}.`;
  return (
    <>
      <PageHead label="Training" title="Team exercises">Built on the Fellowship Handbook. Each card says where it comes from. {when}</PageHead>
      <WorkshopSwitch value={number} onChange={setNumber} />
      <ExerciseCards state={state} workshop={workshop} run={run} titled={false} />
    </>
  );
}
