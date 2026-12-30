/**
 * The pure half of the approval control: what a decision writes, and how a status reads.
 * No client and no React, so the rules are unit-tested (`__tests__/decision.test.ts`).
 */

export type ApprovalDecision = 'approved' | 'rejected';

/** The columns the control reads. Snake case: this is the `approvals` row as selected. */
export interface ApprovalRow {
  id: string;
  status: string;
  created_at: string;
  reviewed_at: string | null;
  notes: string | null;
}

export const APPROVAL_COLUMNS = 'id, status, created_at, reviewed_at, notes';

export interface DecisionPatch {
  status: ApprovalDecision;
  reviewer_id: string;
  reviewed_at: string;
  notes: string | null;
}

/**
 * The update a decision writes. `approvals_update_admin` (0002_approvals) refuses a row
 * whose `reviewer_id` is not the caller or whose `reviewed_at` is null, so both are always
 * set here, from the signed-in user and the clock, never from the form.
 */
export function decisionPatch(
  decision: ApprovalDecision,
  reviewerId: string,
  now: Date,
  notes: string,
): DecisionPatch {
  const trimmed = notes.trim();
  return {
    status: decision,
    reviewer_id: reviewerId,
    reviewed_at: now.toISOString(),
    notes: trimmed.length > 0 ? trimmed : null,
  };
}

/** Only a pending approval can be decided. There is no un-approve. */
export function canDecide(approval: Pick<ApprovalRow, 'status'> | null): boolean {
  return approval?.status === 'pending';
}

export type ApprovalTone = 'pending' | 'approved' | 'rejected' | 'none';

export function approvalStatusLabel(approval: Pick<ApprovalRow, 'status'> | null): {
  label: string;
  tone: ApprovalTone;
} {
  switch (approval?.status) {
    case 'approved':
      return { label: 'Approved by staff', tone: 'approved' };
    case 'rejected':
      return { label: 'Rejected by staff', tone: 'rejected' };
    case 'pending':
      return { label: 'Pending staff approval', tone: 'pending' };
    case 'expired':
      return { label: 'Superseded by a newer draft', tone: 'none' };
    default:
      return { label: 'No approval on record', tone: 'none' };
  }
}

/**
 * How a draft's `source_type` (data-model.md §7) reads on screen. `ai` names the model
 * when the row carries one; `derived` is the deterministic template, not a model.
 */
export function provenanceLabel(sourceType: string, model?: string | null): string {
  switch (sourceType) {
    case 'ai':
      return model ? `AI draft (${model})` : 'AI draft';
    case 'derived':
      return 'Template draft, no model';
    case 'human':
      return 'Written by staff';
    case 'verified':
      return 'Verified record';
    default:
      return `Source: ${sourceType}`;
  }
}
