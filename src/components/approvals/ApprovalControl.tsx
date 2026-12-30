import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  approvalStatusLabel, canDecide, decidedRow, decisionArgs, decisionErrorMessage,
} from './decision';
import type { ApprovalDecision, ApprovalRow, ApprovalTone } from './decision';

const TONE: Record<ApprovalTone, string> = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  none: 'bg-slate-50 text-slate-600 border-slate-200',
};

/**
 * The one place staff resolve a pending `approvals` row (#29): approve or reject, through
 * `decide_approval()` (0018_hardening). The database names the reviewer and the time, moves
 * the row only from `pending`, and stamps the draft it reviews; the browser holds no UPDATE
 * on `approvals`. Architect, Envoy and Chronicle all render this. Pending only: a resolved
 * approval shows its outcome and no buttons.
 *
 * Two reviewers deciding at once cannot overwrite each other: the second is refused (55000)
 * and is told so.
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
      const { data, error: rpcError } = await supabase.rpc(
        'decide_approval',
        decisionArgs(approval.id, decision, notes),
      );
      if (rpcError) {
        console.error(`ApprovalControl: decision on ${approval.id} failed (${rpcError.code})`);
        setError(decisionErrorMessage(rpcError.code));
        return;
      }
      const decided = decidedRow(data);
      if (!decided) {
        setError('The decision was saved, but its result could not be read. Reload to see its current state.');
        return;
      }
      setNotes('');
      onResolved(decided);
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
