import { describe, expect, it } from 'vitest';
import { DELIVERABLE_OPTIONS } from '../../../types';
import { DELIVERABLE_NEED, needFromDeliverables, routingInputFromForm } from '../intakeForm';

describe('needFromDeliverables (#84)', () => {
  it('maps every deliverable the form offers', () => {
    for (const d of DELIVERABLE_OPTIONS) expect(DELIVERABLE_NEED).toHaveProperty([d]);
  });

  it('picks the need most deliverables point at', () => {
    expect(needFromDeliverables(['AI Deployment'])).toBe('ml_predictive');
    expect(needFromDeliverables(['Dashboard', 'Map', 'Statistical Modeling & Analysis'])).toBe('build_tool');
    expect(needFromDeliverables(['Statistical Modeling & Analysis', 'Data Science & AB testing', 'Dashboard'])).toBe('analyze_data');
  });

  it('breaks ties toward the more foundational need, and ignores duplicates', () => {
    expect(needFromDeliverables(['AI Deployment', 'Database Management'])).toBe('organize_data');
    expect(needFromDeliverables(['Dashboard', 'Statistical Modeling & Analysis'])).toBe('analyze_data');
    expect(needFromDeliverables(['AI Deployment', 'AI Deployment', 'Dashboard'])).toBe('build_tool');
  });

  it('only "Other" (or nothing) is something_else, which always goes to a person', () => {
    expect(needFromDeliverables(['Other'])).toBe('something_else');
    expect(needFromDeliverables([])).toBe('something_else');
    expect(needFromDeliverables(['Other', 'Map'])).toBe('build_tool');
  });
});

describe('routingInputFromForm', () => {
  const form = {
    contact_name: ' Ana Diaz ',
    contact_title: 'Director ',
    project_requirements: 'Build a dashboard of our pantry visits.',
    deliverables: ['Dashboard'] as const,
    timeline: 'By June',
    resources: 'Google Sheets',
    impact: 'Families in the South Bronx',
    scale: '',
  };

  it('shapes the answers as Scout reads them; scale falls back to who the work impacts', () => {
    expect(routingInputFromForm({ ...form, deliverables: [...form.deliverables] }, null)).toEqual({
      scale: 'Families in the South Bronx',
      primary_need: 'build_tool',
      primary_need_other: undefined,
      problem_description: 'Build a dashboard of our pantry visits.',
      current_systems: 'Google Sheets',
      contact_name_role: 'Ana Diaz, Director',
      timeline: 'By June',
      registry: null,
    });
    expect(routingInputFromForm({ ...form, deliverables: ['Dashboard'], scale: '400 a year' }).scale).toBe('400 a year');
  });
});
