import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { assignmentFrom } from '../../lib/mission';

const EMPTY = { team: '', nonprofit: '', objective: '', effort: '' };
const FIELD = 'mt-1 block w-full px-4 py-2 text-sm rounded-xl border border-slate-200 bg-white text-slate-800';

/** Staff give a volunteer team its nonprofit (#108). The database refuses anyone else. */
export default function AssignMission() {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const set = (key: keyof typeof EMPTY) => (value: string) => {
    setError('');
    setForm((f) => ({ ...f, [key]: value }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaved('');
    const parsed = assignmentFrom(form);
    if (parsed.ok === false) return setError(parsed.error);
    setError('');
    setBusy(true);
    const { error: failed } = await supabase.rpc('assign_volunteer_mission', parsed.args);
    setBusy(false);
    if (failed) {
      return setError(
        failed.message === 'invite_not_found'
          ? 'No team has that invite link. Ask them to copy it again from their Volunteers page.'
          : 'The assignment was not saved. Try again.',
      );
    }
    setForm(EMPTY);
    setSaved(`Saved for ${parsed.args.p_nonprofit}. A team that had already accepted a mission keeps the one it accepted.`);
  };

  const field = (key: keyof typeof EMPTY, label: string, hint: string, maxLength: number) => (
    <label className="block text-sm font-bold text-dssg-blue">
      {label}
      <input className={FIELD} value={form[key]} maxLength={maxLength} onChange={(e) => set(key)(e.target.value)} />
      <span className="block text-xs font-normal text-slate-500 mt-1">{hint}</span>
    </label>
  );

  return (
    <form onSubmit={submit} className="bento-card p-6 md:p-8 space-y-4 max-w-2xl" noValidate>
      <h2 className="text-lg font-display font-bold text-dssg-blue">Assign a mission</h2>
      {field('team', "Team's invite link", 'Anyone on the team can copy it from their Volunteers page.', 300)}
      {field('nonprofit', 'Nonprofit', 'As it should be printed on the certificate.', 80)}
      {field('objective', 'Outcome to build', 'One sentence the team reads in the briefing.', 280)}
      {field(
        'effort',
        'Effort, in a few words (optional)',
        'From Project Requirements in their grant application, e.g. "donor database cleanup". Printed on the certificate.',
        80,
      )}
      {error && <p role="alert" className="text-sm font-bold text-red-600">{error}</p>}
      {saved && <p role="status" className="text-sm font-bold text-emerald-700">{saved}</p>}
      <button type="submit" disabled={busy} className="px-8 py-3 rounded-xl font-bold bg-dssg-orange text-white disabled:opacity-50">
        {busy ? 'Saving…' : 'Assign mission'}
      </button>
    </form>
  );
}
