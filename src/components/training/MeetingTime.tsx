import { useCallback, useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { sampleMeetingTimes } from '../../lib/trainingSample';
import type { TrainingState } from '../../lib/trainingState';
import { meetingMonday, openLessons, sessionMinutes, weekLabel, workshopOf } from '../../lib/trainingWorkshops';
import { AvailabilityForm } from './Availability';
import { useRun } from './useRun';
import type { Run } from './useTraining';
import { FIELD, Note, Panel, PRIMARY, SMALL } from './ui';

export interface MeetingTimes {
  /** Associates in the squad, and how many of them have marked free times. */
  people: number;
  marked: number;
  fellow_marked: boolean;
  times: { starts_at: string; fit: number }[];
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });

/** The Fellow picks the squad's meeting: the portal suggests, the Fellow confirms. */
export default function MeetingTime({ state, lesson, preview, run }: { state: TrainingState; lesson: number; preview: boolean; run: Run }) {
  const { go, busy, error } = useRun(run);
  const [found, setFound] = useState<MeetingTimes | null>(null);
  const [failed, setFailed] = useState(false);
  const [own, setOwn] = useState('');
  const workshop = workshopOf(lesson);
  const lessons = openLessons(lesson, state.cohort.open_week);
  const planned = state.squad?.sessions.find((s) => s.week === lesson)?.starts_at;
  const monday = meetingMonday(lesson);
  // A taught meeting keeps its time: the database will not move it.
  const taught = (n: number) => !!state.weeks[n - 1].taught_at || !!state.squad?.sessions.find((s) => s.week === n)?.taught_at;
  const movable = lessons.filter((n) => !taught(n));
  const done = lessons.length > 0 && movable.length === 0;
  const passed = !!planned && Date.parse(planned) < Date.now();

  const load = useCallback(async () => {
    if (preview) {
      setFound(sampleMeetingTimes(monday));
      return;
    }
    const { data, error: refused } = await supabase.rpc('training_squad_times', { p_week: lesson, p_monday: monday });
    setFailed(!!refused);
    setFound(refused ? null : (data as unknown as MeetingTimes));
  }, [lesson, monday, preview]);
  useEffect(() => { void load(); }, [load]);

  const confirm = async (iso: string) => {
    for (const week of movable) {
      if (!(await go({ type: 'schedule', week, startsAt: iso })).ok) return;
    }
  };

  return (
    <Panel icon={<CalendarClock size={18} aria-hidden="true" />} title="Pick your squad's meeting time">
      <p className="m-0 text-sm text-slate-700">{sessionMinutes(lesson)} minutes, {done ? workshop.squadWeek : weekLabel(monday)}. {done ? <strong className="text-emerald-700">Recorded as taught{planned ? `, set for ${when(planned)}` : ''}. The time can no longer change.</strong>
          : !planned ? 'Not confirmed yet.' : passed ? `It was set for ${when(planned)}. Pick a new time if you did not meet.` : <strong className="text-emerald-700">Confirmed: {when(planned)}.</strong>}</p>
      {!done && monday !== workshop.monday && <p className="m-0 text-sm text-slate-600">The planned week, {workshop.squadWeek}, has passed.</p>}
      {!done && found && (
        <>
          <p className="m-0 text-sm text-slate-600">{found.marked} of {found.people} in your squad have marked when they are free.</p>
          {!found.fellow_marked && <p className="m-0 text-sm font-bold text-slate-900">Mark your own times below to get suggestions.</p>}
          {found.fellow_marked && found.marked > 0 && found.times.length === 0 && <p className="m-0 text-sm text-slate-600">No time that week works for you and anyone in your squad. Add more times, or set one yourself.</p>}
          <ul className="m-0 p-0 list-none space-y-2">
            {found.times.map((t, i) => (
              <li key={t.starts_at} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                <span className="text-sm text-slate-900"><strong>{when(t.starts_at)}</strong><span className="block text-xs text-slate-600">{i === 0 ? 'Best fit: ' : ''}{t.fit} of {found.people} can make it</span></span>
                {planned && Date.parse(planned) === Date.parse(t.starts_at)
                  ? <span className="text-sm font-bold text-emerald-700">Confirmed</span>
                  : <button type="button" disabled={busy || lessons.length === 0} className={i === 0 && !planned ? `${PRIMARY} text-sm` : SMALL} onClick={() => void confirm(t.starts_at)}>Confirm</button>}
              </li>
            ))}
          </ul>
        </>
      )}
      {failed && !done && <p className="m-0 text-sm text-slate-600">Suggestions are not available right now. You can still set a time yourself.</p>}
      {lessons.length === 0 && <Note>You can confirm once staff open this lesson.</Note>}
      {error}
      {!done && (
        <details className="rounded-xl border border-slate-200 p-3">
          <summary className="cursor-pointer text-sm font-bold text-dssg-blue">Set a different time</summary>
          <form className="mt-3 flex flex-col sm:flex-row sm:items-end gap-3" onSubmit={(e) => { e.preventDefault(); void confirm(new Date(own).toISOString()); }}>
            <label className="block text-sm font-bold text-dssg-blue flex-1">Day and time<input type="datetime-local" className={FIELD} value={own} onChange={(e) => setOwn(e.target.value)} /></label>
            <button type="submit" disabled={!own || busy || lessons.length === 0} className={PRIMARY}>Set the time</button>
          </form>
        </details>
      )}
      <details className="rounded-xl border border-slate-200 p-3" open={found?.fellow_marked === false}>
        <summary className="cursor-pointer text-sm font-bold text-dssg-blue">When you are free</summary>
        <div className="mt-3"><AvailabilityForm state={state} preview={preview} run={run} onSaved={() => void load()} /></div>
      </details>
      {!done && <Note>Your squad sees the confirmed time in Training. Nothing is emailed, so tell them too.</Note>}
    </Panel>
  );
}
