import { useState } from 'react';
import { DAYS, PARTS, REGIONS, ZONES, type Part } from '../../lib/trainingMatch';
import type { TrainingState } from '../../lib/trainingState';
import { useRun } from './useRun';
import type { Run } from './useTraining';
import { FIELD, PRIMARY } from './ui';

const DAY_NAME = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat' } as const;
const PART_NAME: Record<Part, { name: string; short: string; hours: string }> = {
  am: { name: 'Morning', short: 'AM', hours: '9 to 12' }, pm: { name: 'Afternoon', short: 'PM', hours: '12 to 5' }, eve: { name: 'Evening', short: 'Eve', hours: '5 to 9' },
};

/** Tap the week: each square is a stretch of time that works. */
export function WeekGrid({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  return (
    <div className="grid grid-cols-[3rem_repeat(6,minmax(0,1fr))] sm:grid-cols-[4.5rem_repeat(6,minmax(0,1fr))] gap-1.5 text-center" role="group" aria-label="Times that work">
      <span />
      {DAYS.map((d) => <span key={d} className="text-xs font-bold text-slate-600">{DAY_NAME[d]}</span>)}
      {(Object.keys(PARTS) as Part[]).map((part) => [
        <span key={part} className="text-left text-xs text-slate-600 self-center"><span className="sm:hidden">{PART_NAME[part].short}</span><span className="hidden sm:inline">{PART_NAME[part].name}</span><span className="block text-slate-400">{PART_NAME[part].hours}</span></span>,
        ...DAYS.map((d) => {
          const id = `${d}-${part}`;
          const on = value.includes(id);
          return (
            <button key={id} type="button" aria-pressed={on} aria-label={`${DAY_NAME[d]} ${PART_NAME[part].name}`} onClick={() => onChange(on ? value.filter((v) => v !== id) : [...value, id])}
              className={`h-12 rounded-xl border-2 ${on ? 'border-dssg-orange bg-dssg-orange shadow-[0_0_16px_rgba(244,126,45,0.55)]' : 'border-slate-200 hover:border-dssg-blue'}`} />
          );
        }),
      ])}
    </div>
  );
}

/** Region, time zone and the times that work. Used on Profile and wherever a meeting is planned. */
export function AvailabilityForm({ state, preview, run, onSaved }: { state: TrainingState; preview: boolean; run: Run; onSaved?: () => void }) {
  const { go, busy, error } = useRun(run);
  const [region, setRegion] = useState(state.region ?? '');
  const [timeZone, setTimeZone] = useState(state.time_zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [windows, setWindows] = useState(state.windows);
  const [saved, setSaved] = useState(false);
  const save = async () => {
    const ok = (await go({ type: 'availability', region, timeZone, windows })).ok;
    setSaved(ok);
    if (ok) onSaved?.();
  };
  return (
    <form onChange={() => setSaved(false)} onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block text-sm font-bold text-slate-700">
          Your region
          <select className={FIELD} value={region} required onChange={(e) => setRegion(e.target.value)}>
            <option value="" disabled>Pick one</option>
            {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-bold text-slate-700">
          Your time zone
          <select className={FIELD} value={timeZone} onChange={(e) => setTimeZone(e.target.value)}>
            {[...new Set([timeZone, ...ZONES])].map((z) => <option key={z} value={z}>{z.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
      </div>
      <div>
        <p className="m-0 mb-3 text-sm font-bold text-slate-700">Tap every time that works, Monday to Saturday</p>
        <WeekGrid value={windows} onChange={(next) => { setSaved(false); setWindows(next); }} />
      </div>
      <button type="submit" disabled={busy || !region || windows.length === 0} className={PRIMARY}>Save my times</button>
      {saved && <p role="status" className="m-0 text-sm font-bold text-emerald-700">{preview ? 'Preview only: nothing was saved.' : 'Saved.'}</p>}
      {error}
    </form>
  );
}
