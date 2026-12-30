import { useCallback, useState } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { BUILD_CATEGORY_ID } from '../learn/prompts/types';
import { SPRINT_HOURS, SPRINT_STAGES, TEAM_MAX } from '../../lib/volunteerSprint';
import { missionEnabled } from '../../lib/loginIntent';
import VolunteerMission from '../mission/VolunteerMission';
import TeamPanel from './TeamPanel';
import VolunteerProfile from './VolunteerProfile';
import Lively, { Rise } from '../motion/Lively';
import StageWire from '../motion/StageWire';
import SoundToggle from '../client/SoundToggle';

/**
 * The volunteer's home before an assignment exists (#108): what the sprint looks like and
 * what happens next. Nothing here is per-person yet, so nothing is made up to fill it.
 */
export default function VolunteerHome() {
  const [joined, setJoined] = useState(false);
  const onJoined = useCallback(() => setJoined(true), []);

  const assignment = (
    <section aria-labelledby="assignment-heading" className="bento-card p-6 md:p-8">
      <h2 id="assignment-heading" className="text-lg font-display font-bold text-dssg-blue">
        Your assignment
      </h2>
      <p role="status" className="text-sm text-slate-600 mt-2">
        No assignment yet. Your project, scoped outcome and tools will show here once a Data
        Diplomat assigns you.
      </p>
      <button
        type="button"
        disabled
        aria-describedby="start-hint"
        className="mt-4 px-8 py-3 rounded-xl font-bold bg-dssg-orange text-white opacity-50 cursor-not-allowed"
      >
        Start sprint
      </button>
      <p id="start-hint" className="text-xs text-slate-500 mt-2">
        Start unlocks with an assignment. The {SPRINT_HOURS}-hour clock begins when you press it.
      </p>
    </section>
  );

  return (
    <Lively>
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      <Rise>
      <section className="bento-card p-6 md:p-8">
        <div className="flex justify-end -mb-6"><SoundToggle /></div>
        <p className="text-[10px] uppercase tracking-widest font-bold text-dssg-orange">
          {SPRINT_HOURS}-hour sprint
        </p>
        <h1 className="text-3xl font-display font-bold text-dssg-blue mt-2">Hack for social good</h1>
        <p className="text-sm text-slate-600 mt-3 leading-relaxed max-w-2xl">
          A team of up to {TEAM_MAX} volunteers builds one scoped outcome for a nonprofit in{' '}
          {SPRINT_HOURS} hours. A Data Diplomat gives you the assignment.
        </p>
      </section>
      </Rise>

      <StageWire named label="Your sprint, start to finish" stops={SPRINT_STAGES.map((s) => ({ id: s.name, label: s.name, state: 'ahead' }))} />

      <TeamPanel onJoined={onJoined} />

      <VolunteerProfile joined={joined} />

      {missionEnabled() ? <VolunteerMission fallback={assignment} /> : assignment}

      <section aria-labelledby="journey-heading" className="bento-card p-6 md:p-8">
        <h2 id="journey-heading" className="text-lg font-display font-bold text-dssg-blue">
          Journey map
        </h2>
        <ol className="mt-4 grid gap-3 md:grid-cols-5">
          {SPRINT_STAGES.map((stage, i) => (
            <motion.li key={stage.name} initial={{ opacity: 0, y: 24, rotate: -2 }} whileInView={{ opacity: 1, y: 0, rotate: 0 }} viewport={{ once: true }} whileHover={{ y: -6 }} transition={{ type: 'spring', stiffness: 260, damping: 18, delay: i * 0.08 }} className="t-card rounded-xl border border-slate-200 p-4">
              <p className="text-[10px] uppercase tracking-widest font-bold text-dssg-orange">
                Hours {stage.fromHour} to {stage.toHour}
              </p>
              <h3 className="font-display font-bold text-dssg-blue mt-1">
                {i + 1}. {stage.name}
              </h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{stage.goal}</p>
            </motion.li>
          ))}
        </ol>
        <p className="text-sm text-slate-600 mt-4">
          <Link to={`/learn?category=${BUILD_CATEGORY_ID}`} className="font-bold text-dssg-blue underline underline-offset-2">
            Build prompts for every stage
          </Link>
          : scope the problem, find your way around the repository, build, review and hand off.
        </p>
      </section>
    </div>
    </Lively>
  );
}
