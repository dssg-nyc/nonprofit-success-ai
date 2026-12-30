import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { computePulseSignal } from '../../agents/pulse/health';
import { toPulseInput } from '../../agents/pulse/input';
import { ApiError, fetchPulse, withFallback } from '../../lib/api';
import type { WithFallback } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import type { PulseSignal } from '../../types';
import { bearerOptions } from '../authHeaders';

const STATUS: Record<PulseSignal['status'], { label: string; className: string }> = {
  on_track: { label: 'On track', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  at_risk: { label: 'At risk', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  stalled: { label: 'Stalled', className: 'bg-rose-50 text-rose-700 border-rose-200' },
};

type State =
  | { phase: 'loading' }
  | { phase: 'ready'; result: WithFallback<PulseSignal> }
  | { phase: 'failed'; code: string };

/**
 * Pulse's health signal for one stage row (staff only). The signal comes from
 * `GET /api/pulse-health`; when that fails, the same deterministic heuristic
 * (`computePulseSignal`) runs here on the row and its latest event, and the card says the
 * figure was computed locally. If the row cannot be read either, the card says there is no
 * signal. It never shows a status it did not compute.
 */
export function HealthCard({ engagementId, refreshKey = 0 }: { engagementId: string; refreshKey?: number }) {
  const [state, setState] = useState<State>({ phase: 'loading' });

  useEffect(() => {
    let active = true;
    setState({ phase: 'loading' });

    const load = async () => {
      // The facts the local heuristic needs, read through the caller's RLS before the
      // request, because `withFallback`'s fallback is synchronous.
      const [engagement, latest] = await Promise.all([
        supabase
          .from('engagements')
          .select('id, stage, updated_at, created_at, assessment_id')
          .eq('id', engagementId)
          .maybeSingle(),
        supabase
          .from('engagement_events')
          .select('kind, created_at')
          .eq('engagement_id', engagementId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      const row = engagement.error || latest.error ? null : engagement.data;

      const primary = async () => fetchPulse(engagementId, await bearerOptions());
      if (!row) {
        try {
          const data = await primary();
          if (active) setState({ phase: 'ready', result: { data, source: 'api' } });
        } catch (err) {
          if (active) setState({ phase: 'failed', code: err instanceof ApiError ? err.code : 'client_error' });
        }
        return;
      }
      const now = new Date();
      const result = await withFallback(primary, () => computePulseSignal(toPulseInput(row, latest.data, now), now));
      if (active) setState({ phase: 'ready', result });
    };
    void load();

    return () => { active = false; };
  }, [engagementId, refreshKey]);

  return (
    <section className="bento-card p-6" aria-label="Engagement health">
      <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-4 flex items-center gap-2">
        <Activity size={13} /> Pulse · Health
      </h3>
      {state.phase === 'loading' && <p className="text-xs text-slate-400">Checking health…</p>}
      {state.phase === 'failed' && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          No health signal. The health check failed ({state.code}) and this stage's record could not be read to compute one here.
        </p>
      )}
      {state.phase === 'ready' && <Signal result={state.result} />}
    </section>
  );
}

function Signal({ result }: { result: WithFallback<PulseSignal> }) {
  const signal = result.data;
  const status = STATUS[signal.status];
  return (
    <div className="space-y-3">
      <span className={`inline-block px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-[0.1em] border ${status.className}`}>
        {status.label}
      </span>
      <ul className="space-y-1">
        {signal.reasons.map((reason) => (
          <li key={reason} className="text-xs text-slate-600 leading-relaxed">{reason}</li>
        ))}
      </ul>
      <dl className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <dt className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Days in stage</dt>
          <dd className="font-bold text-slate-700">{signal.daysInStage}</dd>
        </div>
        <div>
          <dt className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Days since activity</dt>
          <dd className="font-bold text-slate-700">{signal.daysSinceLastEvent ?? 'No activity recorded'}</dd>
        </div>
      </dl>
      {result.source === 'fallback' && (
        <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg p-2 leading-relaxed">
          Computed in this browser with the same rules, because the health check did not respond ({result.error.code}).
        </p>
      )}
    </div>
  );
}
