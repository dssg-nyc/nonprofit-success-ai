import { useCallback, useState } from 'react';
import { CLIENT_JOURNEY_STEPS } from '../../lib/clientJourney';
import { allQuestIds, parseCheckedQuests, questStorageKey, toggleQuest } from '../../lib/journeyQuests';

const KNOWN = allQuestIds(CLIENT_JOURNEY_STEPS);

function read(userId: string): Set<string> {
  try {
    return parseCheckedQuests(window.localStorage.getItem(questStorageKey(userId)), KNOWN);
  } catch {
    return new Set();
  }
}

/** Checked readiness quests for this user, kept in this browser (#87, phase 1). */
export function useJourneyQuests(userId: string) {
  const [checked, setChecked] = useState<Set<string>>(() => read(userId));

  const toggle = useCallback(
    (id: string) => {
      setChecked((prev) => {
        const next = toggleQuest(prev, id);
        try {
          window.localStorage.setItem(questStorageKey(userId), JSON.stringify([...next]));
        } catch {
          // Storage full or blocked: the check still shows for this visit.
        }
        return next;
      });
    },
    [userId],
  );

  return { checked, toggle };
}
