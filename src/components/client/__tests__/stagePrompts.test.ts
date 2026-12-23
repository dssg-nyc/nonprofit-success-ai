import { describe, expect, it } from 'vitest';
import { CLIENT_JOURNEY_STEPS } from '../../../lib/clientJourney';
import { STAGE_PROMPT_IDS, promptsForStep } from '../stagePromptMap';

describe('stage prompt suggestions', () => {
  it('suggests two real library prompts for every journey step', () => {
    for (const step of CLIENT_JOURNEY_STEPS) {
      expect(promptsForStep(step.id)).toHaveLength(STAGE_PROMPT_IDS[step.id].length);
      expect(promptsForStep(step.id).length).toBe(2);
    }
  });
});
