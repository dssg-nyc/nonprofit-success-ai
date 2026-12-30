import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import Lively from '../motion/Lively';
import StageWire from '../motion/StageWire';
import { BookOpen, Building2, FileText, GraduationCap } from 'lucide-react';
import { clientStepPagePath, nextClientStep } from '../../lib/clientJourney';
import { isClosedDecision, isJourneyComplete } from '../../lib/journeyProgress';
import NextLessonCard from '../learn/NextLessonCard';
import { earnedBadges, recommend } from '../learn/path';
import { useLearning } from '../learn/useLearning';
import { useCelebration } from './useCelebration';
import DecisionPanel from './DecisionPanel';
import HappeningNow from './HappeningNow';
import { loadMapTheme, saveMapTheme, type MapTheme } from './mapTheme';
import QuestHero from './QuestHero';
import QuestTrail from './QuestTrail';
import { setSoundPack } from './sound';
import WrapUp from './WrapUp';
import { useClientJourney } from './useClientJourney';
import { useJourneyQuests } from './useJourneyQuests';
import { useMilestones } from './useMilestones';

// Loaded on demand: it carries the whole prompt library, which the first load does not need (#140).
const StagePrompts = lazy(() => import('./StagePrompts'));

/**
 * /journey — the client's pro bono quest (#90).
 *
 * Top to bottom: a parallax hero, what is happening now (with the DSSG contact), the journey
 * map the client explores by scrolling (neon subway by default, or the space voyage: #91), then learn-while-you-wait prompts, the project
 * brief and the Prompt Library. Stages DSSG completed since the last visit are celebrated
 * once. A redirected or declined application shows the decision panel instead of the
 * trail. When every stage is done, the wrap-up appears.
 *
 * This is the nonprofit client door. Data Diplomats (volunteers, @datadiplomats.org,
 * `admin` profiles) sign in separately and use their own tools, which are not part of
 * this journey.
 */
export default function ClientJourneyPage({ userId }: { userId: string }) {
  const learning = useLearning(userId);
  const { business, engagements, steps, status, loading, error } = useClientJourney();
  const quests = useJourneyQuests(userId);
  const { celebrate, node: celebration } = useCelebration();
  useMilestones(userId, steps, !loading, celebrate);
  const reduceMotion = useReducedMotion();
  const [theme, setTheme] = useState<MapTheme>(() => loadMapTheme(userId));
  useEffect(() => setSoundPack(theme), [theme]);
  const changeTheme = (next: MapTheme) => {
    setTheme(next);
    saveMapTheme(userId, next);
  };

  if (loading) return <div className="h-screen flex items-center justify-center">Loading your journey...</div>;

  const current = nextClientStep(steps);
  // The stage row the current step mirrors, for Pulse's two facts in the now-panel.
  const liveEngagement =
    engagements.find((e) => e.status === 'in_progress' && e.stage === current?.engagementStage) ?? null;
  const stageNumber = current ? steps.indexOf(current) + 1 : null;
  const closed = isClosedDecision(status?.decision);
  const complete = isJourneyComplete(steps);

  return (
    <Lively>
      <div className="bg-bg-base min-h-screen">
        <div className="max-w-5xl mx-auto px-4 py-6 sm:py-10 space-y-8">
          <QuestHero
            orgName={business?.name ?? null}
            stageNumber={closed ? null : stageNumber}
            stageCount={steps.length}
            currentTitle={current?.title ?? null}
            theme={theme}
            onThemeChange={changeTheme}
          />

          {error && <p className="text-red-600 text-sm font-bold bg-red-50 p-4 rounded-xl border border-red-100">{error}</p>}

          {!business && !error && (
            <p className="text-sm text-slate-600 bg-white border border-slate-200 rounded-2xl p-4 leading-relaxed">
              No organization is linked to your account yet. If you have applied on the DSSG website, DSSG links your
              application to this account during review.
            </p>
          )}

          {closed && status ? (
            <DecisionPanel status={status} />
          ) : (
            <>
              <StageWire
                label="Where you are"
                stops={steps.map((s) => ({ id: s.id, label: s.title, state: s.status === 'completed' ? 'done' : s.id === current?.id ? 'current' : 'ahead', to: clientStepPagePath(s) }))}
              />
              <HappeningNow step={current} checked={quests.checked} status={status} engagement={liveEngagement} />
              {/* Switching map style cross-fades the map; with reduce motion it swaps at once. */}
              <motion.div key={theme} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
                <QuestTrail steps={steps.map((s) => ({ ...s, path: clientStepPagePath(s) }))} checked={quests.checked} theme={theme} />
              </motion.div>
              {complete && <WrapUp engagements={engagements} />}
              {current && (
                <Suspense fallback={null}>
                  <StagePrompts stepId={current.id} />
                </Suspense>
              )}
            </>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            {!closed && (
              <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
                <Link to="/journey/brief" className="t-card h-full flex items-center gap-3 bg-white border border-slate-200 rounded-2xl p-4 hover:border-dssg-blue">
                  <FileText className="text-dssg-blue shrink-0" size={22} aria-hidden="true" />
                  <span className="text-sm text-slate-600 leading-relaxed">
                    <strong className="block text-slate-900">Your project brief</strong>
                    One page that grows as you go. Print it for your board.
                  </span>
                </Link>
              </motion.div>
            )}
            <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.08 }}>
              {learning.completed.size > 0 ? (
                <NextLessonCard
                  next={recommend(learning.profile, learning.completed)}
                  badges={earnedBadges(learning.completed)}
                  minutesSaved={learning.minutesSaved}
                />
              ) : (
                <Link to="/learn" className="t-card h-full flex items-center gap-3 bg-white border border-slate-200 rounded-2xl p-4 hover:border-dssg-blue">
                  <BookOpen className="text-dssg-orange shrink-0" size={22} aria-hidden="true" />
                  <span className="text-sm text-slate-600 leading-relaxed">
                    <strong className="block text-slate-900">Prompt Library: AI for the work you already do</strong>
                    Free, ready-to-copy prompts for fundraising, grants, volunteers and more.
                  </span>
                </Link>
              )}
            </motion.div>
          </div>

          {/* Which door am I in? The client / volunteer delineation, kept visible but quiet. */}
          <div className="grid sm:grid-cols-2 gap-3 text-xs" aria-label="Client and volunteer doors">
            <p className="m-0 flex gap-2 text-xs text-slate-500 leading-relaxed">
              <Building2 className="text-dssg-blue shrink-0" size={16} aria-hidden="true" />
              <span>
                <strong className="text-slate-700">You are in: Nonprofit Client.</strong> This space follows your
                organization’s journey.
              </span>
            </p>
            <p className="m-0 flex gap-2 text-xs text-slate-400 leading-relaxed">
              <GraduationCap className="shrink-0" size={16} aria-hidden="true" />
              <span>
                <strong className="text-slate-600">Not this door: Data Diplomats.</strong> Volunteers sign in separately
                with a @datadiplomats.org account and use their own tools.
              </span>
            </p>
          </div>
        </div>
      </div>
      {celebration}
    </Lively>
  );
}
