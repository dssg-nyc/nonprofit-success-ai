import { describe, expect, it } from 'vitest';
import {
  approvalStatusLabel, canDecide, decidedRow, decisionArgs, decisionErrorMessage, provenanceLabel,
} from '../decision';

describe('decisionArgs', () => {
  it('names the approval and the decision, and neither the reviewer nor the time', () => {
    expect(decisionArgs('a-1', 'approved', '')).toEqual({ p_approval_id: 'a-1', p_decision: 'approved' });
  });

  it('keeps a trimmed note and omits a blank one', () => {
    expect(decisionArgs('a-1', 'rejected', '  wrong tone  ').p_notes).toBe('wrong tone');
    expect(decisionArgs('a-1', 'rejected', '   ')).not.toHaveProperty('p_notes');
  });
});

describe('decidedRow', () => {
  const row = { id: 'a-1', status: 'approved', created_at: '2026-12-23T09:00:00Z', reviewed_at: '2026-12-23T10:00:00Z', notes: null };

  it('reads the row decide_approval() returns', () => {
    expect(decidedRow(row)).toEqual(row);
    expect(decidedRow({ ...row, notes: 'ok', extra: 1 })).toEqual({ ...row, notes: 'ok' });
  });

  it('is null for anything else', () => {
    for (const bad of [null, undefined, 'approved', [], {}, { ...row, id: '' }, { ...row, status: 7 }]) {
      expect(decidedRow(bad)).toBeNull();
    }
  });
});

describe('decisionErrorMessage', () => {
  it('says the approval is no longer the caller\'s to decide for 55000, P0002 and 42501', () => {
    for (const code of ['55000', 'P0002', '42501']) {
      expect(decisionErrorMessage(code)).toMatch(/already decided/);
    }
  });

  it('asks for a retry otherwise', () => {
    expect(decisionErrorMessage('08006')).toMatch(/Try again/);
    expect(decisionErrorMessage(undefined)).toMatch(/Try again/);
  });
});

describe('canDecide', () => {
  it('is true only for a pending approval', () => {
    expect(canDecide({ status: 'pending' })).toBe(true);
    for (const status of ['approved', 'rejected', 'expired']) {
      expect(canDecide({ status })).toBe(false);
    }
    expect(canDecide(null)).toBe(false);
  });
});

describe('approvalStatusLabel', () => {
  it('maps each status to a label and tone', () => {
    expect(approvalStatusLabel({ status: 'pending' }).tone).toBe('pending');
    expect(approvalStatusLabel({ status: 'approved' }).tone).toBe('approved');
    expect(approvalStatusLabel({ status: 'rejected' }).tone).toBe('rejected');
    expect(approvalStatusLabel({ status: 'expired' })).toEqual({
      label: 'Superseded by a newer draft',
      tone: 'none',
    });
    expect(approvalStatusLabel(null).label).toBe('No approval on record');
  });
});

describe('provenanceLabel', () => {
  it('separates a model draft from the template', () => {
    expect(provenanceLabel('ai', 'gemini-x')).toBe('AI draft (gemini-x)');
    expect(provenanceLabel('ai', null)).toBe('AI draft');
    expect(provenanceLabel('derived')).toBe('Template draft, no model');
  });

  it('never hides an unknown source', () => {
    expect(provenanceLabel('imported')).toBe('Source: imported');
  });
});
