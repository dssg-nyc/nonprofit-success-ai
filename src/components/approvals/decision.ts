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

export interface DecisionArgs {
  p_approval_id: string;
  p_decision: ApprovalDecision;
  p_notes?: string;
}

/**
 * The arguments of `decide_approval()` (0018_hardening), the only way an approval leaves
 * `pending`. The reviewer and the time are not here: the function takes them from the
 * session and the database clock, so the form cannot name either.
 */
export function decisionArgs(approvalId: string, decision: ApprovalDecision, notes: string): DecisionArgs {
  const trimmed = notes.trim();
  return {
    p_approval_id: approvalId,
    p_decision: decision,
    ...(trimmed.length > 0 ? { p_notes: trimmed } : {}),
  };
}

/** The row `decide_approval()` returns, checked: null when it is not the shape the control reads. */
export function decidedRow(data: unknown): ApprovalRow | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const row = data as Record<string, unknown>;
  const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
  if (!text(row.id) || !text(row.status) || !text(row.created_at)) return null;
  return {
    id: row.id,
    status: row.status,
    created_at: row.created_at,
    reviewed_at: typeof row.reviewed_at === 'string' ? row.reviewed_at : null,
    notes: typeof row.notes === 'string' ? row.notes : null,
  };
}

/**
 * What to tell the reviewer when `decide_approval()` refuses. 55000 is an approval someone
 * already decided; P0002 and 42501 are one the caller cannot review.
 */
export function decisionErrorMessage(code: string | undefined): string {
  if (code === '55000' || code === 'P0002' || code === '42501') {
    return 'This approval was already decided, or you cannot review it. Reload to see its current state.';
  }
  return 'The decision was not saved. Try again.';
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
