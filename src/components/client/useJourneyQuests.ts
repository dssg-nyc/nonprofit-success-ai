import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { CLIENT_JOURNEY_STEPS } from '../../lib/clientJourney';
import { allQuestIds, parseCheckedQuests, questStorageKey, toggleQuest } from '../../lib/journeyQuests';

const KNOWN = allQuestIds(CLIENT_JOURNEY_STEPS);

/** Checks kept in the browser before 0013_journey, uploaded once and then cleared. */
function readLegacy(userId: string): Set<string> {
  try {
    return parseCheckedQuests(window.localStorage.getItem(questStorageKey(userId)), KNOWN);
  } catch {
    return new Set();
  }
}

function clearLegacy(userId: string) {
  try {
    window.localStorage.removeItem(questStorageKey(userId));
  } catch {
    // Storage blocked: nothing to clear.
  }
}

export interface JourneyQuests {
  checked: Set<string>;
  /** Toggle a quest. Resolves true when it became checked. */
  toggle: (id: string) => Promise<boolean>;
  error: string | null;
}

/** The member's checked readiness quests, saved on their account (journey_quests, #90). */
export function useJourneyQuests(userId: string): JourneyQuests {
  const [checked, setChecked] = useState<Set<string>>(() => readLegacy(userId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data, error: readError } = await supabase.from('journey_quests').select('quest_id');
      if (cancelled) return;
      if (readError) {
        setError('Could not load your saved quests.');
        return;
      }
      const saved = new Set((data ?? []).map((r) => r.quest_id).filter((id) => KNOWN.has(id)));
      const legacy = readLegacy(userId);
      const toUpload = [...legacy].filter((id) => !saved.has(id));
      if (toUpload.length > 0) {
        const { error: upError } = await supabase.from('journey_quests').insert(toUpload.map((quest_id) => ({ quest_id })));
        if (!upError) toUpload.forEach((id) => saved.add(id));
      }
      if (legacy.size > 0) clearLegacy(userId);
      if (!cancelled) setChecked(saved);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const toggle = useCallback(
    async (id: string) => {
      const wasChecked = checked.has(id);
      setChecked((prev) => toggleQuest(prev, id));
      const { error: writeError } = wasChecked
        ? await supabase.from('journey_quests').delete().eq('quest_id', id)
        : await supabase.from('journey_quests').insert({ quest_id: id });
      if (writeError) {
        setChecked((prev) => toggleQuest(prev, id));
        setError('That change did not save. Try again.');
        return false;
      }
      setError(null);
      return !wasChecked;
    },
    [checked],
  );

  return { checked, toggle, error };
}
