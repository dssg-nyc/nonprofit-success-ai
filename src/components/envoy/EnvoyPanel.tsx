import { useCallback, useEffect, useRef, useState } from 'react';
import { Mail } from 'lucide-react';
import { ApiError, requestEnvoyDraft } from '../../lib/api';
import type { Tables } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { ENVOY_OCCASIONS } from '../../schemas/envoy';
import type { EnvoyDraftRequest } from '../../types';
import { ApprovalControl } from '../approvals/ApprovalControl';
import { APPROVAL_COLUMNS, provenanceLabel } from '../approvals/decision';
import type { ApprovalRow } from '../approvals/decision';
import { draftErrorMessage } from '../approvals/draftErrors';
import { bearerOptions } from '../authHeaders';

type Occasion = EnvoyDraftRequest['occasion'];
type Draft = Pick<
  Tables<'communications'>,
  'id' | 'occasion' | 'subject' | 'body' | 'source_type' | 'model' | 'created_at' | 'sent_at'
>;

const OCCASION_LABEL: Record<Occasion, string> = {
  kickoff: 'Kickoff',
  check_in: 'Check-in',
  milestone_reached: 'Milestone reached',
  at_risk_follow_up: 'At-risk follow-up',
  wrap_up: 'Wrap-up',
};

/**
 * Envoy for staff: request a partner message draft for the current stage, read it with its
 * provenance, and approve or reject it. There is no send: an approved draft is a decision
 * on record, and delivery is not built (#29). Draft text is immutable, so there is no edit.
 */
export function EnvoyPanel({ engagementId, engagementIds }: {
  /** The stage row a new draft is requested for. */
  engagementId: string;
  /** Every stage row of the business: the newest draft across them is shown. */
  engagementIds: string[];
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [approval, setApproval] = useState<ApprovalRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [occasion, setOccasion] = useState<Occasion>('check_in');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef<string | null>(null);
  const idsKey = engagementIds.join(',');

  const load = useCallback(async () => {
    const ids = idsKey.split(',').filter(Boolean);
    const { data, error: draftError } = await supabase
      .from('communications')
      .select('id, occasion, subject, body, source_type, model, created_at, sent_at')
      .in('engagement_id', ids)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (draftError) {
      console.error(`EnvoyPanel: draft load failed (${draftError.code})`);
      setError('Could not load message drafts. One may exist. Reload to try again.');
      setLoading(false);
      return;
    }
    setDraft(data);
    if (data) {
      const { data: approvalRow, error: approvalError } = await supabase
        .from('approvals')
        .select(APPROVAL_COLUMNS)
        .eq('draft_id', data.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (approvalError) {
        console.error(`EnvoyPanel: approval load failed (${approvalError.code})`);
        setError('Could not load the approval for this draft.');
      }
      setApproval(approvalRow ?? null);
    } else {
      setApproval(null);
    }
    setLoading(false);
  }, [idsKey]);

  useEffect(() => { void load(); }, [load]);

  const request = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    key.current ??= crypto.randomUUID();
    try {
      await requestEnvoyDraft({ engagementId, occasion, idempotencyKey: key.current }, await bearerOptions());
      key.current = null;
      await load();
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError('client_error', null);
      if (apiError.status !== null) key.current = null;
      setError(draftErrorMessage(apiError, 'message'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bento-card p-6" aria-label="Partner messages">
      <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-4 flex items-center gap-2">
        <Mail size={13} /> Envoy · Partner message
      </h3>

      <div className="flex flex-wrap items-end gap-2 mb-5">
        <label className="flex-1 min-w-[10rem]">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Occasion</span>
          <select
            value={occasion}
            onChange={(e) => { setOccasion(e.target.value as Occasion); key.current = null; }}
            className="mt-1 w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-100"
          >
            {ENVOY_OCCASIONS.map((o) => <option key={o} value={o}>{OCCASION_LABEL[o]}</option>)}
          </select>
        </label>
        <button
          type="button"
          onClick={() => void request()}
          disabled={busy}
          className="px-4 py-2 bg-dssg-blue text-white rounded-lg text-[10px] font-bold uppercase tracking-widest disabled:opacity-50 hover:bg-blue-700 transition-all"
        >
          {busy ? 'Drafting…' : draft ? 'Request new draft' : 'Request draft'}
        </button>
      </div>
      {error && <p role="alert" className="mb-4 text-xs font-bold text-rose-600 leading-relaxed">{error}</p>}

      {loading ? (
        <p className="text-xs text-slate-400">Loading drafts…</p>
      ) : !draft ? (
        <p className="text-xs text-slate-500">No message has been drafted for this engagement.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-widest">
            <span className="px-2 py-1 rounded border bg-slate-50 text-slate-600 border-slate-200">
              {provenanceLabel(draft.source_type, draft.model)}
            </span>
            <span className="text-slate-400">
              {OCCASION_LABEL[draft.occasion as Occasion] ?? draft.occasion} · drafted {new Date(draft.created_at).toLocaleString()}
            </span>
          </div>
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
            <p className="text-sm font-bold text-slate-800 mb-2">{draft.subject}</p>
            <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{draft.body}</p>
          </div>
          <ApprovalControl approval={approval} subject="message" onResolved={setApproval} />
          <p className="text-[10px] text-slate-400 leading-relaxed">
            {draft.sent_at
              ? `Sent ${new Date(draft.sent_at).toLocaleString()}.`
              : 'Not sent. This portal does not send messages; approval records the decision only.'}
          </p>
        </div>
      )}
    </section>
  );
}
