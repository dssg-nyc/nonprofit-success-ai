import { useState } from 'react';
import { SPRINT_HOURS } from '../../lib/volunteerSprint';

interface Props {
  busy?: boolean;
  onAccept: () => void;
}

interface StepProps extends Props {
  asking: boolean;
  onAsk: (asking: boolean) => void;
}

/** Accepting starts the clock for the whole team and cannot be undone, so it takes two taps. */
export function AcceptStep({ asking, onAsk, busy, onAccept }: StepProps) {
  if (!asking) {
    return (
      <div className="relative z-10 mt-3">
        <button type="button" className="mission-btn" onClick={() => onAsk(true)}>
          Accept the mission
        </button>
        <p className="text-xs mt-3">The {SPRINT_HOURS}-hour clock starts for your whole team when one of you accepts.</p>
      </div>
    );
  }
  return (
    <div className="relative z-10 mt-3" role="group" aria-label="Confirm the start">
      <p role="status" className="text-sm font-bold mb-3">
        Start the {SPRINT_HOURS} hours for your whole team now? The clock cannot be paused or reset.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className="mission-btn" onClick={onAccept} disabled={busy}>
          Start the clock
        </button>
        <button type="button" className="text-sm font-bold underline p-2" onClick={() => onAsk(false)} disabled={busy}>
          Not yet
        </button>
      </div>
    </div>
  );
}

export default function AcceptMission(props: Props) {
  const [asking, setAsking] = useState(false);
  return <AcceptStep {...props} asking={asking} onAsk={setAsking} />;
}
