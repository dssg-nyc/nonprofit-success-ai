import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { impactCsv, summarizeImpact, type ProfileRow, type ProgressRow } from './impact';

/**
 * /learn/impact — staff-only Learning Hub impact (#82, phase 4). Reads every member's rows
 * under 0010_learning_impact's staff policy and shows aggregates only.
 */
export default function ImpactPage() {
  const [rows, setRows] = useState<{ progress: ProgressRow[]; profiles: ProfileRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [p, f] = await Promise.all([
        supabase.from('lesson_progress').select('user_id, track_id, lesson_id, minutes_saved, completed_at'),
        supabase.from('learning_profiles').select('user_id, role'),
      ]);
      if (cancelled) return;
      if (p.error || f.error) setError('Learning data could not be loaded.');
      setRows({ progress: p.data ?? [], profiles: f.data ?? [] });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const impact = useMemo(() => (rows ? summarizeImpact(rows.progress, rows.profiles) : null), [rows]);

  const download = () => {
    if (!impact) return;
    const url = URL.createObjectURL(new Blob([impactCsv(impact)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `learning-hub-impact-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stat = (label: string, value: string, note?: string) => (
    <div className="bg-white border border-slate-200 rounded-2xl p-4">
      <p className="text-xs font-bold uppercase tracking-widest text-slate-400">{label}</p>
      <p className="text-3xl font-display font-bold text-dssg-blue mt-1 tabular-nums">{value}</p>
      {note && <p className="text-xs text-slate-500 mt-1">{note}</p>}
    </div>
  );

  const maxMonth = Math.max(1, ...(impact?.byMonth.map((m) => m.lessons) ?? [1]));

  return (
    <div className="bg-bg-base min-h-screen">
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <Link to="/learn/lessons" className="inline-flex items-center gap-1 py-2 text-sm font-bold text-slate-500 hover:text-dssg-blue">
          <ArrowLeft size={16} aria-hidden="true" /> Learning Hub
        </Link>
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-dssg-orange">Staff view</p>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-dssg-blue tracking-tight">Learning Hub impact</h1>
            <p className="text-sm text-slate-600 mt-1">Totals across all members. Time saved is what members reported themselves.</p>
          </div>
          <button
            type="button"
            onClick={download}
            disabled={!impact}
            className="inline-flex items-center gap-2 py-2.5 px-4 min-h-11 rounded-xl border-2 border-slate-200 text-sm font-bold text-slate-700 hover:border-slate-300 disabled:opacity-50"
          >
            <Download size={16} aria-hidden="true" /> Download CSV
          </button>
        </header>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {!impact ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {stat('Members learning', String(impact.members))}
              {stat('Lessons completed', String(impact.lessonsCompleted))}
              {stat('Hours saved', (impact.minutesSaved / 60).toFixed(1), 'self-reported')}
              {stat('Reported time', String(impact.membersReportingTime), 'members')}
            </div>

            <section aria-labelledby="tracks-impact" className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 id="tracks-impact" className="text-base font-bold text-dssg-blue">By track</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500">
                      <th className="py-2 pr-3 font-bold">Track</th>
                      <th className="py-2 px-3 font-bold text-right">Started</th>
                      <th className="py-2 px-3 font-bold text-right">Completed</th>
                      <th className="py-2 pl-3 font-bold text-right">Lessons</th>
                    </tr>
                  </thead>
                  <tbody>
                    {impact.tracks.map((t) => (
                      <tr key={t.trackId} className="border-t border-slate-100">
                        <td className="py-2 pr-3 text-slate-900">{t.title}</td>
                        <td className="py-2 px-3 text-right tabular-nums">{t.started}</td>
                        <td className="py-2 px-3 text-right tabular-nums">{t.completed}</td>
                        <td className="py-2 pl-3 text-right tabular-nums">{t.lessonsCompleted}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="grid sm:grid-cols-2 gap-4">
              <section aria-labelledby="month-impact" className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <h2 id="month-impact" className="text-base font-bold text-dssg-blue">Lessons completed by month</h2>
                {impact.byMonth.length === 0 ? (
                  <p className="text-sm text-slate-500">No lessons completed yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {impact.byMonth.map((m) => (
                      <li key={m.month} className="flex items-center gap-3 text-sm">
                        <span className="w-16 text-slate-500 tabular-nums">{m.month}</span>
                        <span className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                          <span className="block h-full bg-dssg-blue rounded-full" style={{ width: `${(m.lessons / maxMonth) * 100}%` }} />
                        </span>
                        <span className="w-8 text-right tabular-nums">{m.lessons}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section aria-labelledby="role-impact" className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <h2 id="role-impact" className="text-base font-bold text-dssg-blue">Members by role</h2>
                <ul className="space-y-1 text-sm">
                  {impact.roles.map((r) => (
                    <li key={r.role} className="flex justify-between border-t border-slate-100 py-1.5">
                      <span className="text-slate-700">{r.label}</span>
                      <span className="tabular-nums text-slate-900">{r.members === null ? 'fewer than 5' : r.members}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-slate-500">Groups under five are not shown, so no one can be singled out.</p>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
