import { useState } from 'react';
import { SPRINT_HOURS } from '../../lib/volunteerSprint';
import type { Mission } from '../../lib/mission';
import MissionControl from './MissionControl';

const HOUR = 60 * 60 * 1000;
const MOMENTS = [
  { label: 'Briefing', hoursIn: null },
  { label: 'Hour 1', hoursIn: 1 },
  { label: 'Hour 20', hoursIn: 20 },
  { label: 'Last hour', hoursIn: SPRINT_HOURS - 1 },
  { label: 'Complete', hoursIn: SPRINT_HOURS + 1 },
] as const;

/**
 * /mission-preview, test site only: walk through the whole 48 hours in a minute. Nothing is
 * read from or written to a team, and the certificate is stamped as a preview.
 */
export default function MissionPreview() {
  const [nonprofit, setNonprofit] = useState('Your partner nonprofit');
  const [effort, setEffort] = useState('volunteer intake tracking');
  const [hoursIn, setHoursIn] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const jump = (hours: number | null) => {
    setHoursIn(hours);
    setStartedAt(hours === null ? null : new Date(Date.now() - hours * HOUR));
  };
  const mission: Mission = {
    nonprofit: nonprofit.trim() || 'Your partner nonprofit',
    objective: 'the scoped outcome your Data Diplomat sets with the nonprofit.',
    effort,
    startedAt,
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-5">
      <div className="bento-card p-5 space-y-3">
        <p className="text-sm font-bold text-dssg-orange">Preview. Nothing here is saved or counts as a sprint.</p>
        <label className="block text-sm">
          Nonprofit name to try
          <input
            value={nonprofit}
            maxLength={80}
            onChange={(e) => setNonprofit(e.target.value)}
            className="mt-1 block w-full max-w-md px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800"
          />
        </label>
        <label className="block text-sm">
          Effort from their grant application (example; blank leaves the sentence off)
          <input
            value={effort}
            maxLength={80}
            onChange={(e) => setEffort(e.target.value)}
            className="mt-1 block w-full max-w-md px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-800"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Jump to a moment">
          {MOMENTS.map((m) => (
            <button
              key={m.label}
              type="button"
              aria-pressed={hoursIn === m.hoursIn}
              onClick={() => jump(m.hoursIn)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border border-slate-200 ${hoursIn === m.hoursIn ? 'bg-dssg-orange text-white' : ''}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <MissionControl key={String(hoursIn)} mission={mission} defaultName="" preview onAccept={() => jump(0)} />
    </div>
  );
}
