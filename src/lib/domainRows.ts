// Row -> domain adapters. Each takes the generated row type (src/lib/database.types.ts),
// goes through the typed `rowToDomain`, and then makes the explicit narrowing the hand-written
// domain type needs (null -> undefined, jsonb -> its schema type). A column added to the table
// does not reach the domain type until it is added here.

import type {Tables} from './database.types';
import {rowToDomain} from './rows';
import type {ArchitectAssessment, Business, Engagement} from '../types';

export function businessFromRow(row: Tables<'businesses'>): Business {
  const r = rowToDomain(row, ['createdAt', 'updatedAt']);
  return {
    id: r.id,
    name: r.name,
    type: r.type,
    ein: r.ein ?? undefined,
    industry: r.industry ?? undefined,
    ownerId: r.ownerId,
    certified: r.certified,
    salesforceAccountId: r.salesforceAccountId ?? undefined,
    // `WriteTimestamp` has no "missing" arm other than an empty object; readers use `?.seconds`.
    createdAt: r.createdAt ?? {},
  };
}

export function engagementFromRow(row: Tables<'engagements'>): Engagement {
  const r = rowToDomain(row, ['createdAt', 'updatedAt']);
  return {
    id: r.id,
    businessId: r.businessId,
    ownerId: r.ownerId,
    organizationId: r.organizationId ?? undefined,
    assessmentId: r.assessmentId ?? undefined,
    stage: r.stage,
    status: r.status,
    notes: r.notes ?? undefined,
    budgetAmount: r.budgetAmount ?? undefined,
    hackathonProject: r.hackathonProject ?? undefined,
    updatedAt: r.updatedAt ?? {},
  };
}

export function architectAssessmentFromRow(row: Tables<'architect_assessments'>): ArchitectAssessment {
  const r = rowToDomain(row, ['createdAt', 'updatedAt']);
  return {
    ...r,
    // jsonb columns, written only by submit_architect_draft() from the zod-validated
    // /api/architect-plan response (src/schemas/architect.ts), so the schema types hold.
    charter: r.charter as ArchitectAssessment['charter'],
    ninetyDayPlan: r.ninetyDayPlan as ArchitectAssessment['ninetyDayPlan'],
    flaggedDimensions: r.flaggedDimensions as ArchitectAssessment['flaggedDimensions'],
    q14Tools: r.q14Tools as ArchitectAssessment['q14Tools'],
    // Scores are CHECK-constrained 1-3 in the table; the column type is plain number.
    diScore: r.diScore as ArchitectAssessment['diScore'],
    govScore: r.govScore as ArchitectAssessment['govScore'],
    toolingScore: r.toolingScore as ArchitectAssessment['toolingScore'],
    dcScore: r.dcScore as ArchitectAssessment['dcScore'],
    tcScore: r.tcScore as ArchitectAssessment['tcScore'],
    createdAt: r.createdAt ?? {},
    updatedAt: r.updatedAt ?? {},
  };
}
