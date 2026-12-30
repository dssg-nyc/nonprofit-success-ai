import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Link, useLocation } from 'react-router-dom';
import { trainingPath } from '../../lib/training';
import { BookOpen, Check, CheckSquare, Clock, Eye, FileText, Lightbulb, MessageCircle, Pause, Play, Users, X } from 'lucide-react';
import type { TrainingWeek } from '../../lib/trainingContent';
import { READING_HEADINGS, handbookLink } from '../../lib/trainingHomework';
import { videoItem, weekSteps, type QuizResult, type TrainingState, type WeekRecord } from '../../lib/trainingState';
import { Badge } from '../architect/ui';
import ReadinessQuests from '../client/ReadinessQuests';
import type { CelebrationEvent } from '../client/useCelebration';
import { useRun } from './useRun';
import type { Run } from './useTraining';
import TrainingNotice from './TrainingNotice';
import { sessionMinutes, sessionParts, workshopOf } from '../../lib/trainingWorkshops';
import { AvailabilityForm } from './Availability';
import { ExerciseCards } from './Exercises';
import { FIELD, Locked, Note, PageHead, Panel, PRIMARY } from './ui';

export interface WeekProps {
  state: TrainingState;
  week: TrainingWeek;
  record: WeekRecord;
  number: number;
  preview: boolean;
  run: Run;
  celebrate: (e: CelebrationEvent) => void;
}

const lockOf = (state: TrainingState, number: number, id: string) => weekSteps(state, number).find((s) => s.id === id)?.locked ?? null;

export function Readings({ week, record, number, preview, run, celebrate }: WeekProps) {
  const { go, error } = useRun(run);
  return (
    <>
      <PageHead label={`Lesson ${number} · Readings`} title={week.title}>{week.goal}</PageHead>
      <Panel icon={<Lightbulb size={18} aria-hidden="true" />} title="Why this matters">
        <p className="m-0 text-sm text-slate-700 leading-relaxed">{week.why}</p>
      </Panel>
      <Panel icon={<BookOpen size={18} aria-hidden="true" />} title="Read before the session">
        <ol className="grid sm:grid-cols-3 gap-3">
          {week.readings.map((r, i) => (
            <motion.li
              key={r.title}
              initial={{ opacity: 0, y: 24, rotate: -2 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              whileHover={{ y: -6, rotate: i % 2 ? 1 : -1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: i * 0.08 }}
              className="t-card rounded-xl border border-slate-200 p-4"
            >
              <p className="m-0 text-[10px] uppercase tracking-widest font-bold text-dssg-orange">Reading {i + 1}</p>
              <h3 className="m-0 font-display font-bold text-dssg-blue mt-1 text-base">
                <a href={handbookLink(READING_HEADINGS[r.title])} target="_blank" rel="noreferrer" className="underline">{r.title}</a>
              </h3>
              <p className="m-0 text-xs text-slate-600 mt-2 leading-relaxed">{r.about}</p>
            </motion.li>
          ))}
        </ol>
        <Note>Each reading opens in the Fellowship Handbook. The workshop reading and lectures are under Homework.</Note>
      </Panel>
      <ReadinessQuests
        step={{ title: week.title, quests: week.prep }}
        checked={new Set(record.done)}
        onToggle={async (id) => {
          const on = !record.done.includes(id);
          const result = await go({ type: 'item', item: id, done: on });
          return on && result.ok;
        }}
        celebrate={celebrate}
        heading="Get ready for the session"
        savedNote={preview ? 'Preview only. Ticks last until you leave the page.' : undefined}
      />
      {error}
    </>
  );
}

/** The walkthrough plays itself, one step at a time, until the recording exists. */
export function Videos({ week, record, number, run, celebrate }: WeekProps) {
  const { go, busy, error } = useRun(run);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { search } = useLocation();
  const last = week.demo.length - 1;
  const watched = record.done.includes(videoItem(number));

  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setTimeout(() => (at < last ? setAt(at + 1) : setPlaying(false)), 4000);
    return () => window.clearTimeout(timer);
  }, [playing, at, last]);

  const finish = async () => {
    const result = await go({ type: 'item', item: videoItem(number), done: true });
    if (result.ok) celebrate({ kind: 'questsDone', title: 'You have seen it done', detail: 'Now try it with a partner.' });
  };

  return (
    <>
      <PageHead label={`Lesson ${number} · Videos`} title={`${week.title}, step by step`}>
        See the skill once before you try it with a partner.
      </PageHead>
      <section className="mission" aria-label="Skill walkthrough">
        <div className="mission-radar" aria-hidden="true" />
        <p className="mission-label">Skill demo · Step {at + 1} of {week.demo.length}</p>
        <div className="min-h-32 flex items-center" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.p
              key={at}
              className="mission-title"
              initial={{ opacity: 0, x: 60, filter: 'blur(6px)' }}
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, x: -60 }}
              transition={{ duration: 0.35 }}
            >
              {week.demo[at]}
            </motion.p>
          </AnimatePresence>
        </div>
        <div className="flex gap-2 mb-4 relative z-10">
          {week.demo.map((d, i) => (
            <button key={d} type="button" aria-label={`Step ${i + 1}`} aria-current={i === at ? 'step' : undefined} onClick={() => { setAt(i); setPlaying(false); }} className="flex-1 py-3">
              <span className="mission-track block"><motion.span className="block h-full bg-dssg-orange" initial={false} animate={{ width: i <= at ? '100%' : '0%' }} transition={{ duration: i === at && playing ? 4 : 0.3, ease: 'linear' }} /></span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="mission-btn inline-flex items-center gap-2" onClick={() => { if (!playing && at === last) setAt(0); setPlaying(!playing); }}>
            {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />} {playing ? 'Pause' : 'Play'}
          </button>
          <span className="text-sm">A recording is on its way. This walkthrough stands in until then.</span>
        </div>
      </section>
      <p className="m-0 text-sm text-slate-700">Looking for Dr. Marshall Ganz's lectures? <Link to={trainingPath('homework', search)} className="font-bold underline">They are under Homework.</Link></p>
      <Panel icon={<Eye size={18} aria-hidden="true" />} title="What good looks like">
        <p className="m-0 text-sm text-slate-700 leading-relaxed">{week.evidence}</p>
      </Panel>
      {watched ? (
        <p className="m-0 flex items-center gap-2 text-sm font-bold text-emerald-700"><Check size={18} aria-hidden="true" /> You have seen this one</p>
      ) : (
        <button type="button" disabled={busy} onClick={() => void finish()} className={PRIMARY}>I have seen it</button>
      )}
      {error}
    </>
  );
}

/** The sixty minutes, laid out like the volunteer journey map. */
export function SessionMap({ week, number, active }: { week: TrainingWeek; number: number; active?: number }) {
  const parts = sessionParts(number);
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((sum, p) => sum + p.minutes, 0));
  return (
    <section aria-labelledby="session-map" className="bento-card p-6">
      <h2 id="session-map" className="m-0 text-lg font-display font-bold text-dssg-blue">Session map</h2>
      <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {parts.map((p, i) => (
          <motion.li
            key={p.name}
            whileHover={{ y: -5 }}
            animate={{ scale: i === active ? 1.04 : 1 }}
            className={`t-card rounded-xl border p-4 ${i === active ? 'border-dssg-orange' : 'border-slate-200'}`}
          >
            <p className="m-0 text-[10px] uppercase tracking-widest font-bold text-dssg-orange">Min {starts[i]} to {starts[i] + p.minutes}</p>
            <h3 className="m-0 font-display font-bold text-dssg-blue mt-1 text-sm">{i + 1}. {p.name}</h3>
            <p className="m-0 text-xs text-slate-600 mt-2 leading-relaxed">{p.goal}</p>
          </motion.li>
        ))}
      </ol>
      <p className="m-0 mt-4 text-sm text-slate-700 leading-relaxed"><strong className="text-slate-900">This lesson's practice:</strong> {week.practice}</p>
    </section>
  );
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });

/** What an Associate sees before their squad meets. */
export function Session({ state, week, record, number, preview, run }: WeekProps) {
  const workshop = workshopOf(number);
  const locked = lockOf(state, number, 'session');
  const meeting = state.squad?.sessions.find((s) => s.week === number);
  const came = record.session === 'present' || record.session === 'makeup';
  return (
    <>
      <PageHead label={`Lesson ${number} · Squad session`} title="Practice with your squad">
        Your Fellow learned this on Sunday. Now they teach it to you, {workshop.squadWeek}.
      </PageHead>
      {locked ? <Locked>{locked}</Locked> : (
        <section className="bg-white border-2 border-dssg-blue rounded-2xl p-5 space-y-3" aria-label="Your session">
          <p className="m-0 text-[10px] font-bold uppercase tracking-[0.2em] text-dssg-blue">{came ? 'You were there' : 'Your next session'} · {week.title}</p>
          <div className="grid sm:grid-cols-3 gap-3 text-sm text-slate-600">
            <span className="flex items-center gap-2"><Clock size={16} className="text-slate-400 shrink-0" aria-hidden="true" /> {meeting?.starts_at ? when(meeting.starts_at) : came ? `${sessionMinutes(number)} minutes, done` : 'Your Fellow will set the time'}</span>
            <span className="flex items-center gap-2"><Users size={16} className="text-slate-400 shrink-0" aria-hidden="true" /> {state.squad?.fellow_number ? `Led by Fellow ${state.squad.fellow_number}` : 'Staff are finding you a new Fellow'}</span>
            <span className="flex items-center gap-2"><FileText size={16} className="text-slate-400 shrink-0" aria-hidden="true" /> {came ? 'Send your work next' : 'Bring your draft'}</span>
          </div>
          {state.squad && <Note>{state.squad.ready} of {state.squad.size} in your squad have sent this lesson's work.</Note>}
        </section>
      )}
      <details className="bento-card p-4 sm:p-6" open={state.windows.length === 0}>
        <summary className="cursor-pointer text-sm font-bold text-dssg-blue">{state.windows.length === 0 ? 'Mark when you are free' : 'Your free times are saved. Change them'}</summary>
        <p className="m-0 mt-2 mb-4 text-sm text-slate-600">Your Fellow gets suggested meeting times from everyone's answers, then confirms one.</p>
        <AvailabilityForm state={state} preview={preview} run={run} />
      </details>
      <ExerciseCards state={state} workshop={workshop} run={run} />
      <SessionMap week={week} number={number} />
      <Panel icon={<MessageCircle size={18} aria-hidden="true" />} title="Leave with this">
        <p className="m-0 text-sm text-slate-700 leading-relaxed">{week.evidence}</p>
      </Panel>
    </>
  );
}

/** One question at a time. The server grades; the browser never holds the answers. */
export function Quiz({ state, week, record, number, preview, run, celebrate }: WeekProps) {
  const { go, busy, error } = useRun(run);
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [sent, setSent] = useState(false);
  // The pause before the next question. Picking a question by hand cancels it.
  const turn = useRef(0);
  useEffect(() => () => window.clearTimeout(turn.current), []);
  // An answered question leaves the page, so the keyboard moves on with it.
  const answered = useRef(false);
  const arrive = useCallback((el: HTMLFieldSetElement | null) => {
    if (!el || !answered.current) return;
    answered.current = false;
    el.focus({ preventScroll: true });
  }, []);
  const locked = lockOf(state, number, 'quiz');
  const q = week.quiz[at];
  const full = Object.keys(answers).length === week.quiz.length;
  const left = result?.attempts_left ?? state.cohort.quiz_attempts - record.quiz.attempts;

  const submit = async () => {
    const reply = await go({ type: 'quiz', week: number, answers });
    if (reply.ok === false) return;
    setSent(true);
    setResult(reply.quiz ?? null);
    if (reply.quiz?.score === 3) celebrate({ kind: 'milestone', title: 'Three for three!', detail: week.title });
  };
  const again = () => { setSent(false); setResult(null); setAnswers({}); setAt(0); };

  const head = (
    <PageHead label={`Lesson ${number} · Quiz`} title="Check what stuck">
      {state.role === 'fellow' ? 'The same three questions your squad answers, so you know where they may slip.' : "Three quick questions on this lesson."}
    </PageHead>
  );
  if (locked) return <>{head}<Locked>{locked}</Locked></>;
  if (!sent && record.quiz.best === 3) {
    return <>{head}<section className="mission"><p className="mission-stamp">3 of 3</p><h2 className="mission-title">You have this one</h2></section></>;
  }
  if (sent) {
    return (
      <>
        {head}
        <section className="mission" role="status">
          <p className="mission-stamp">{result ? `${result.score} of 3` : 'Answers in'}</p>
          <h2 className="mission-title">{result?.score === 3 ? 'All three. Nicely done.' : result ? 'Close. Look again.' : `Lesson ${number} quiz sent`}</h2>
          {result && (
            <ul className="space-y-2 mb-4">
              {week.quiz.map((x, i) => {
                const r = result.results[x.id];
                return (
                  <motion.li key={x.id} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.25 }} className="flex gap-2 text-sm">
                    {r?.correct ? <Check size={18} className="text-emerald-600 shrink-0" aria-label="Right" /> : <X size={18} className="text-dssg-orange shrink-0" aria-label="Not yet" />}
                    <span>{x.question}{r?.hint && <span className="block text-xs text-slate-500 mt-1">{r.hint}</span>}</span>
                  </motion.li>
                );
              })}
            </ul>
          )}
          {preview && <p className="m-0 mb-4">This is a preview, so nothing was graded or saved.</p>}
          {result?.score !== 3 && left > 0 && <button type="button" className="mission-btn" onClick={again}>Try again ({left} left)</button>}
          {result && result.score < 3 && left <= 0 && <p className="m-0">Your best score counts. You need {state.cohort.pass_mark} of 12 across the four lessons.</p>}
        </section>
      </>
    );
  }
  if (left <= 0) return <>{head}<Locked>You used every attempt. Your best score, {record.quiz.best ?? 0} of 3, counts.</Locked></>;
  return (
    <>
      {head}
      <div className="t-card bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 overflow-hidden">
        <div className="mission-track mb-5" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={3} aria-valuenow={Object.keys(answers).length}>
          <motion.div initial={false} animate={{ width: `${(Object.keys(answers).length / week.quiz.length) * 100}%` }} />
        </div>
        <AnimatePresence mode="wait">
          <motion.fieldset key={q.id} tabIndex={-1} ref={arrive} className="focus:outline-none" initial={{ opacity: 0, x: 70 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -70 }} transition={{ duration: 0.25 }}>
            <legend className="text-lg font-bold text-slate-900 mb-4">{at + 1}. {q.question}</legend>
            <div className="grid sm:grid-cols-2 gap-3">
              {q.options.map((o, i) => (
                <button
                  key={o}
                  type="button"
                  aria-pressed={answers[q.id] === i}
                  onClick={() => {
                    setAnswers((a) => ({ ...a, [q.id]: i }));
                    window.clearTimeout(turn.current);
                    if (at < week.quiz.length - 1) turn.current = window.setTimeout(() => { answered.current = true; setAt(at + 1); }, 350);
                  }}
                  className={`px-4 py-3 min-h-14 rounded-xl border-2 text-sm font-medium text-left ${
                    answers[q.id] === i ? 'border-dssg-blue bg-dssg-blue/5 text-dssg-blue' : 'border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </motion.fieldset>
        </AnimatePresence>
        <div className="flex flex-wrap items-center gap-3 mt-6">
          <button type="button" disabled={!full || busy} onClick={() => void submit()} className={PRIMARY}>{busy ? 'Sending…' : 'Send my answers'}</button>
          <div className="flex gap-2">
          {week.quiz.map((x, i) => (
            <button key={x.id} type="button" aria-label={`Question ${i + 1}`} aria-current={i === at ? 'step' : undefined} onClick={() => { window.clearTimeout(turn.current); setAt(i); }}
              className={`w-11 h-11 rounded-full border text-sm font-bold ${i === at ? 'bg-dssg-blue text-white border-dssg-blue' : answers[x.id] !== undefined ? 'border-emerald-200 text-emerald-700' : 'border-slate-200 text-slate-600'}`}>
              {i + 1}
            </button>
          ))}
          </div>
        </div>
      </div>
      {error}
    </>
  );
}

/** Ninety seconds on the clock, for saying the story out loud. */
function Rehearse() {
  const [left, setLeft] = useState(90);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return undefined;
    const timer = window.setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [on]);
  const over = left === 0;
  return (
    <section className="mission" aria-label="Rehearsal timer">
      <p className="mission-label">Say it out loud</p>
      <p className="mission-clock" aria-label={`${left} seconds left`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
      <div className="mission-track mb-4" aria-hidden="true"><div style={{ width: `${((90 - left) / 90) * 100}%` }} /></div>
      <button type="button" className="mission-btn" onClick={() => { if (over) setLeft(90); setOn(over || !on); }}>{over ? 'Go again' : on ? 'Pause' : left < 90 ? 'Keep going' : 'Start 90 seconds'}</button>
    </section>
  );
}

const WORK = {
  submitted: { label: 'Waiting for feedback', className: 'bg-amber-50 text-amber-700 border-amber-100' },
  revise: { label: 'Try one change', className: 'bg-amber-50 text-amber-700 border-amber-100' },
  accepted: { label: 'Accepted', className: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
} as const;

export function Submission({ state, week, record, number, preview, run, celebrate }: WeekProps) {
  const { go, busy, error } = useRun(run);
  const [text, setText] = useState(record.work?.body ?? '');
  const reviewer = state.role === 'fellow' ? 'staff' : 'your Fellow';
  const done = record.work?.status === 'accepted';
  const send = async () => {
    const result = await go({ type: 'work', week: number, body: text });
    if (result.ok) celebrate({ kind: 'questsDone', title: preview ? 'Sent, in the preview' : 'Sent', detail: preview ? 'Nothing left this page.' : `Now it is with ${reviewer}.` });
  };
  return (
    <>
      <PageHead label={`Lesson ${number} · My submission`} title={week.artifact.title}>{week.artifact.ask}</PageHead>
      {number === 1 && !done && <Rehearse />}
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="bento-card p-6 space-y-4">
        {record.work && <Badge {...WORK[record.work.status]} />}
        <label className="block text-sm font-bold text-dssg-blue">
          Your work
          <textarea rows={7} maxLength={3000} readOnly={done} className={FIELD} value={text} onChange={(e) => setText(e.target.value)} />
          <span className="flex justify-between text-xs font-normal text-slate-500 mt-1"><span>Leave out names and contact details of real people.</span><span className="tabular-nums shrink-0 pl-3">{text.trim() ? text.trim().split(/\s+/).length : 0} words</span></span>
        </label>
        {!done && <button type="submit" disabled={busy || !text.trim() || text.trim() === record.work?.body} className={PRIMARY}>{busy ? 'Sending…' : record.work ? 'Send it again' : `Send to ${reviewer}`}</button>}
        {error}
      </form>
      <div className="grid sm:grid-cols-2 gap-4">
        <Panel icon={<CheckSquare size={18} aria-hidden="true" />} title="Check before you send">
          <ul className="space-y-2 text-sm text-slate-700">
            {week.artifact.checks.map((c) => <li key={c} className="flex gap-2"><Check size={16} className="text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" /> {c}</li>)}
          </ul>
        </Panel>
        <Panel icon={<MessageCircle size={18} aria-hidden="true" />} title="Your feedback">
          <p className="m-0 text-sm text-slate-700 leading-relaxed">
            {record.work?.feedback ? `“${record.work.feedback}”` : `Notes from ${reviewer} show up here, usually within 48 hours.`}
          </p>
        </Panel>
      </div>
    </>
  );
}

const HELP = [
  { id: 'missed', label: 'I missed a session' },
  { id: 'access', label: 'I cannot open something' },
  { id: 'accommodation', label: 'I need an accommodation' },
  { id: 'rematch', label: 'I want a different squad' },
] as const;

export function Help({ state, preview, run }: { state: TrainingState; preview: boolean; run: Run }) {
  const { go, busy, error } = useRun(run);
  const fellow = state.role === 'fellow';
  const [topic, setTopic] = useState('');
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  const send = async () => {
    const result = await go({ type: 'help', topic, note });
    if (!result.ok) return;
    setSent(true);
    setTopic('');
    setNote('');
  };
  return (
    <>
      <PageHead label="Support" title="Get help">{fellow ? 'Ask early. You keep all finished work.' : 'Ask early. You keep all finished work, even if you change squads.'}</PageHead>
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="bento-card p-6 space-y-5">
        <fieldset>
          <legend className="text-sm font-bold text-slate-700">What do you need?</legend>
          <div className="flex flex-wrap gap-2 mt-2">
            {HELP.filter((h) => !fellow || h.id !== 'rematch').map((h) => (
              <label key={h.id} className={`flex items-center gap-2 px-3 py-2 min-h-11 rounded-xl border text-sm text-slate-700 cursor-pointer ${topic === h.id ? 'border-dssg-orange' : 'border-slate-200'}`}>
                <input type="radio" name="help" checked={topic === h.id} onChange={() => { setTopic(h.id); setSent(false); }} /> {h.label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-bold text-slate-700">
          Anything we should know (optional)
          <textarea rows={3} maxLength={500} className={FIELD} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <button type="submit" disabled={!topic || busy} className={PRIMARY}>Ask for help</button>
        {sent && <p role="status" className="m-0 text-sm font-bold text-emerald-700">{preview ? 'Preview only: nothing was sent.' : 'Staff have your request.'}</p>}
        {error}
      </form>
      <Panel icon={<Users size={18} aria-hidden="true" />} title="Who answers">
        <p className="m-0 text-sm text-slate-700 leading-relaxed">{fellow ? 'Staff read these requests.' : 'Your Fellow helps with the lesson. Staff read these requests.'}{state.help_open > 0 && ` ${state.help_open} open now.`}</p>
      </Panel>
      <details className="bento-card p-6">
        <summary className="cursor-pointer text-sm font-bold text-dssg-blue">What Training keeps about you</summary>
        <div className="mt-3"><TrainingNotice /></div>
      </details>
    </>
  );
}
