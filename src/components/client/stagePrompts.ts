import type { ClientJourneyStepId } from '../../lib/clientJourney';
import { PROMPTS } from '../learn/prompts/library';
import type { LibraryPrompt } from '../learn/prompts/types';

/**
 * Free Prompt Library prompts that fit each waiting stage (#90): learn while you wait.
 * Ids must exist in the library; the test in __tests__ checks every one.
 */
export const STAGE_PROMPT_IDS: Record<ClientJourneyStepId, readonly string[]> = {
  application_approved: ['website-about', 'plain-language'],
  initial_meeting: ['meeting-agenda', 'meeting-notes'],
  budget_check: ['budget-narrative', 'vendor-compare'],
  data_ethics_committee: ['policy-draft', 'participant-survey'],
  scoping: ['logic-model', 'program-plan'],
  hackathon_ready: ['dashboard-plan', 'procedure'],
  membership: [],
};

const BY_ID = new Map(PROMPTS.map((p) => [p.id, p]));

export function promptsForStep(id: ClientJourneyStepId): LibraryPrompt[] {
  return STAGE_PROMPT_IDS[id].map((pid) => BY_ID.get(pid)).filter((p): p is LibraryPrompt => p !== undefined);
}
