import { Suspense, lazy } from 'react';
import { NavLink, Navigate, useParams } from 'react-router-dom';
import { ShieldCheck, DraftingCompass, Mountain, Flag, GraduationCap } from 'lucide-react';
import ArchitectQueue from '../architect/ArchitectQueue';
import JourneysAdmin from './JourneysAdmin';
import AssignMission from './AssignMission';
import { missionEnabled } from '../../lib/loginIntent';
import { trainingEnabled } from '../../lib/trainingGate';

// Behind a flag, so it is fetched only when someone opens it.
const TrainingAdmin = lazy(() => import('./TrainingAdmin'));

/**
 * The one admin surface: each agent's suggestions, lined up for a human decision.
 *
 *   /admin/journeys    — client journeys: decisions, DSSG contacts, time in stage (#90).
 *   /admin/assessments — Architect. Every approved partner by name, with the drafted
 *                         Current-State Assessment waiting for confirmation.
 *   /admin/missions    — volunteer teams: which nonprofit each builds for (#108).
 *   /admin/training    — the training cohort: people, squads, attendance, reviews (#124).
 *
 * Who sees it is decided in App.tsx (admins today). Clients never reach this route; their
 * view is the Overview and their own partner page.
 */

const SECTIONS = [
  { key: 'journeys', label: 'Journeys', icon: Mountain, agent: 'Clients' },
  { key: 'assessments', label: 'Assessments', icon: DraftingCompass, agent: 'Architect' },
  ...(missionEnabled() ? [{ key: 'missions', label: 'Missions', icon: Flag, agent: 'Volunteers' } as const] : []),
  ...(trainingEnabled() ? [{ key: 'training', label: 'Training', icon: GraduationCap, agent: 'Cohort' } as const] : []),
] as const;

type Section = 'journeys' | 'assessments' | 'missions' | 'training';

const isSection = (s: string | undefined): s is Section => SECTIONS.some(x => x.key === s);

export default function AdminReview() {
  const { section } = useParams();
  if (!isSection(section)) return <Navigate to="/admin/journeys" replace />;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-end gap-6 mb-10">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-dssg-blue rounded-full text-[10px] font-bold uppercase tracking-widest mb-4">
            <ShieldCheck size={12} />
            Admin Review
          </div>
          <h1 className="text-4xl font-display font-bold text-dssg-blue tracking-tight leading-[1.1]">
            Partners, journeys <span className="italic">and</span> assessments
          </h1>
        </div>
        <div className="flex flex-wrap gap-x-2 border-b border-slate-200">
          {SECTIONS.map(({ key, label, icon: Icon, agent }) => (
            <NavLink
              key={key}
              to={`/admin/${key}`}
              className={({ isActive }) =>
                `px-4 py-3 -mb-px border-b-2 text-xs font-bold uppercase tracking-widest flex items-center gap-2 transition-colors ${
                  isActive ? 'border-dssg-blue text-dssg-blue' : 'border-transparent text-slate-400 hover:text-slate-600'
                }`
              }
            >
              <Icon size={14} /> {label}
              <span className="normal-case tracking-normal font-medium text-slate-300">· {agent}</span>
            </NavLink>
          ))}
        </div>
      </div>

      {section === 'journeys' && <JourneysAdmin />}
      {section === 'assessments' && <ArchitectQueue />}
      {section === 'missions' && <AssignMission />}
      {section === 'training' && <Suspense fallback={<div className="min-h-40" aria-busy="true" />}><TrainingAdmin /></Suspense>}
    </div>
  );
}
