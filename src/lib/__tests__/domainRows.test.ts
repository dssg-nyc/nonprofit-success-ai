import { describe, expect, it } from 'vitest';
import { businessFromRow, engagementFromRow } from '../domainRows';
import { rowToDomain } from '../rows';
import type { Tables } from '../database.types';

describe('rowToDomain', () => {
  it('camelCases every column, digits and letter suffixes included, and converts the named timestamps', () => {
    const out = rowToDomain(
      { org_name: 'Pantry', q1_org_context: 'ctx', q17a_wish_list: 'w', di_score: 2, created_at: '2026-01-01T00:00:00Z' },
      ['createdAt'],
    );
    expect(out.orgName).toBe('Pantry');
    expect(out.q1OrgContext).toBe('ctx');
    expect(out.q17aWishList).toBe('w');
    expect(out.diScore).toBe(2);
    expect(out.createdAt).toEqual({ seconds: Date.parse('2026-01-01T00:00:00Z') / 1000 });
    expect('org_name' in out).toBe(false);
  });
});

describe('row adapters', () => {
  const business: Tables<'businesses'> = {
    id: 'b1', name: 'Pantry', type: 'nonprofit', ein: null, industry: null, certified: false,
    owner_id: 'u1', organization_id: null, salesforce_account_id: null, scout_intake_id: null,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z',
  };

  it('maps a business row, turning nulls into absent optionals', () => {
    const b = businessFromRow(business);
    expect(b).toMatchObject({ id: 'b1', ownerId: 'u1', type: 'nonprofit', certified: false });
    expect(b.ein).toBeUndefined();
    expect(b.createdAt.seconds).toBe(Date.parse('2026-01-01T00:00:00Z') / 1000);
  });

  it('maps an engagement row, including the budget and hackathon columns', () => {
    const e = engagementFromRow({
      id: 'e1', business_id: 'b1', owner_id: 'u1', organization_id: null, assessment_id: null,
      stage: 'budget_check', status: 'pending', notes: null, budget_amount: 5000,
      hackathon_project: 'Dashboard', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z',
    });
    expect(e.businessId).toBe('b1');
    expect(e.budgetAmount).toBe(5000);
    expect(e.hackathonProject).toBe('Dashboard');
    expect(e.notes).toBeUndefined();
  });
});
