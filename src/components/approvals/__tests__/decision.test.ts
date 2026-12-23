import { describe, expect, it } from 'vitest';
import { approvalStatusLabel, canDecide, decisionPatch, provenanceLabel } from '../decision';

describe('decisionPatch', () => {
  const now = new Date('2026-12-23T10:00:00.000Z');

  it('names the reviewer and stamps the time, as approvals_update_admin requires', () => {
    expect(decisionPatch('approved', 'user-1', now, '')).toEqual({
      status: 'approved',
      reviewer_id: 'user-1',
      reviewed_at: '2026-12-23T10:00:00.000Z',
      notes: null,
    });
  });

  it('keeps a trimmed note and stores a blank one as null', () => {
    expect(decisionPatch('rejected', 'user-1', now, '  wrong tone  ').notes).toBe('wrong tone');
    expect(decisionPatch('rejected', 'user-1', now, '   ').notes).toBeNull();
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
