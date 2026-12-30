import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TRAINING_NOTICE_VERSION } from '../trainingNotice';

describe('training consent notice', () => {
  it('asks the database for the version the app shows', () => {
    const sql = readFileSync('supabase/migrations/0021_training_consent.sql', 'utf8');
    expect(sql).toContain(`p_notice_version is distinct from '${TRAINING_NOTICE_VERSION}'`);
  });
});
