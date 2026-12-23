import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  APPROVAL_COLUMNS, approvalStatusLabel, canDecide, decisionPatch,
} from './decision';
import type { ApprovalDecision, ApprovalRow, ApprovalTone } from './decision';

const TONE: Record<ApprovalTone, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  none: 'bg-slate-50 text-slate-600 border-slate-200',
};

/**
 * The one place staff resolve a pending `approvals` row (#29): approve or reject, with the
 * signed-in admin as `reviewer_id` and the time as `reviewed_at`. Architect, Envoy and
 * Chronicle all render this, so a draft cannot be approved by a screen that forgot either
 * field. Pending only: a resolved approval shows its outcome and no buttons.
 *
 * The update is filtered on `status = 'pending'`, so two reviewers deciding at once cannot
 * overwrite each other: the second one changes no row and is told so.
 */
export function ApprovalControl({
  approval,
  subject,
  onResolved,
}: {
  approval: ApprovalRow | null;
  /** What is being decided, for the button labels' accessible names ("charter", "message"). */
  subject: string;
  onResolved: (approval: ApprovalRow) => void;
}) {
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState<ApprovalDecision | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { label, tone } = approvalStatusLabel(approval);

  const decide = async (decision: ApprovalDecision) => {
    if (!approval || !canDecide(approval)) return;
    setBusy(decision);
    setError(null);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError('Your session has ended. Sign in again to record a decision.');
        return;
      }
      const { data, error: updateError } = await supabase
        .from('approvals')
        .update(decisionPatch(decision, user.id, new Date(), notes))
        .eq('id', approval.id)
        .eq('status', 'pending')
        .select(APPROVAL_COLUMNS)
        .maybeSingle();
      if (updateError) {
        console.error(`ApprovalControl: decision on ${approval.id} failed (${updateError.code})`);
        setError('The decision was not saved. Try again.');
        return;
      }
      if (!data) {
        setError('This approval was already decided, or you cannot review it. Reload to see its current state.');
        return;
      }
      setNotes('');
      onResolved(data);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-[0.1em] border ${TONE[tone]}`}>
          {label}
        </span>
        {approval?.reviewed_at && (
          <span className="text-xs text-slate-400">
            decided {new Date(approval.reviewed_at).toLocaleString()}
          </span>
        )}
      </div>
      {approval?.notes && !canDecide(approval) && (
        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-3 whitespace-pre-line">
          {approval.notes}
        </p>
      )}
      {canDecide(approval) && (
        <div className="space-y-2">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={2000}
            placeholder="Reviewer note (optional, kept with the decision)"
            aria-label={`Reviewer note for this ${subject}`}
            className="w-full h-16 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-100 resize-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void decide('approved')}
              disabled={busy !== null}
              aria-label={`Approve this ${subject}`}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-widest hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5"
            >
              <Check size={13} /> {busy === 'approved' ? 'Saving…' : 'Approve'}
            </button>
            <button
              type="button"
              onClick={() => void decide('rejected')}
              disabled={busy !== null}
              aria-label={`Reject this ${subject}`}
              className="px-4 py-2 bg-white text-rose-600 border border-rose-200 rounded-lg text-[10px] font-bold uppercase tracking-widest hover:bg-rose-50 disabled:opacity-50 flex items-center gap-1.5"
            >
              <X size={13} /> {busy === 'rejected' ? 'Saving…' : 'Reject'}
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-xs font-bold text-rose-600">{error}</p>}
    </div>
  );
}
