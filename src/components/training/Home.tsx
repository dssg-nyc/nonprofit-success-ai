import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, Compass, FileText, Handshake, ListChecks, Lock, Mic, PlayCircle, Presentation, Sparkles, Users, type LucideIcon } from 'lucide-react';
import { trainingPath, trainingStops } from '../../lib/training';
import { TRAINING_WEEKS } from '../../lib/trainingContent';
import { BADGES, badgeEarned, focusWeek, newsSince, nextStep, quizTotal, weekSteps, type Seen, type TrainingState, type WeekStep } from '../../lib/trainingState';
import QuestHero from '../client/QuestHero';
import QuestTrail from '../client/QuestTrail';
import { loadMapTheme, saveMapTheme, type MapTheme } from '../client/mapTheme';
import { setSoundPack } from '../client/sound';
import type { CelebrationEvent } from '../client/useCelebration';
import NetworkView from './NetworkView';
import { CountUp } from './ui';

const STEP_ICON: Record<WeekStep['id'], LucideIcon> = { read: BookOpen, watch: PlayCircle, session: Users, teach: Presentation, make: FileText, quiz: ListChecks };
const BADGE_ICON: LucideIcon[] = [Mic, Handshake, Users, Compass];

/** The last visit, per account, in this browser only. Read once, then moved to now. */
function useLastVisit(userId: string, openWeek: number): Seen | null {
  const key = `dssg.training.seen.${userId}`;
  const [seen] = useState<Seen | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? localStorage.getItem(key) ?? 'null') as Seen | null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      // The news stays for the whole visit, not only the first look at this page.
      if (seen) sessionStorage.setItem(key, JSON.stringify(seen));
      localStorage.setItem(key, JSON.stringify({ at: new Date().toISOString(), openWeek }));
    } catch {
      // Storage blocked: no news list.
    }
  }, [key, openWeek, seen]);
  return seen;
}

function Circuit({ steps, week }: { steps: WeekStep[]; week: number }) {
  const { search } = useLocation();
  const next = nextStep(steps);
  const done = steps.filter((s) => s.done).length;
  let lit = 0;
  while (lit < steps.length && steps[lit].done) lit += 1;
  const NextIcon = next ? STEP_ICON[next.id] : Sparkles;
  return (
    <section className="t-card bg-white border-2 border-dssg-blue rounded-2xl p-5 space-y-5" aria-label="This lesson">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="m-0 text-[10px] font-bold uppercase tracking-[0.2em] text-dssg-blue">Lesson {week} · {TRAINING_WEEKS[week - 1].title}</p>
          <h2 className="m-0 mt-1 text-xl font-display font-bold text-slate-900">{next ? next.call : 'This lesson is complete'}</h2>
          {next?.locked && <p className="m-0 mt-1 text-sm text-slate-600">{next.locked}</p>}
          {!next && <p className="m-0 mt-1 text-sm text-slate-600">Come back when the next lesson opens.</p>}
        </div>
        <p className="m-0 font-display font-bold text-3xl text-dssg-orange tabular-nums" aria-label={`${done} of ${steps.length} steps done`}><CountUp value={(done / steps.length) * 100} />%</p>
      </div>
      <div className="relative">
        <div className="t-wire" aria-hidden="true"><motion.span initial={{ scaleX: 0 }} animate={{ scaleX: Math.max(0, Math.min(lit, steps.length - 1)) / (steps.length - 1) }} transition={{ duration: 1.1, ease: 'easeOut' }} /></div>
        <ol className="relative grid grid-cols-5">
          {steps.map((s, i) => {
            const Icon = s.done ? Check : s.locked ? Lock : STEP_ICON[s.id];
            const isNext = s === next && !s.locked;
            return (
              <motion.li key={s.id} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 16, delay: 0.15 + i * 0.12 }}>
                <Link to={trainingPath(s.section, search, week)} className="flex flex-col items-center gap-2 no-underline hover:no-underline hover:-translate-y-1" aria-label={`${s.label}: ${s.done ? 'done' : s.locked ? 'locked' : 'to do'}`}>
                  <span className={`w-13 h-13 rounded-full border-[3px] bg-neon-night flex items-center justify-center ${s.done ? 'border-neon-green text-neon-green' : isNext ? 't-next border-dssg-orange text-dssg-orange' : 'border-neon-dim text-slate-400'}`}><Icon size={20} aria-hidden="true" /></span>
                  <span className={`text-xs font-bold ${isNext ? 'text-dssg-orange' : 'text-slate-600'}`}>{s.label}</span>
                </Link>
              </motion.li>
            );
          })}
        </ol>
      </div>
      {next && (
        <Link to={trainingPath(next.section, search, week)} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 hover:bg-slate-100 no-underline hover:no-underline">
          <NextIcon size={20} className="text-dssg-orange" aria-hidden="true" />
          <span className="text-sm font-bold text-slate-700 flex-1">{next.locked ? 'See what is coming' : 'Go'}</span>
          <ArrowRight size={16} className="text-slate-400" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}

function Badges({ state }: { state: TrainingState }) {
  const score = quizTotal(state);
  return (
    <section aria-labelledby="badges" className="bento-card p-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="badges" className="m-0 text-lg font-display font-bold text-dssg-blue">Badges</h2>
        <p className="m-0 text-sm text-slate-600">Quiz: <strong className="text-slate-900 tabular-nums"><CountUp value={score} /> of 12</strong>. You need {state.cohort.pass_mark}.</p>
      </div>
      <ul className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
        {BADGES.map((name, i) => {
          const earned = badgeEarned(state, i + 1);
          const Icon = BADGE_ICON[i];
          return (
            <li key={name} className="t-badge" data-earned={earned}>
              <div className={`rounded-xl border p-4 text-center ${earned ? 'border-dssg-orange shadow-[0_0_22px_rgba(244,126,45,0.45)]' : 'border-slate-200'}`}>
                <span className={`mx-auto w-14 h-14 rounded-full flex items-center justify-center ${earned ? 'bg-[radial-gradient(circle_at_35%_30%,#FDD5B1,#F47E2D_55%,#C9530E)] text-neon-night' : 'bg-slate-50 text-slate-400'}`}>{earned ? <Icon size={26} aria-hidden="true" /> : <Lock size={20} aria-hidden="true" />}</span>
                <p className="m-0 mt-2 text-sm font-display font-bold text-slate-900">{name}</p>
                <p className="m-0 text-xs text-slate-500">{earned ? 'Earned' : `Lesson ${i + 1}`}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Completion({ state }: { state: TrainingState }) {
  if (!state.completion) return null;
  return (
    <section className="mission text-center" role="status">
      <div className="mission-radar" aria-hidden="true" />
      <p className="mission-stamp">Journey complete</p>
      <h2 className="mission-title">You led all four lessons</h2>
      <p className="m-0">Quiz score {state.completion.score} of 12 · {new Date(state.completion.at).toLocaleDateString(undefined, { dateStyle: 'long' })}</p>
      <p className="mission-label mt-3">Record {state.completion.code}</p>
    </section>
  );
}

export default function Home({ state, userId, celebrate }: { state: TrainingState; userId: string; celebrate: (e: CelebrationEvent) => void }) {
  const { search } = useLocation();
  const [theme, setTheme] = useState<MapTheme>(() => loadMapTheme(userId));
  useEffect(() => setSoundPack(theme), [theme]);
  const open = state.cohort.open_week;
  const seen = useLastVisit(userId, open);
  const news = useMemo(() => newsSince(state, seen), [state, seen]);
  const stops = useMemo(() => {
    const finished = new Set(state.weeks.filter((w) => weekSteps(state, w.week).every((s) => s.done)).map((w) => w.week));
    return trainingStops(focusWeek(state), search, finished);
  }, [state, search]);
  const focus = focusWeek(state);
  const checked = useMemo(() => new Set(state.weeks.flatMap((w) => w.done)), [state]);
  const fellow = state.role === 'fellow';

  // Celebrate the completion record once per account.
  const code = state.completion?.code;
  useEffect(() => {
    if (!code) return;
    const key = `dssg.training.finale.${code}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch {
      return;
    }
    celebrate({ kind: 'finale', title: 'Journey complete!', detail: 'You led all four lessons.' });
  }, [code, celebrate]);

  return (
    <>
      <QuestHero
        orgName={null}
        stageNumber={focus}
        stageCount={stops.length}
        currentTitle={stops[focus - 1].title}
        theme={theme}
        onThemeChange={(next) => { setTheme(next); saveMapTheme(userId, next); }}
        kicker={fellow ? 'Fellow Line' : 'Society Line'}
        heading={fellow ? 'Learn it. Teach it. Pass it on.' : 'Three workshops to lead with your squad.'}
      />
      <Completion state={state} />
      {news.length > 0 && (
        <section className="t-card bg-white border border-dssg-orange rounded-2xl p-5" aria-labelledby="news">
          <h2 id="news" className="m-0 text-base font-bold text-dssg-blue">Since you were last here</h2>
          <ul className="mt-3 space-y-2">
            {news.map((n, i) => (
              <motion.li key={n.text} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.15 }}>
                <Link to={trainingPath(n.section, search, n.week)} className="flex items-center gap-3 text-sm text-slate-700 py-1"><Sparkles size={16} className="text-dssg-orange shrink-0" aria-hidden="true" /> {n.text}</Link>
              </motion.li>
            ))}
          </ul>
        </section>
      )}
      {state.windows.length === 0 && (
        <Link to={trainingPath(fellow ? 'teach' : 'session', search)} className="t-card block bg-white border border-dssg-orange rounded-2xl p-5 text-sm font-bold text-slate-900">
          Mark when you are free, so your squad can pick a meeting time.
        </Link>
      )}
      <Circuit key={focus} steps={weekSteps(state, focus)} week={focus} />
      <NetworkView role={state.role} />
      <Badges state={state} />
      <QuestTrail steps={stops} checked={checked} theme={theme} />
    </>
  );
}
