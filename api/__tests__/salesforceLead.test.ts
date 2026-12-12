import { describe, expect, it } from 'vitest';
import { leadDescription, leadRecord, type LeadFields } from '../_salesforce';

const FIELDS: LeadFields = {
  contactName: 'Maria  de la Cruz',
  contactEmail: ' Maria@Example.org ',
  contactTitle: 'Program Director',
  orgName: 'Bronx Literacy Fund',
  website: 'https://bronxliteracy.org',
  orgType: undefined,
  projectRequirements: 'A dashboard of learner progress.',
  deliverables: ['Dashboard', 'Database Management'],
  timeline: 'Spring',
  resources: '',
  stakeholders: 'Our data manager.',
  impact: 'Adult learners in the Bronx.',
  compensation: 'I have a budget for this project',
  scale: '',
  mission: null,
  missionSourceUrl: null,
};

describe('leadRecord (#84)', () => {
  it('splits the name as Salesforce expects: the first word, then the rest as LastName', () => {
    expect(leadRecord(FIELDS)).toMatchObject({ FirstName: 'Maria', LastName: 'de la Cruz', Email: 'maria@example.org' });
    expect(leadRecord({ ...FIELDS, contactName: 'Prince' })).toMatchObject({ FirstName: null, LastName: 'Prince' });
  });

  it('joins deliverables for a multi-select, and leaves blank optional answers null', () => {
    expect(leadRecord(FIELDS)).toMatchObject({
      Deliverables__c: 'Dashboard;Database Management',
      Organization_Type__c: null,
      References_Resources__c: null,
      People_Served__c: null,
      EIN__c: null,
      Mission_Statement__c: null,
    });
  });

  it('writes every answer into Description, and says when no mission was found', () => {
    const d = leadDescription(FIELDS);
    for (const text of ['A dashboard of learner progress.', 'Dashboard, Database Management', 'Spring', 'Our data manager.', 'Adult learners in the Bronx.', 'I have a budget for this project', 'Not found on the website']) {
      expect(d).toContain(text);
    }
    expect(d).not.toContain('References or resources');
    expect(leadDescription({ ...FIELDS, mission: 'We teach reading.', missionSourceUrl: 'https://x.org/about' })).toContain(
      'We teach reading. (source: https://x.org/about)',
    );
  });
});
