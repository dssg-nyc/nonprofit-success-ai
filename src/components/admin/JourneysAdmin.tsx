import { useEffect, useMemo, useState } from 'react';
import { Activity, Clock, Save, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { STAGE_ORDER } from '../../lib/lifecycle';
import { ENGAGEMENT_STEP_TITLES } from '../../lib/clientJourney';
import { JOURNEY_DECISIONS, isJourneyDecision, stageMetrics, type JourneyDecision } from '../../lib/journeyProgress';
import type { EngagementStage, EngagementStatus } from '../../types';
import { EnvoyPanel } from '../envoy/EnvoyPanel';
import { HealthCard } from '../pulse/HealthCard';
import { liveEngagement } from './liveEngagement';

/**
 * /admin/journeys — staff side of the client journey (#90).
 *
 * For each partner: DSSG's decision on the application, a short reason the client sees,
 * and their DSSG contact's first name and role (journey_status, 0013_journey). Below,
 * time in each stage across all partners, so the "typical wait" on the client's map can
 * be checked against reality.
 *
 * Each partner with a stage row also has "Health and messages" (#136): Pulse's health
 * signal for the stage they are at, and Envoy's message drafts with the usual approve or
 * reject control. Both load only when opened, so the page does not make a health check per
 * partner on load. Envoy drafts are per engagement, so a partner with no stage row (an
 * applicant still in review, declined or redirected) has neither.
 */

interface BusinessRow {
  id: string;
  name: string;
}

interface StatusDraft {
  decision: JourneyDecision;
  reason: string;
  contactName: string;
  contactRole: string;
}

interface EngagementRow {
  id: string;
  business_id: string;
  stage: EngagementStage;
  status: EngagementStatus;
  created_at: string;
  updated_at: string;
}

const DECISION_LABEL: Record<JourneyDecision, string> = {
  in_review: 'In review',
  approved: 'Approved',
  redirected: 'Redirected',
  declined: 'Declined',
};

const emptyDraft: StatusDraft = { decision: 'in_review', reason: '', contactName: '', contactRole: '' };
const input = 'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-dssg-blue';

export default function JourneysAdmin() {
  const [businesses, setBusinesses] = useState<BusinessRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, StatusDraft>>({});
  const [engagements, setEngagements] = useState<EngagementRow[]>([]);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ id: string; text: string; ok: boolean } | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [biz, status, eng] = await Promise.all([
        supabase.from('businesses').select('id, name').order('name'),
        supabase.from('journey_status').select('*'),
        supabase.from('engagements').select('id, business_id, stage, status, created_at, updated_at'),
      ]);
      if (cancelled) return;
      if (biz.error || status.error || eng.error) {
        setError('Could not load partner journeys. Reload to try again.');
        setLoading(false);
        return;
      }
      setBusinesses(biz.data ?? []);
      const next: Record<string, StatusDraft> = {};
      for (const row of status.data ?? []) {
        next[row.business_id] = {
          decision: isJourneyDecision(row.decision) ? row.decision : 'in_review',
          reason: row.reason ?? '',
          contactName: row.contact_name ?? '',
          contactRole: row.contact_role ?? '',
        };
      }
      setDrafts(next);
      setEngagements((eng.data ?? []) as EngagementRow[]);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const metrics = useMemo(
    () =>
      stageMetrics(
        engagements.map((e) => ({ stage: e.stage, status: e.status, createdAt: new Date(e.created_at), updatedAt: new Date(e.updated_at) })),
        STAGE_ORDER.filter((s) => s !== 'membership'),
      ),
    [engagements],
  );

  const byBusiness = useMemo(() => {
    const map = new Map<string, EngagementRow[]>();
    for (const e of engagements) map.set(e.business_id, [...(map.get(e.business_id) ?? []), e]);
    return map;
  }, [engagements]);

  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const update = (id: string, patch: Partial<StatusDraft>) =>
    setDrafts((d) => ({ ...d, [id]: { ...(d[id] ?? emptyDraft), ...patch } }));

  const save = async (id: string) => {
    const d = drafts[id] ?? emptyDraft;
    setSaving(id);
    const { error: saveError } = await supabase.from('journey_status').upsert({
      business_id: id,
      decision: d.decision,
      reason: d.reason.trim() || null,
      contact_name: d.contactName.trim() || null,
      contact_role: d.contactRole.trim() || null,
      updated_at: new Date().toISOString(),
    });
    setSaving(null);
    setMessage({ id, ok: !saveError, text: saveError ? 'Not saved. Only DSSG staff can set this.' : 'Saved. The client sees it on their journey.' });
  };

  if (loading) return <p className="text-sm text-slate-500">Loading partner journeys...</p>;
  if (error) return <p className="text-red-600 text-sm font-bold bg-red-50 p-4 rounded-xl border border-red-100">{error}</p>;

  return (
    <div className="space-y-10">
      <section aria-label="Time in each stage">
        <h2 className="flex items-center gap-2 font-bold text-slate-900 mb-3">
          <Clock size={18} aria-hidden="true" /> Time in each stage
        </h2>
        <div className="overflow-x-auto bg-white border border-slate-200 rounded-2xl">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-widest text-slate-400">
              <tr>
                <th className="p-3">Stage</th>
                <th className="p-3">In progress</th>
                <th className="p-3">Completed</th>
                <th className="p-3">Median days to complete</th>
                <th className="p-3">Median days open (in progress)</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((m) => (
                <tr key={m.stage} className="border-t border-slate-100">
                  <td className="p-3 font-bold text-slate-900">{ENGAGEMENT_STEP_TITLES[m.stage]}</td>
                  <td className="p-3">{m.inProgress}</td>
                  <td className="p-3">{m.completed}</td>
                  <td className="p-3">{m.medianDaysToComplete ?? '—'}</td>
                  <td className="p-3">{m.medianDaysOpen ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400 mt-2">
          Estimated from when each stage opened and when it was last updated. Compare with the typical waits clients see.
        </p>
      </section>

      <section aria-label="Partner decisions and contacts">
        <h2 className="flex items-center gap-2 font-bold text-slate-900 mb-3">
          <Users size={18} aria-hidden="true" /> Partners
        </h2>
        {businesses.length === 0 && <p className="text-sm text-slate-500">No partners yet.</p>}
        <ul className="space-y-3">
          {businesses.map((b) => {
            const d = drafts[b.id] ?? emptyDraft;
            const rows = byBusiness.get(b.id) ?? [];
            const live = liveEngagement(rows);
            const expanded = open.has(b.id);
            return (
              <li key={b.id} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">{b.name}</h3>
                  <label className="text-xs text-slate-500 flex items-center gap-2">
                    Decision
                    <select
                      value={d.decision}
                      onChange={(e) => update(b.id, { decision: e.target.value as JourneyDecision })}
                      className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    >
                      {JOURNEY_DECISIONS.map((x) => (
                        <option key={x} value={x}>
                          {DECISION_LABEL[x]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="text-xs text-slate-500 space-y-1">
                    <span>DSSG contact first name</span>
                    <input value={d.contactName} maxLength={60} onChange={(e) => update(b.id, { contactName: e.target.value })} className={input} />
                  </label>
                  <label className="text-xs text-slate-500 space-y-1">
                    <span>Contact role</span>
                    <input value={d.contactRole} maxLength={80} onChange={(e) => update(b.id, { contactRole: e.target.value })} className={input} placeholder="e.g. Engagement lead" />
                  </label>
                </div>
                {(d.decision === 'redirected' || d.decision === 'declined') && (
                  <label className="block text-xs text-slate-500 space-y-1">
                    <span>Reason the client sees (kind, specific, no internal notes)</span>
                    <textarea value={d.reason} maxLength={600} rows={3} onChange={(e) => update(b.id, { reason: e.target.value })} className={input} />
                  </label>
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void save(b.id)}
                    disabled={saving === b.id}
                    className="inline-flex items-center gap-2 min-h-11 px-4 rounded-xl bg-dssg-blue text-white text-sm font-bold disabled:opacity-50"
                  >
                    <Save size={15} aria-hidden="true" /> {saving === b.id ? 'Saving...' : 'Save'}
                  </button>
                  {message?.id === b.id && (
                    <span role="status" className={`text-xs ${message.ok ? 'text-emerald-600' : 'text-red-600'}`}>
                      {message.text}
                    </span>
                  )}
                </div>
                <div className="border-t border-slate-100 pt-3 space-y-3">
                  {live ? (
                    <button
                      type="button"
                      onClick={() => toggle(b.id)}
                      aria-expanded={expanded}
                      className="inline-flex items-center gap-2 min-h-11 text-sm font-bold text-dssg-blue"
                    >
                      <Activity size={15} aria-hidden="true" />
                      {expanded ? 'Hide health and messages' : `Health and messages · ${ENGAGEMENT_STEP_TITLES[live.stage]}`}
                    </button>
                  ) : (
                    <p className="text-xs text-slate-400">
                      No health signal or message drafts yet. They start when this partner has a first stage.
                    </p>
                  )}
                  {live && expanded && (
                    <div className="grid lg:grid-cols-2 gap-4 items-start">
                      <HealthCard engagementId={live.id} />
                      <EnvoyPanel engagementId={live.id} engagementIds={rows.map((r) => r.id)} />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
