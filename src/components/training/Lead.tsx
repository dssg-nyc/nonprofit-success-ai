import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Circle, Eye, MessageSquare, Pause, Play } from 'lucide-react';
import { meetingMonday, openLessons, sessionMinutes, sessionParts, workshopOf } from '../../lib/trainingWorkshops';
import { ExerciseCards } from './Exercises';
import MeetingTime from './MeetingTime';
import { videoItem, weekSteps, type Attendance, type SquadMember } from '../../lib/trainingState';
import { Badge } from '../architect/ui';
import ProgressRing from '../client/ProgressRing';
import { playSound } from '../client/sound';
import { SessionMap, type WeekProps } from './Learn';
import { useRun } from './useRun';
import { FIELD, Locked, Note, PageHead, Panel, PickAndSave, PRIMARY, Stat, Switch } from './ui';

const SAMPLE = 'Sample people and progress. Nobody here is real.';

/** Where a session is after so many seconds. `index` is past the end once it is over. */
function sessionAt(parts: ReturnType<typeof sessionParts>, seconds: number): { index: number; left: number } {
  let start = 0;
  for (const [index, p] of parts.entries()) {
    start += p.minutes * 60;
    if (seconds < start) return { index, left: start - seconds };
  }
  return { index: parts.length, left: 0 };
}
const startOf = (parts: ReturnType<typeof sessionParts>, index: number) => parts.slice(0, index).reduce((sum, p) => sum + p.minutes * 60, 0);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Came({ on, name, toggle }: { on: boolean; name: string; toggle: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={`${name} came to the session`} onClick={toggle} className="w-11 h-11 inline-flex items-center justify-center">
      <motion.span key={String(on)} initial={{ scale: 0.4, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 16 }}>
        {on
          ? <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center"><Check size={14} strokeWidth={3} aria-hidden="true" /></span>
          : <Circle size={24} className="text-slate-300" aria-hidden="true" />}
      </motion.span>
    </button>
  );
}

/** The Fellow's run sheet: meeting time, a live clock, exercises, then a head count. */
export function Teach({ state, week, number, preview, run, celebrate }: WeekProps) {
  const { go, busy, error } = useRun(run);
  const [spent, setSpent] = useState(0);
  const [on, setOn] = useState(false);
  const [here, setHere] = useState<string[]>([]);
  const locked = weekSteps(state, number).find((s) => s.id === 'teach')!.locked;
  const parts = sessionParts(number);
  const minutes = sessionMinutes(number);
  const TOTAL = minutes * 60;
  const workshop = workshopOf(number);
  const lessons = openLessons(number, state.cohort.open_week);
  const { index, left } = sessionAt(parts, spent);
  const part = parts[index];
  const members = state.squad?.members ?? [];

  useEffect(() => {
    if (!on) return undefined;
    // Counted from the clock, so a tab in the background stays right.
    const began = Date.now() - spent * 1000;
    const timer = window.setInterval(() => setSpent(Math.min(TOTAL, Math.floor((Date.now() - began) / 1000))), 500);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restarts only when paused or resumed
  }, [on]);
  useEffect(() => {
    if (on && index > 0) playSound('quest');
    if (index >= parts.length) setOn(false);
  }, [index, on, parts.length]);

  const jump = (to: number) => { setOn(false); setSpent(startOf(parts, to)); };
  const recordSession = async () => {
    // One meeting can cover two lessons, so each is recorded.
    for (const lesson of lessons) {
      if (state.weeks[lesson - 1].taught_at) continue;
      if (!(await go({ type: 'teach', week: lesson, present: here })).ok) return;
    }
    celebrate({ kind: 'milestone', title: 'You taught it!', detail: `${here.length} of ${members.length} were there.` });
  };

  const head = (
    <PageHead label={`Lesson ${number} · Teach`} title={`Teach ${week.title}`}>
      You learned it on Sunday. Give your squad the same {minutes} minutes{meetingMonday(number) === workshop.monday ? `, ${workshop.squadWeek}` : ''}.
    </PageHead>
  );
  const extras = (
    <>
      {state.squad && <MeetingTime key={workshop.number} state={state} lesson={number} preview={preview} run={run} />}
      <ExerciseCards state={state} workshop={workshop} run={run} />
    </>
  );
  if (locked) return <>{head}<Locked>{locked}</Locked>{extras}<SessionMap week={week} number={number} /></>;
  return (
    <>
      {head}
      {extras}
      {lessons.every((n) => state.weeks[n - 1].taught_at) ? (
        <section className="mission" role="status"><p className="mission-stamp">Taught</p><h2 className="mission-title">Lesson {number} is done</h2><p className="m-0">Mark make-ups in Check-ins. Give everyone one next step in Feedback.</p></section>
      ) : (
        <>
          <section className="mission" aria-labelledby="run-title">
            <div className="mission-radar" aria-hidden="true" />
            <p className="mission-label">{part ? `Part ${index + 1} of ${parts.length}` : 'Time'}</p>
            <p className="mission-clock" role="timer">{clock(part ? left : 0)}</p>
            <div className="mission-track" role="progressbar" aria-label="Session progress" aria-valuemin={0} aria-valuemax={minutes} aria-valuenow={Math.floor(spent / 60)}><div style={{ width: `${(spent / TOTAL) * 100}%` }} /></div>
            <AnimatePresence mode="wait">
              <motion.div key={index} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -24 }} transition={{ duration: 0.25 }}>
                <h2 id="run-title" className="mission-title mt-4">{part ? part.name : `That is ${minutes} minutes`}</h2>
                <p className="m-0 mb-4 text-slate-700">{part ? (part.name === 'Practice' ? week.practice : part.goal) : 'Record who came below.'}</p>
              </motion.div>
            </AnimatePresence>
            <div className="flex flex-wrap gap-3 relative z-10">
              {part && <button type="button" className="mission-btn inline-flex items-center gap-2" onClick={() => setOn(!on)}>{on ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />} {on ? 'Pause' : spent ? 'Resume' : 'Start the meeting'}</button>}
              {part && <button type="button" className="px-5 py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-700" onClick={() => jump(index + 1)}>{parts[index + 1] ? `Skip to ${parts[index + 1].name}` : 'Finish'}</button>}
              {!part && <button type="button" className="mission-btn" onClick={() => jump(0)}>Start over</button>}
            </div>
          </section>
          <section className="bento-card p-6 space-y-4" aria-labelledby="came-title">
            <h2 id="came-title" className="m-0 text-lg font-display font-bold text-dssg-blue">Who came?</h2>
            <ul className="grid sm:grid-cols-2 gap-2">
              {members.map((m) => (
                <li key={m.id} className="flex items-center justify-between rounded-xl border border-slate-200 pl-4 pr-1 text-sm text-slate-700">
                  Associate {m.number}
                  <Came on={here.includes(m.id)} name={`Associate ${m.number}`} toggle={() => setHere((h) => (h.includes(m.id) ? h.filter((x) => x !== m.id) : [...h, m.id]))} />
                </li>
              ))}
            </ul>
            <Note>Anyone you leave out is marked pending, so they can still make it up.{preview && ' Sample people.'}</Note>
            <button type="button" disabled={busy || here.length === 0} onClick={() => void recordSession()} className={PRIMARY}>{busy ? 'Saving…' : 'Record this session'}</button>
            {error}
          </section>
        </>
      )}
      <SessionMap week={week} number={number} active={on ? index : undefined} />
      <Panel icon={<Eye size={18} aria-hidden="true" />} title="Listen for this">
        <p className="m-0 text-sm text-slate-700 leading-relaxed">{week.evidence}</p>
      </Panel>
    </>
  );
}

const DONE = { label: 'Done', className: 'bg-emerald-50 text-emerald-700 border-emerald-100' };
const STARTED = { label: 'Started', className: 'bg-amber-50 text-amber-700 border-amber-100' };
const TODO = { label: 'Not yet', className: 'bg-slate-50 text-slate-500 border-slate-200' };

const SESSION_STATES: { id: Attendance; label: string }[] = [
  { id: 'pending', label: 'Pending' }, { id: 'present', label: 'Came' }, { id: 'makeup', label: 'Made it up' }, { id: 'absent', label: 'Missed' },
];

/** One Associate's week, in the four things a Fellow can see. */
function progress(m: SquadMember, { week, number }: Pick<WeekProps, 'week' | 'number'>) {
  const r = m.weeks[number - 1];
  const read = week.prep.filter((q) => r.done.includes(q.id)).length;
  return [
    { id: 'Prep', done: read === week.prep.length, started: read > 0 },
    { id: 'Video', done: r.done.includes(videoItem(number)), started: false },
    { id: 'Work', done: r.work?.status === 'accepted', started: !!r.work },
    { id: 'Quiz', done: r.quiz.attempts > 0, started: false },
  ];
}

export function CheckIns(props: WeekProps) {
  const { state, record, number, preview, run } = props;
  const { go, busy, error } = useRun(run);
  const members = state.squad?.members ?? [];
  const rows = members.map((m) => ({ m, parts: progress(m, props), session: m.weeks[number - 1].session }));
  const count = (i: number) => rows.filter((r) => r.parts[i].done).length;
  return (
    <>
      <PageHead label={`Lesson ${number} · Check-ins`} title="Is your squad ready?">See who needs a nudge, then fix the head count after the session.</PageHead>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Stat label="Signed in" value={members.filter((m) => m.joined).length} of={members.length} />
        <Stat label="Prep" value={count(0)} of={members.length} />
        <Stat label="Video" value={count(1)} of={members.length} />
        <Stat label="Quiz" value={count(3)} of={members.length} />
      </div>
      <Panel title="This lesson, by person">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th className="py-2 pr-3 font-bold">Associate</th>
                {['Prep', 'Video', 'Work', 'Quiz'].map((p) => <th key={p} className="py-2 px-2 font-bold">{p}</th>)}
                <th className="py-2 pl-2 font-bold">Session</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ m, parts, session }, i) => (
                <motion.tr key={m.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }} className="border-t border-slate-100">
                  <td className="py-3 pr-3 text-slate-900 whitespace-nowrap">Associate {m.number}{!m.joined && <span className="block text-xs text-red-700">Not signed in yet</span>}</td>
                  {parts.map((p) => <td key={p.id} className="py-3 px-2 whitespace-nowrap"><Badge {...(p.done ? DONE : p.started ? STARTED : TODO)} /></td>)}
                  <td className="py-2 pl-2">
                    {record.taught_at ? (
                      <PickAndSave label={`Session for Associate ${m.number}`} disabled={busy} value={session ?? 'pending'} options={SESSION_STATES} onSave={async (next) => {
                        for (const lesson of openLessons(number, props.state.cohort.open_week)) {
                          if (props.state.weeks[lesson - 1].taught_at && !(await go({ type: 'session', id: m.id, week: lesson, state: next as Attendance })).ok) return;
                        }
                      }} className="px-3 py-2 rounded-xl border border-slate-200 text-sm" />
                    ) : <span className="text-xs text-slate-500">After you teach</span>}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
        {error}
        {preview && <Note>{SAMPLE}</Note>}
      </Panel>
    </>
  );
}

function Review({ m, props }: { m: SquadMember; props: WeekProps }) {
  const { number, run, celebrate } = props;
  const { go, busy, error } = useRun(run);
  const [note, setNote] = useState('');
  const work = m.weeks[number - 1].work!;
  const send = async (accept: boolean) => {
    const result = await go({ type: 'review', id: m.id, week: number, accept, feedback: note });
    if (!result.ok) return;
    celebrate({ kind: 'quest', title: accept ? 'Accepted' : 'Sent back with one change', detail: `Associate ${m.number}` });
  };
  return (
    <motion.article layout exit={{ opacity: 0, x: 220, rotate: 4 }} transition={{ duration: 0.35 }} className="bento-card p-5 space-y-3">
      <h2 className="m-0 text-lg font-display font-bold text-dssg-blue">Associate {m.number}</h2>
      <blockquote className="m-0 border-l-2 border-dssg-orange pl-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line">{work.body}</blockquote>
      {work.status === 'submitted' ? (
        <>
          <label className="block text-sm font-bold text-dssg-blue">
            Your feedback
            <textarea rows={2} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} className={FIELD} />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => void send(true)} className={PRIMARY}>Accept</button>
            <button type="button" disabled={busy || !note.trim()} onClick={() => void send(false)} className="px-6 py-3 rounded-xl text-sm font-bold border border-slate-200 text-slate-700 disabled:opacity-50">Ask for one change</button>
          </div>
          {error}
        </>
      ) : (
        <p className="m-0 flex gap-2 text-sm text-slate-600"><MessageSquare size={16} className="text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" /> {work.feedback ?? 'Accepted'}</p>
      )}
    </motion.article>
  );
}

export function Tasks(props: WeekProps) {
  const { state, week, number, preview } = props;
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const sent = (state.squad?.members ?? []).filter((m) => m.weeks[number - 1].work);
  const waiting = sent.filter((m) => m.weeks[number - 1].work!.status === 'submitted');
  const rows = tab === 'todo' ? waiting : sent.filter((m) => !waiting.includes(m));
  return (
    <>
      <PageHead label={`Lesson ${number} · Feedback`} title="Help them see it">Say what landed, then one thing to change. Aim to answer within 48 hours.</PageHead>
      <Switch label="Show" value={tab} onChange={setTab} options={[{ id: 'todo', label: `To review (${waiting.length})` }, { id: 'done', label: `Reviewed (${sent.length - waiting.length})` }]} />
      {rows.length === 0 && (
        <section className="mission" role="status">
          <h2 className="mission-title">{tab === 'todo' ? (sent.length ? 'All caught up' : 'Nothing sent yet') : 'Nothing reviewed yet'}</h2>
          <p className="m-0">{tab === 'todo' && sent.length === 0 ? 'Work lands here as soon as your squad sends it.' : 'Everyone who sent work has heard from you.'}</p>
        </section>
      )}
      <AnimatePresence mode="popLayout">{rows.map((m) => <Review key={m.id} m={m} props={props} />)}</AnimatePresence>
      <Panel icon={<Eye size={18} aria-hidden="true" />} title="Look for">
        <ul className="space-y-2 text-sm text-slate-700 pl-5 list-disc">{week.artifact.checks.map((c) => <li key={c}>{c}</li>)}</ul>
      </Panel>
      {preview && <Note>{SAMPLE}</Note>}
    </>
  );
}

export function Squad(props: WeekProps) {
  const { state, week, number, preview } = props;
  if (!state.squad) return <><PageHead label="Lead my squad" title="My squad" /><Locked>Staff are building the squads. Yours shows up here once it is approved.</Locked></>;
  const next = (m: SquadMember) => {
    if (!m.joined) return 'Has not signed in. Say hello and check they have their invite.';
    const [prep, video, , quiz] = progress(m, props);
    const work = m.weeks[number - 1].work;
    if (!prep.done) return prep.started ? 'Ask how the reading is going' : 'Point them to the first reading';
    if (work?.status === 'submitted') return 'Give them feedback';
    if (work?.status === 'revise') return 'Check in on the change you asked for';
    if (!work) return `Help them finish ${week.artifact.title.toLowerCase()}`;
    if (!video.done) return 'Remind them of the walkthrough';
    return quiz.done ? 'All done. Ask them to help someone else.' : 'Nudge them to take the quiz';
  };
  return (
    <>
      <PageHead label={`Squad ${state.squad.number} · Lesson ${number}`} title="My squad">{state.squad.size} people, one next step each.</PageHead>
      <div className="grid sm:grid-cols-2 gap-4">
        {(state.squad.members ?? []).map((m, i) => {
          const done = progress(m, props).filter((p) => p.done).length;
          return (
            <motion.article key={m.id} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ y: -5 }} transition={{ type: 'spring', stiffness: 260, damping: 20, delay: i * 0.06 }} className="bento-card p-5 flex items-start gap-4">
              <ProgressRing done={done} total={4} size={48} />
              <div className="min-w-0">
                <h2 className="m-0 text-base font-display font-bold text-dssg-blue">Associate {m.number}</h2>
                <p className="m-0 text-xs text-slate-500 mt-1">{done} of 4 done this lesson</p>
                <p className="m-0 text-sm text-slate-700 mt-3 leading-relaxed"><strong className="text-slate-900">Next:</strong> {next(m)}</p>
              </div>
            </motion.article>
          );
        })}
      </div>
      {preview && <Note>{SAMPLE}</Note>}
    </>
  );
}
