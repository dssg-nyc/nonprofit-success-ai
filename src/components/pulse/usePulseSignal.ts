import { useEffect, useState } from 'react';
import { computePulseSignal } from '../../agents/pulse/health';
import { toPulseInput } from '../../agents/pulse/input';
import { ApiError, fetchPulse, withFallback } from '../../lib/api';
import type { WithFallback } from '../../lib/api';
import { supabase } from '../../lib/supabase';
import type { PulseSignal } from '../../types';
import { bearerOptions } from '../authHeaders';

export type PulseState =
  | { phase: 'loading' }
  | { phase: 'ready'; result: WithFallback<PulseSignal> }
  | { phase: 'failed'; code: string };

/**
 * Pulse's signal for one stage row, for the staff health card and the partner's journey
 * page. It comes from `GET /api/pulse-health`; when that fails, the same deterministic
 * heuristic (`computePulseSignal`) runs here on the row and its latest event, read through
 * the caller's RLS. If the row cannot be read either, the phase is `failed`: a status that
 * was not computed is never shown. A null id stays `loading` and makes no request.
 */
export function usePulseSignal(engagementId: string | null, refreshKey = 0): PulseState {
  const [state, setState] = useState<PulseState>({ phase: 'loading' });

  useEffect(() => {
    if (!engagementId) return;
    let active = true;
    setState({ phase: 'loading' });

    const load = async () => {
      // The facts the local heuristic needs, read before the request, because
      // `withFallback`'s fallback is synchronous.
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

  return state;
}
