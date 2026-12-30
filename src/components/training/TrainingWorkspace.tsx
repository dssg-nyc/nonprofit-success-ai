import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom';
import {
  BookOpen, Calendar, CalendarDays, ClipboardCheck, Handshake, Compass, FileText, LifeBuoy, ListChecks, Lock, Map as MapIcon, MessageSquare, Network, NotebookPen, PlayCircle,
  Presentation, User, Users, type LucideIcon,
} from 'lucide-react';
import { TRAINING_MENU, openSection, trainingPath, trainingSections, weekFromSearch, type TrainingSectionId } from '../../lib/training';
import { TRAINING_WEEKS } from '../../lib/trainingContent';
import type { TrainingRole } from '../../lib/trainingGate';
import { BADGES, focusWeek } from '../../lib/trainingState';
import SoundToggle from '../client/SoundToggle';
import { useCelebration } from '../client/useCelebration';
import Home from './Home';
import { Help, Quiz, Readings, Session, Submission, Videos, type WeekProps } from './Learn';
import { CheckIns, Squad, Tasks, Teach } from './Lead';
import NetworkView, { NetworkTable } from './NetworkView';
import Profile from './Profile';
import Lively from '../motion/Lively';
import { tourStops } from '../../lib/trainingTour';
import Homework from './Homework';
import Exercises from './Exercises';
import SundayClass from './SundayClass';
import Tour from './Tour';
import { useTraining } from './useTraining';
import { PageHead } from './ui';
import '../mission/mission.css';
import './training.css';

/**
 * /training/:section — the cohort learner's workspace (#124). Structure from the nonprofit
 * journey (hero, what is happening now, the map), look from the volunteer journey, and the
 * menu from the Admin Review tab bar. Progress comes from my_training(); `preview` shows a
 * sample instead, in development only.
 */

const ICONS: Record<TrainingSectionId, LucideIcon> = {
  home: MapIcon, class: CalendarDays, exercises: Handshake, homework: NotebookPen, readings: BookOpen, videos: PlayCircle, teach: Presentation, quiz: ListChecks, checkins: ClipboardCheck,
  tasks: MessageSquare, squad: Users, session: Calendar, submission: FileText, help: LifeBuoy, network: Network, profile: User,
};
const MENU_ICONS = { workspace: MapIcon, network: Network, profile: User } as const;
/** Sections whose content is the same whatever the week. */
const NO_WEEK: ReadonlySet<TrainingSectionId> = new Set(['home', 'class', 'exercises', 'homework', 'help', 'network', 'profile']);
const TOUR_SEEN = 'dssg.training.tour';

export default function TrainingWorkspace({ preview, userId }: { preview: TrainingRole | null; userId: string }) {
  const { section: slug } = useParams();
  const { search } = useLocation();
  const { state, error, run, reload } = useTraining(preview);
  const { celebrate, node: celebration } = useCelebration();
  const arrival = useNavigationType();
  // A new section starts at its top. So does a section whose form was just replaced by its result:
  // the page gets shorter, and the reader would otherwise be left looking at the footer.
  const finished = state?.weeks.reduce((n, w) => n + (w.taught_at ? 1 : 0) + w.quiz.attempts, 0);
  const place = state ? `${slug ?? ''}|${new URLSearchParams(search).get('week') ?? ''}|${finished}` : null;
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (!place) return;
    const moved = shown.current !== null && shown.current !== place;
    const [was] = (shown.current ?? '').split('|');
    shown.current = place;
    // Back and Forward keep the browser's own position.
    if (moved && (arrival !== 'POP' || was === (slug ?? ''))) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [place, slug, arrival]);

  // The tour guide (#132). It opens by itself the first time, on the home page.
  const navigate = useNavigate();
  const [stop, setStop] = useState<number | null>(null);
  const offered = useRef(false);
  const ready = !!state;
  // The browser's Back and Forward, and the menu, move the card along with the page.
  const tourRole = state?.role;
  useEffect(() => {
    if (!tourRole) return;
    setStop((at) => {
      if (at === null) return at;
      const here = tourStops(tourRole).findIndex((s) => s.section === (slug ?? 'home'));
      return here < 0 ? at : here;
    });
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps -- follows the address only
  const tourButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ready || offered.current || slug) return;
    offered.current = true;
    try {
      if (!localStorage.getItem(`${TOUR_SEEN}.${userId}`)) setStop(0);
    } catch {
      // Storage blocked: the button still starts it.
    }
  }, [ready, slug, userId]);

  // With no lesson in the address, a section opens on the learner's next one. It is settled on
  // arrival, so finishing that lesson does not move the page from under them.
  const visit = state ? `${slug ?? ''}|${state.cohort.open_week}` : null;
  const [landed, setLanded] = useState<{ visit: string; week: number } | null>(null);
  if (state && visit && landed?.visit !== visit) setLanded({ visit, week: focusWeek(state) });

  if (!state) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10">
        <section className="mission" role="status">
          <div className="mission-radar" aria-hidden="true" />
          <p className="mission-label">{error ? 'Signal lost' : 'Finding your squad'}</p>
          <h1 className="mission-title">{error ? 'Training did not load' : 'One moment'}</h1>
          {error && <><p className="mb-4">{error}</p><button type="button" className="mission-btn" onClick={() => void reload()}>Try again</button></>}
        </section>
      </div>
    );
  }

  const { role } = state;
  const section = openSection(role, slug);
  if (!section) return <Navigate to={trainingPath('home', search)} replace />;

  const number = weekFromSearch(search, landed?.week ?? focusWeek(state));
  const week = TRAINING_WEEKS[number - 1];
  const view = section === 'network' || section === 'profile' ? section : 'workspace';
  const weekly = !NO_WEEK.has(section);
  const closed = weekly && number > state.cohort.open_week;
  const stops = tourStops(role);
  const goStop = (at: number) => {
    setStop(at);
    navigate(trainingPath(stops[at].section, search), { preventScrollReset: true });
  };
  const endTour = () => {
    setStop(null);
    // The card is leaving, so the keyboard goes back to the button that restarts it.
    tourButton.current?.focus({ preventScroll: true });
    try {
      localStorage.setItem(`${TOUR_SEEN}.${userId}`, '1');
    } catch {
      // Storage blocked: it may offer itself again.
    }
  };
  const touring = stop === null ? null : stops[stop].section;
  const props: WeekProps = { state, week, record: state.weeks[number - 1], number, preview: !!preview, run, celebrate };

  return (
    <Lively>
      <div className={`lively training max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10${stop === null ? '' : ' pb-80 sm:pb-72'}`}>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6 sm:mb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="m-0 inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-dssg-blue rounded-full text-[10px] font-bold uppercase tracking-widest w-fit">
            {role === 'fellow' ? 'Fellow' : <>Associate<span className="hidden sm:inline"> Data Diplomat</span></>} · {preview ? 'Sample preview' : state.cohort.label}
          </p>
            {preview && (
              <Link to={`/training?preview=${role === 'fellow' ? 'associate' : 'fellow'}`} className="text-xs font-bold underline whitespace-nowrap">
                See the {role === 'fellow' ? 'Associate' : 'Fellow'} view
              </Link>
            )}
            <button ref={tourButton} type="button" onClick={() => goStop(0)} className="inline-flex items-center gap-2 min-h-11 px-3 rounded-xl border border-dssg-orange text-xs font-bold text-dssg-orange whitespace-nowrap">
              <Compass size={16} aria-hidden="true" /> Take the tour
            </button>
            {section !== 'home' && <SoundToggle />}
          </div>
          <nav aria-label="Training menu" className="flex gap-1 sm:gap-2 border-b border-slate-200">
            {TRAINING_MENU.map((m) => {
              const Icon = MENU_ICONS[m.id];
              return (
                <Link
                  key={m.id}
                  to={trainingPath(m.id === 'workspace' ? 'home' : m.id, search)}
                  aria-current={view === m.id ? 'page' : undefined}
                  data-tour-on={touring === m.id}
                  className={`px-3 sm:px-4 py-3 -mb-px border-b-2 text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-colors ${
                    view === m.id ? 'border-dssg-blue text-dssg-blue' : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  <Icon size={14} aria-hidden="true" /> {m.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {error && (
          <p role="alert" className="m-0 mb-6 text-sm font-bold text-red-600">{error} <button type="button" className="underline" onClick={() => void reload()}>Try again</button></p>
        )}

        {view === 'workspace' ? (
          <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] items-start">
            <nav aria-label="Training sections" className="relative t-nav bento-card p-3 lg:sticky lg:top-24 flex lg:grid gap-1 lg:gap-4 overflow-x-auto">
              {trainingSections(role).map((group) => (
                <div key={group.heading}>
                  <p className="hidden lg:block m-0 px-3 py-1 text-[10px] uppercase tracking-widest font-bold text-dssg-orange">{group.heading}</p>
                  <ul className="flex lg:block">
                    {group.items.map((s) => {
                      const Icon = ICONS[s.id];
                      return (
                        <li key={s.id}>
                          <NavLink
                            ref={s.id === section ? (el) => el?.parentElement?.closest('nav')?.scrollTo({ left: el.offsetLeft - 60 }) : undefined}
                            to={trainingPath(s.id, search)}
                            end
                            data-tour-on={touring === s.id}
                            className={({ isActive }) =>
                              `flex items-center gap-2.5 rounded-xl px-3 py-2.5 min-h-11 text-sm whitespace-nowrap no-underline hover:no-underline ${
                                isActive ? 'bg-slate-100 font-bold text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                              }`
                            }
                          >
                            <Icon size={17} className={`shrink-0 ${s.id === section ? 'text-dssg-orange' : 'text-slate-400'}`} aria-hidden="true" />
                            {s.label}
                          </NavLink>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            <div key={`${section}-${number}`} className={section === 'home' ? 'space-y-8 min-w-0' : 'space-y-5 min-w-0'}>
              {weekly && (
                <nav aria-label="Lesson" className="flex flex-wrap gap-2">
                  {TRAINING_WEEKS.map((w, i) => (
                    <Link
                      key={w.id}
                      to={trainingPath(section, search, i + 1)}
                      aria-current={i + 1 === number ? 'true' : undefined}
                      className={`px-3 py-2 min-h-11 inline-flex items-center rounded-full border text-xs font-bold ${
                        i + 1 === number ? 'bg-dssg-blue text-white border-dssg-blue' : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {i + 1 > state.cohort.open_week && <Lock size={12} className="mr-1.5" aria-label="Locked" />}Lesson {i + 1}
                    </Link>
                  ))}
                </nav>
              )}
              {section === 'home' && <Home state={state} userId={userId} celebrate={celebrate} />}
              {section === 'homework' && <Homework role={role} />}
              {section === 'class' && <SundayClass state={state} run={run} />}
              {section === 'exercises' && <Exercises state={state} run={run} />}
              {section === 'help' && <Help state={state} preview={!!preview} run={run} />}
              {closed && (
                <>
                  <PageHead label={`Lesson ${number}`} title={week.title}>{week.goal}</PageHead>
                  <section className="mission">
                    <div className="mission-radar" aria-hidden="true" />
                    <p className="mission-label">Next stop</p>
                    <h2 className="mission-title">Earn the {BADGES[number - 1]} badge</h2>
                    <p className="m-0">{week.why} Staff open this lesson for the whole cohort.</p>
                  </section>
                </>
              )}
              {weekly && !closed && (
                <>
                  {section === 'readings' && <Readings {...props} />}
                  {section === 'videos' && <Videos {...props} />}
                  {section === 'session' && <Session {...props} />}
                  {section === 'quiz' && <Quiz {...props} />}
                  {section === 'submission' && <Submission {...props} />}
                  {section === 'teach' && <Teach {...props} />}
                  {section === 'checkins' && <CheckIns {...props} />}
                  {section === 'tasks' && <Tasks {...props} />}
                  {section === 'squad' && <Squad {...props} />}
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="max-w-5xl mx-auto space-y-6">
            {view === 'network' ? <><NetworkView role={role} /><NetworkTable /></> : <Profile state={state} preview={!!preview} run={run} />}
          </div>
        )}
      </div>
      {stop !== null && <Tour stops={stops} at={stop} onGo={goStop} onEnd={endTour} />}
      {celebration}
    </Lively>
  );
}
