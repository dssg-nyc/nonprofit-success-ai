import { useEffect, useState } from 'react';
import { supabase, rowToDomain } from '../../lib/supabase';
import type { Business, Engagement } from '../../types';
import { buildClientJourney, type ClientJourneyContext, type ClientJourneyStepState } from '../../lib/clientJourney';
import { isJourneyDecision, type JourneyStatusView } from '../../lib/journeyProgress';

export interface ClientJourneyData {
  business: Business | null;
  engagements: Engagement[];
  steps: ClientJourneyStepState[];
  salesforceLinked: boolean;
  /** DSSG's decision and contact (journey_status), or null when staff have not set one. */
  status: JourneyStatusView | null;
  loading: boolean;
  error: string | null;
}

/**
 * The client's journey facts, shared by the /journey overview and the
 * per-step pages (/journey/:stepSlug) so both read the same source:
 * the client's own businesses + engagements from Supabase (RLS scopes them to the caller).
 */
export function useClientJourney(): ClientJourneyData {
  const [business, setBusiness] = useState<Business | null>(null);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [status, setStatus] = useState<JourneyStatusView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {

    let cancelled = false;
    void (async () => {
      const { data: bizRows, error: bizError } = await supabase.from('businesses').select('*').limit(1);
      if (cancelled) return;
      if (bizError) {
        setError('Could not load your organization. Reload to try again.');
        setLoading(false);
        return;
      }
      const biz = bizRows?.[0] ? rowToDomain<Business>(bizRows[0], ['createdAt', 'updatedAt']) : null;
      setBusiness(biz);
      if (biz) {
        const [{ data: engRows }, { data: statusRow }] = await Promise.all([
          supabase.from('engagements').select('*').eq('business_id', biz.id),
          supabase.from('journey_status').select('*').eq('business_id', biz.id).maybeSingle(),
        ]);
        if (cancelled) return;
        setEngagements((engRows ?? []).map((r) => rowToDomain<Engagement>(r, ['createdAt', 'updatedAt'])));
        if (statusRow && isJourneyDecision(statusRow.decision)) {
          setStatus({
            decision: statusRow.decision,
            reason: statusRow.reason,
            contactName: statusRow.contact_name,
            contactRole: statusRow.contact_role,
          });
        }
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ctx: ClientJourneyContext = {
    applicationApproved: engagements.length > 0 || status?.decision === 'approved',
    engagements: engagements.map((e) => ({ stage: e.stage, status: e.status })),
    salesforceLinked: Boolean(business?.salesforceAccountId),
  };

  return {
    business,
    engagements,
    steps: buildClientJourney(ctx),
    salesforceLinked: ctx.salesforceLinked,
    status,
    loading,
    error,
  };
}
