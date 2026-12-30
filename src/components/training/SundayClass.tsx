import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarDays, Presentation } from 'lucide-react';
import { trainingPath } from '../../lib/training';
import { TRAINING_WEEKS } from '../../lib/trainingContent';
import type { TrainingState } from '../../lib/trainingState';
import { WORKSHOPS, workshopOf } from '../../lib/trainingWorkshops';
import { ExerciseCards, WorkshopSwitch } from './Exercises';
import type { Run } from './useTraining';
import { PageHead, Panel, PRIMARY } from './ui';

/** The Fellow's own class: what staff teach on Sunday, before the Fellow teaches it on. */
export default function SundayClass({ state, run }: { state: TrainingState; run: Run }) {
  const { search } = useLocation();
  const [number, setNumber] = useState(workshopOf(state.cohort.open_week).number);
  const workshop = WORKSHOPS[number - 1];
  const marks = workshop.lessons.map((n) => state.weeks[n - 1].workshop);
  const here = marks.every((m) => m === 'present');
  return (
    <>
      <PageHead label={`Workshop ${workshop.number} · ${workshop.sunday}`} title="Sunday class">{workshop.title}. You learn it here, then teach your squad {workshop.squadWeek}.</PageHead>
      <WorkshopSwitch value={number} onChange={setNumber} />
      <Panel icon={<CalendarDays size={18} aria-hidden="true" />} title="In class">
        <ul className="m-0 p-0 list-none space-y-3">
          {workshop.lessons.map((n) => (
            <li key={n} className="rounded-xl border border-slate-200 p-4">
              <p className="m-0 text-sm font-bold text-slate-900">Lesson {n}: {TRAINING_WEEKS[n - 1].title}</p>
              <p className="m-0 mt-1 text-sm text-slate-600">{TRAINING_WEEKS[n - 1].goal}</p>
              <p className="m-0"><Link to={trainingPath('readings', search, n)} className="inline-flex items-center min-h-11 text-xs font-bold underline">Readings for lesson {n}</Link></p>
            </li>
          ))}
        </ul>
        <p className="m-0 text-sm text-slate-700">{here ? 'Staff marked you present.' : 'Teaching unlocks when staff mark you present.'} Missing a Sunday class ends your Fellowship.</p>
      </Panel>
      <ExerciseCards state={state} workshop={workshop} run={run} />
      <Link to={trainingPath('teach', search, workshop.lessons[0])} className={`${PRIMARY} inline-flex items-center gap-2 text-sm no-underline`}><Presentation size={16} aria-hidden="true" /> Plan your squad meeting</Link>
    </>
  );
}
