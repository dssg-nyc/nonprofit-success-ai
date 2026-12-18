import { Link } from 'react-router-dom';
import { CheckCircle, ChevronLeft, Circle, Loader, Printer } from 'lucide-react';
import { questProgress } from '../../lib/journeyQuests';
import { useClientJourney } from './useClientJourney';
import { useJourneyQuests } from './useJourneyQuests';

/**
 * /journey/brief — a one-page project brief that grows as the client moves along (#90):
 * where they are, what each stage produced, and how ready their team is. Print or save as
 * PDF to share with a board or funder.
 */
export default function ProjectBrief({ userId }: { userId: string }) {
  const { business, engagements, steps, status, loading } = useClientJourney();
  const quests = useJourneyQuests(userId);
  if (loading) return <div className="h-screen flex items-center justify-center">Loading your brief...</div>;

  const current = steps.find((s) => s.status === 'current');
  const totals = steps.reduce(
    (acc, s) => {
      const p = questProgress(s, quests.checked);
      return { done: acc.done + p.done, total: acc.total + p.total };
    },
    { done: 0, total: 0 },
  );
  const budget = engagements.find((e) => e.stage === 'budget_check')?.budget_amount;
  const project = engagements.find((e) => e.stage === 'hackathon_ready')?.hackathon_project;
  const today = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="bg-bg-base min-h-screen print:bg-white">
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
        <div className="flex items-center justify-between print:hidden">
          <Link to="/journey" className="inline-flex items-center gap-2 text-slate-400 hover:text-dssg-blue font-bold text-[10px] uppercase tracking-[0.2em]">
            <ChevronLeft size={14} /> Back to your journey
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl bg-dssg-blue text-white text-sm font-bold"
          >
            <Printer size={16} aria-hidden="true" /> Print or save as PDF
          </button>
        </div>

        <article className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-10 space-y-6 print:border-0 print:p-0">
          <header>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-dssg-orange">Project brief · DSSG NYC pro bono</p>
            <h1 className="text-3xl font-display font-bold text-dssg-blue mt-1">{business?.name ?? 'Your organization'}</h1>
            <p className="text-sm text-slate-500 mt-1">As of {today}</p>
          </header>

          <dl className="grid sm:grid-cols-3 gap-4 text-sm">
            <div className="rounded-2xl bg-slate-50 p-4">
              <dt className="text-xs text-slate-400 font-bold uppercase tracking-widest">Current stage</dt>
              <dd className="font-bold text-slate-900 mt-1">{current?.title ?? 'Journey complete'}</dd>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <dt className="text-xs text-slate-400 font-bold uppercase tracking-widest">Team readiness</dt>
              <dd className="font-bold text-slate-900 mt-1">
                {totals.done} of {totals.total} quests done
              </dd>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <dt className="text-xs text-slate-400 font-bold uppercase tracking-widest">DSSG contact</dt>
              <dd className="font-bold text-slate-900 mt-1">
                {status?.contactName ? `${status.contactName}${status.contactRole ? `, ${status.contactRole}` : ''}` : 'Assigned at your first meeting'}
              </dd>
            </div>
          </dl>

          {(project || budget != null) && (
            <section>
              <h2 className="font-bold text-slate-900">The project</h2>
              {project && <p className="text-sm text-slate-700 mt-1">Hackathon project: {project}</p>}
              {budget != null && <p className="text-sm text-slate-700 mt-1">Budget recorded: ${budget.toLocaleString()} USD</p>}
            </section>
          )}

          <section>
            <h2 className="font-bold text-slate-900 mb-2">Stages</h2>
            <ol className="space-y-3">
              {steps.map((s, i) => {
                const p = questProgress(s, quests.checked);
                const ready = (s.quests ?? []).filter((q) => quests.checked.has(q.id));
                return (
                  <li key={s.id} className="flex gap-3 break-inside-avoid">
                    <span className="mt-0.5 shrink-0">
                      {s.status === 'completed' ? (
                        <CheckCircle size={18} className="text-emerald-500" aria-label="Done" />
                      ) : s.status === 'current' ? (
                        <Loader size={18} className="text-dssg-orange" aria-label="Current" />
                      ) : (
                        <Circle size={18} className="text-slate-300" aria-label="Upcoming" />
                      )}
                    </span>
                    <div className="text-sm">
                      <p className="font-bold text-slate-900">
                        {i + 1}. {s.title}
                        {p.total > 0 && <span className="font-normal text-slate-400"> · {p.done}/{p.total} ready</span>}
                      </p>
                      <p className="text-slate-600">{s.status === 'completed' ? s.exitCriteria : s.summary}</p>
                      {ready.length > 0 && (
                        <ul className="mt-1 text-xs text-slate-500 list-disc pl-4">
                          {ready.map((q) => (
                            <li key={q.id}>{q.label}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </article>
      </div>
    </div>
  );
}
