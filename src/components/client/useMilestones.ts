import { useEffect, useRef } from 'react';
import type { ClientJourneyStepState } from '../../lib/clientJourney';
import { completedStepIds, isJourneyComplete, newlyCompletedSteps, parseSeenSteps } from '../../lib/journeyProgress';
import type { CelebrationEvent } from './useCelebration';

const seenKey = (userId: string) => `dssg.journeySeen.v1.${userId}`;

/**
 * Celebrates the stages DSSG completed since the client last opened their journey (#90),
 * once each. The first visit only records a baseline. Ids only, kept in this browser.
 */
export function useMilestones(
  userId: string,
  steps: readonly ClientJourneyStepState[],
  ready: boolean,
  celebrate: (e: CelebrationEvent) => void,
) {
  const done = useRef(false);

  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(seenKey(userId));
    } catch {
      // Storage blocked: treat as a first visit.
    }
    const fresh = newlyCompletedSteps(steps, parseSeenSteps(raw));
    try {
      window.localStorage.setItem(seenKey(userId), JSON.stringify(completedStepIds(steps)));
    } catch {
      // Nothing to do.
    }
    if (fresh.length === 0) return;
    const last = fresh[fresh.length - 1];
    // A short pause so the page has drawn before the confetti starts.
    const t = window.setTimeout(() => {
      celebrate(
        isJourneyComplete(steps)
          ? { kind: 'finale', title: 'Quest complete: ready to build!', detail: 'Your project is matched for the hackathon.' }
          : {
              kind: 'milestone',
              title: `Milestone reached: ${last.title}`,
              detail: fresh.length > 1 ? `${fresh.length} steps completed since your last visit.` : 'DSSG marked this step complete.',
            },
      );
    }, 900);
    return () => window.clearTimeout(t);
  }, [ready, steps, userId, celebrate]);
}
