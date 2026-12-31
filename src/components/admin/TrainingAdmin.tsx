import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Mail, Shuffle } from 'lucide-react';
import type { Json } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { TRAINING_WEEKS } from '../../lib/trainingContent';
import { trainingInviteUrl } from '../../lib/trainingInvite';
import { REGIONS, ZONES, firstHour, freeSlots, proposeSquads, slotLabel, type Group, type Person, type Proposal } from '../../lib/trainingMatch';
import { NOT_LOADED, trainingError, type Attendance, type WeekRecord } from '../../lib/trainingState';
import { Badge } from '../architect/ui';
import { WeekGrid } from '../training/Profile';
import TouchFx from '../motion/TouchFx';
import '../motion/lively.css';
import { FIELD, Note, Panel, PickAndSave, PRIMARY, SELECT, SMALL, Stat, Switch } from '../training/ui';
import '../mission/mission.css';
import '../training/training.css';

/**
 * /admin/training (#124): staff run the cohort. People are numbers here too: an email is typed
 * once to add someone and is never shown again. Every write is a function in 0017_training
 * that checks for staff itself, so this screen holds no authority of its own.
 */

interface Row extends Person {
  invite: 'sent' | 'expired' | 'claimed' | null;
  completed: boolean;
  weeks: WeekRecord[];
}
interface View {
  cohort: { id: string; label: string; open_week: number; squad_cap: number };
  cohorts: { id: string; label: string }[];
  people: Row[];
  squads: { id: string; number: number; fellow_id: string | null }[];
  draft: { id: string; proposal: Group[] } | null;
  help: { id: string; enrollment_id: string; topic: string; note: string | null }[];
  quiz_ready: string[];
  log: { action: string; detail: string | null; at: string }[];
}

type Tab = 'people' | 'squads' | 'week' | 'requests';
const nameOf = (p: Pick<Row, 'role' | 'number'>) => `${p.role === 'fellow' ? 'Fellow' : 'Associate'} ${p.number}`;
const TOPIC: Record<string, string> = { missed: 'Missed a session', access: 'Cannot open something', accommodation: 'Needs an accommodation', rematch: 'Wants a different squad' };

type Act = <T>(call: PromiseLike<{ data: T; error: { code?: string; message: string } | null }>) => Promise<T | null>;
interface TabProps { view: View; act: Act; busy: boolean }

function AddPerson({ view, act, busy }: TabProps) {
  const empty = { role: 'associate', email: '', region: 'northeast', zone: 'America/New_York' };
  const [form, setForm] = useState(empty);
  const [windows, setWindows] = useState<string[]>([]);
  const set = (key: keyof typeof empty) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const add = async () => {
    const id = await act(supabase.rpc('add_training_person', {
      p_cohort: view.cohort.id, p_role: form.role, p_email: form.email, p_region: form.region, p_time_zone: form.zone, p_windows: windows,
    }));
    if (id) { setForm({ ...form, email: '' }); setWindows([]); }
  };
  return (
    <form className="bento-card p-6 space-y-4" onSubmit={(e) => { e.preventDefault(); void add(); }}>
      <h2 className="m-0 text-lg font-display font-bold text-dssg-blue">Add someone</h2>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="block text-sm font-bold text-dssg-blue">Role
          <select className={FIELD} value={form.role} onChange={set('role')}><option value="associate">Associate</option><option value="fellow">Fellow</option></select>
        </label>
        <label className="block text-sm font-bold text-dssg-blue">Email
          <input type="email" required className={FIELD} value={form.email} onChange={set('email')} />
          <span className="block text-xs font-normal text-slate-500 mt-1">Used to check their invite, then never shown again. Note who gets which number.</span>
        </label>
        <label className="block text-sm font-bold text-dssg-blue">Region
          <select className={FIELD} value={form.region} onChange={set('region')}>{REGIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
        </label>
        <label className="block text-sm font-bold text-dssg-blue">Time zone
          <select className={FIELD} value={form.zone} onChange={set('zone')}>{ZONES.map((z) => <option key={z}>{z}</option>)}</select>
        </label>
      </div>
      <WeekGrid value={windows} onChange={setWindows} />
      <button type="submit" disabled={busy || !form.email} className={PRIMARY}>Add to the cohort</button>
    </form>
  );
}

function People({ view, act, busy }: TabProps) {
  const [link, setLink] = useState<{ who: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [ending, setEnding] = useState<string | null>(null);
  const invite = async (p: Row) => {
    const token = await act(supabase.rpc('issue_training_invite', { p_enrollment: p.id }));
    if (token) { setLink({ who: nameOf(p), url: trainingInviteUrl(window.location.origin, token) }); setCopied(false); }
  };
  const status = (p: Row) =>
    p.status === 'removed' ? { label: 'Ended', className: 'bg-slate-50 text-slate-500 border-slate-200' }
      : p.completed ? { label: 'Completed', className: 'bg-emerald-50 text-emerald-700 border-emerald-100' }
      : p.status === 'active' ? { label: 'Joined', className: 'bg-emerald-50 text-emerald-700 border-emerald-100' }
      : p.invite === 'sent' ? { label: 'Invite made', className: 'bg-amber-50 text-amber-700 border-amber-100' }
      : p.invite === 'expired' ? { label: 'Invite expired', className: 'bg-amber-50 text-amber-700 border-amber-100' }
      : { label: 'Not invited', className: 'bg-slate-50 text-slate-500 border-slate-200' };
  return (
    <div className="space-y-6">
      {link && (
        <section className="bg-white border-2 border-dssg-blue rounded-2xl p-5 space-y-3" role="status">
          <h2 className="m-0 text-base font-bold text-dssg-blue">Invite for {link.who}</h2>
          <p className="m-0 text-sm text-slate-700">Send this link yourself. It is shown once, works once, and lasts 14 days. Making another replaces it.</p>
          <div className="flex flex-col sm:flex-row gap-3">
            <input readOnly aria-label="Invite link" value={link.url} onFocus={(e) => e.target.select()} className={FIELD} />
            <button type="button" className={PRIMARY} onClick={() => void navigator.clipboard.writeText(link.url).then(() => setCopied(true))}><span className="inline-flex items-center gap-2">{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? 'Copied' : 'Copy'}</span></button>
          </div>
        </section>
      )}
      <Panel title="Everyone in this cohort">
        {view.people.length === 0 ? <p className="m-0 text-sm text-slate-600">No one yet. Add Fellows first, then Associates.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500">{['Person', 'Region', 'Squad', 'Status', ''].map((h) => <th key={h} className="py-2 pr-3 font-bold">{h}</th>)}</tr></thead>
              <tbody>
                {view.people.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="py-3 pr-3 text-slate-900 whitespace-nowrap">{nameOf(p)}</td>
                    <td className="py-3 pr-3 capitalize">{p.region ?? '–'}</td>
                    <td className="py-3 pr-3 whitespace-nowrap">{view.squads.find((s) => s.id === p.squad_id)?.number ?? '–'}</td>
                    <td className="py-3 pr-3 whitespace-nowrap"><Badge {...status(p)} /></td>
                    <td className="py-2 text-right whitespace-nowrap space-x-2">
                      {p.status === 'pool' && (p.role === 'fellow' || p.squad_id) && <button type="button" disabled={busy} className={SMALL} onClick={() => void invite(p)}><Mail size={14} className="inline mr-1.5" aria-hidden="true" />{p.invite ? 'New invite' : 'Invite'}</button>}
                      {p.status !== 'removed' && (ending === p.id
                        ? <button type="button" disabled={busy} className={`${SMALL} text-red-700`} onClick={() => { setEnding(null); void act(supabase.rpc('remove_training_person', { p_enrollment: p.id })); }}>Yes, end access for good</button>
                        : <button type="button" className={SMALL} onClick={() => setEnding(p.id)}>End</button>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Note>An Associate can be invited once an approved match seats them.</Note>
      </Panel>
      <AddPerson view={view} act={act} busy={busy} />
    </div>
  );
}

function Squads({ view, act, busy }: TabProps) {
  const [left, setLeft] = useState<Proposal['unmatched']>([]);
  const byId = new Map(view.people.map((p) => [p.id, p]));
  const label = (id: string) => { const p = byId.get(id); return p ? nameOf(p) : 'Someone who left'; };
  const waiting = view.people.filter((p) => p.role === 'associate' && p.status !== 'removed' && !p.squad_id).length;
  const spare = view.people.filter((p) => p.role === 'fellow' && p.status === 'active' && !p.squad_id);
  const [none, setNone] = useState(false);

  const propose = async () => {
    const { groups, unmatched } = proposeSquads(view.people, view.cohort.squad_cap, new Date());
    setLeft(unmatched);
    setNone(groups.length === 0);
    if (groups.length > 0) await act(supabase.rpc('save_training_match', { p_cohort: view.cohort.id, p_proposal: groups as unknown as Json }));
  };
  const decide = (approve: boolean) => { if (approve) setLeft([]); return act(supabase.rpc('decide_training_match', { p_match: view.draft!.id, p_approve: approve })); };

  return (
    <div className="space-y-6">
      <section className="bento-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-lg font-display font-bold text-dssg-blue">{view.draft ? 'A match is waiting for you' : 'Match Associates to Fellows'}</h2>
            <p className="m-0 text-sm text-slate-600 mt-1">{waiting} {waiting === 1 ? 'Associate is' : 'Associates are'} waiting for a squad. Nobody is invited until you approve.</p>
          </div>
          <button type="button" disabled={busy || waiting === 0} className={view.draft ? SMALL : PRIMARY} onClick={() => void propose()}><Shuffle size={16} className="inline mr-2" aria-hidden="true" />{view.draft ? 'Match again' : 'Suggest squads'}</button>
        </div>
        {none && !view.draft && <p role="status" className="m-0 text-sm font-bold text-amber-700">No squads fit yet. The reasons are below.</p>}
        {view.draft && (
          <>
            <ul className="grid sm:grid-cols-2 gap-3">
              {view.draft.proposal.map((g) => {
                const fellow = byId.get(g.fellow);
                return (
                  <li key={g.fellow} className="t-card rounded-xl border border-slate-200 p-4">
                    <p className="m-0 font-display font-bold text-dssg-blue">{label(g.fellow)}</p>
                    <p className="m-0 text-xs text-slate-500">Everyone is free {fellow?.time_zone ? `${slotLabel(g.meets, fellow.time_zone, new Date())}, Fellow's time` : 'at one shared hour'}</p>
                    <p className="m-0 text-sm text-slate-700 mt-2">{g.associates.map(label).join(', ')}</p>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={busy} className={PRIMARY} onClick={() => void decide(true)}>Approve these squads</button>
              <button type="button" disabled={busy} className={SMALL} onClick={() => void decide(false)}>Discard</button>
            </div>
          </>
        )}
        {left.length > 0 && (
          <div>
            <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-amber-700"><AlertTriangle size={16} aria-hidden="true" /> Not placed ({left.length})</h3>
            <ul className="mt-2 space-y-1 text-sm text-slate-700">{left.map((u) => <li key={u.id}>{label(u.id)}: {u.reason}</li>)}</ul>
          </div>
        )}
      </section>
      <div className="grid sm:grid-cols-2 gap-4">
        {view.squads.map((s) => {
          const members = view.people.filter((p) => p.role === 'associate' && p.squad_id === s.id);
          const lead = s.fellow_id ? byId.get(s.fellow_id) : null;
          const shared = [lead, ...members].filter((p): p is Row => !!p).map((p) => freeSlots(p.windows, p.time_zone, new Date())).reduce<Set<number> | null>((a, b) => (a ? new Set([...a].filter((x) => b.has(x))) : b), null);
          return (
            <article key={s.id} className="bento-card p-5 space-y-3">
              <h2 className="m-0 text-base font-display font-bold text-dssg-blue">Squad {s.number}</h2>
              {lead ? <p className="m-0 text-sm text-slate-700">Led by {nameOf(lead)}</p> : (
                <div className="text-sm font-bold text-amber-700">Needs a Fellow
                  <PickAndSave label={`New Fellow for squad ${s.number}`} className={FIELD} disabled={busy} value="" placeholder={spare.length ? 'Pick a replacement' : 'No free Fellow has joined'} options={spare.map((f) => ({ id: f.id, label: nameOf(f) }))} onSave={(id) => act(supabase.rpc('reassign_training_squad', { p_squad: s.id, p_fellow: id }))} />
                </div>
              )}
              {shared && firstHour(shared) === null && <p className="m-0 text-xs font-bold text-amber-700">This squad has no shared hour now.</p>}
              <ul className="space-y-2">
                {members.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 text-sm text-slate-700">{nameOf(m)}
                    {view.squads.length > 1 && (
                      <PickAndSave label={`Move ${nameOf(m)}`} disabled={busy} value={s.id} options={view.squads.map((x) => ({ id: x.id, label: `Squad ${x.number}` }))} onSave={(id) => act(supabase.rpc('move_training_associate', { p_enrollment: m.id, p_squad: id }))} />
                    )}
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function FellowWork({ p, week, act, busy }: { p: Row; week: number; act: Act; busy: boolean }) {
  const [note, setNote] = useState('');
  const work = p.weeks[week - 1].work!;
  const send = (accept: boolean) => act(supabase.rpc('review_training_work', { p_enrollment: p.id, p_week: week, p_accept: accept, p_feedback: note }));
  return (
    <article className="t-card rounded-xl border border-slate-200 p-4 space-y-3">
      <h3 className="m-0 text-base font-bold text-dssg-blue">{nameOf(p)}</h3>
      <blockquote className="m-0 border-l-2 border-dssg-orange pl-4 text-sm text-slate-700 whitespace-pre-line">{work.body}</blockquote>
      <label className="block text-sm font-bold text-dssg-blue">Feedback<textarea rows={2} maxLength={600} className={FIELD} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div className="flex gap-3">
        <button type="button" disabled={busy} className={PRIMARY} onClick={() => void send(true)}>Accept</button>
        <button type="button" disabled={busy || !note.trim()} className={SMALL} onClick={() => void send(false)}>Ask for one change</button>
      </div>
    </article>
  );
}

function ThisWeek({ view, act, busy }: TabProps) {
  const open = view.cohort.open_week;
  const [week, setWeek] = useState(open);
  const [absent, setAbsent] = useState<string | null>(null);
  const kit = TRAINING_WEEKS[week - 1];
  const here = view.people.filter((p) => p.status === 'active');
  const fellows = view.people.filter((p) => p.role === 'fellow' && p.status !== 'removed');
  const associates = here.filter((p) => p.role === 'associate');
  const rec = (p: Row) => p.weeks[week - 1];
  const reviews = fellows.filter((p) => rec(p).work?.status === 'submitted');
  const mark = (p: Row, state: Attendance) => act(supabase.rpc('mark_training_workshop', { p_enrollment: p.id, p_week: week, p_state: state }));
  const missing = kit.quiz.filter((q) => !view.quiz_ready.includes(q.id));
  const stuck = here.filter((p) => rec(p).quiz.attempts > 0 && (rec(p).quiz.best ?? 0) < 3);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Switch label="Week" value={String(week)} onChange={(w) => setWeek(Number(w))} options={TRAINING_WEEKS.map((_, i) => ({ id: String(i + 1), label: `Week ${i + 1}` }))} />
        {week === open + 1 && <button type="button" disabled={busy} className={PRIMARY} onClick={() => void act(supabase.rpc('open_training_week', { p_cohort: view.cohort.id, p_week: week }))}>Open week {week} for everyone</button>}
        {week > open + 1 && <Note>Open week {open + 1} first.</Note>}
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Stat label="Fellows here" value={fellows.filter((p) => rec(p).workshop === 'present').length} of={fellows.length} />
        <Stat label="Sessions taught" value={fellows.filter((p) => rec(p).taught_at).length} of={fellows.length} />
        <Stat label="Work sent" value={associates.filter((p) => rec(p).work).length} of={associates.length} />
        <Stat label="Quiz taken" value={associates.filter((p) => rec(p).quiz.attempts > 0).length} of={associates.length} />
      </div>
      <Panel title={`Sunday workshop: ${kit.title}`}>
        <p className="m-0 text-sm text-slate-600">A Fellow can teach only once marked present. Marking someone absent ends their place and leaves their squad waiting for a new Fellow.</p>
        <ul className="space-y-2">
          {fellows.map((p) => {
            const state = rec(p).workshop;
            return (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-900">
                {nameOf(p)}
                {absent === p.id ? (
                  <span className="flex flex-wrap items-center gap-2"><span className="text-red-700">End {nameOf(p)}'s access now? This cannot be undone.</span>
                    <button type="button" disabled={busy} className={`${SMALL} text-red-700`} onClick={() => { setAbsent(null); void mark(p, 'absent'); }}>Yes, confirmed absent</button>
                    <button type="button" className={SMALL} onClick={() => setAbsent(null)}>Cancel</button>
                  </span>
                ) : (
                  <span className="flex gap-2">
                    {(['present', 'pending'] as const).map((s) => <button key={s} type="button" aria-pressed={state === s} disabled={busy || week > open} className={state === s ? 'px-4 py-2 min-h-11 rounded-xl text-xs font-bold capitalize bg-dssg-orange text-white' : `${SMALL} capitalize`} onClick={() => void mark(p, s)}>{s}</button>)}
                    <button type="button" disabled={busy || week > open} className={SMALL} onClick={() => setAbsent(p.id)}>Absent</button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {fellows.length === 0 && <p className="m-0 text-sm text-slate-600">No Fellows yet.</p>}
      </Panel>
      {reviews.length > 0 && <Panel title="Fellow work to review">{reviews.map((p) => <FellowWork key={`${p.id}-${week}`} p={p} week={week} act={act} busy={busy} />)}</Panel>}
      <Panel title="Quiz answers">
        <p className="m-0 text-sm text-slate-600">{missing.length ? `${missing.length} of 3 still need an answer. The quiz stays shut until then.` : 'All three are set. Pick again to change one.'} Answers are saved on the server and never shown.</p>
        {kit.quiz.map((q) => (
          <div key={q.id} className="text-sm font-bold text-dssg-blue">{q.question}
            <PickAndSave label={q.question} className={FIELD} disabled={busy} value="" placeholder={view.quiz_ready.includes(q.id) ? 'Answer saved' : 'Pick the right answer'} options={q.options.map((o, i) => ({ id: String(i), label: o }))} onSave={(i) => act(supabase.rpc('set_training_quiz_key', { p_question: q.id, p_answer: Number(i) }))} />
          </div>
        ))}
      </Panel>
      <Panel title="Quiz attempts">
        <p className="m-0 text-sm text-slate-600">Someone who has not yet got all three right on this week's quiz can have it reset, for example after using every attempt. Their work and session records stay.</p>
        {stuck.length === 0 && <p className="m-0 text-sm text-slate-600">Nobody is stuck on this quiz.</p>}
        {stuck.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-900">
            {nameOf(p)} · {rec(p).quiz.attempts} attempt{rec(p).quiz.attempts === 1 ? '' : 's'} used, best {rec(p).quiz.best ?? 0} of 3
            <button type="button" disabled={busy} className={SMALL} onClick={() => void act(supabase.rpc('reset_training_quiz', { p_enrollment: p.id, p_week: week }))}>Reset this quiz</button>
          </div>
        ))}
      </Panel>
    </div>
  );
}

function Requests({ view, act, busy }: TabProps) {
  return (
    <div className="space-y-6">
      <Panel title="Asking for help">
        {view.help.length === 0 && <p className="m-0 text-sm text-slate-600">No open requests.</p>}
        {view.help.map((h) => {
          const p = view.people.find((x) => x.id === h.enrollment_id);
          return (
            <article key={h.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div><p className="m-0 text-sm font-bold text-slate-900">{p ? nameOf(p) : 'Someone'}: {TOPIC[h.topic]}</p>{h.note && <p className="m-0 text-sm text-slate-600 mt-1">{h.note}</p>}</div>
              <button type="button" disabled={busy} className={SMALL} onClick={() => void act(supabase.rpc('resolve_training_help', { p_help: h.id }))}>Done</button>
            </article>
          );
        })}
      </Panel>
      <Panel title="Recent changes">
        <ul className="space-y-1 text-sm text-slate-700">
          {view.log.map((l, i) => <li key={i} className="flex justify-between gap-4"><span className="first-letter:uppercase">{l.action.replaceAll('_', ' ')}{l.detail && `: ${l.detail}`}</span><time className="text-xs text-slate-500 whitespace-nowrap" dateTime={l.at}>{new Date(l.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time></li>)}
        </ul>
      </Panel>
    </div>
  );
}

export default function TrainingAdmin() {
  const [view, setView] = useState<View | null | undefined>(undefined);
  const [cohort, setCohort] = useState<string | undefined>(undefined);
  const [tab, setTab] = useState<Tab>('people');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState('');

  const load = useCallback(async () => {
    const { data, error: failed } = await supabase.rpc('training_staff_view', cohort ? { p_cohort: cohort } : {});
    if (failed) setError(trainingError(failed, NOT_LOADED));
    else setView(data as unknown as View | null);
  }, [cohort]);
  useEffect(() => {
    void load();
  }, [load]);

  const act: Act = async (call) => {
    setBusy(true);
    setError('');
    const { data, error: failed } = await call;
    if (failed) setError(trainingError(failed));
    await load();
    setBusy(false);
    return failed ? null : data;
  };

  const alert = error && <p role="alert" className="text-sm font-bold text-red-600">{error}</p>;
  if (view === undefined) return error ? <div className="space-y-4">{alert}<button type="button" className={SMALL} onClick={() => void load()}>Try again</button></div> : <div className="min-h-40" aria-busy="true" />;
  const create = (
    <form className="bento-card p-6 space-y-4 max-w-2xl" onSubmit={(e) => { e.preventDefault(); void act(supabase.rpc('create_training_cohort', { p_label: label })).then((id) => { if (id) { setCohort(id); setLabel(''); } }); }}>
      <h2 className="m-0 text-lg font-display font-bold text-dssg-blue">Start a cohort</h2>
      <label className="block text-sm font-bold text-dssg-blue">Name<input className={FIELD} maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} /></label>
      <button type="submit" disabled={busy || !label.trim()} className={PRIMARY}>Create</button>
    </form>
  );
  if (!view) return <div className="lively training">{alert}{create}</div>;
  return (
    <div className="lively training space-y-6">
      <TouchFx blaze />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Switch label="Training admin" value={tab} onChange={setTab} options={[{ id: 'people', label: 'People' }, { id: 'squads', label: view.draft ? 'Squads (1 to approve)' : 'Squads' }, { id: 'week', label: `Week ${view.cohort.open_week}` }, { id: 'requests', label: `Requests (${view.help.length})` }]} />
        {view.cohorts.length > 1
          ? <select aria-label="Cohort" className={SELECT} value={view.cohort.id} onChange={(e) => setCohort(e.target.value)}>{view.cohorts.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
          : <span className="text-sm text-slate-600">{view.cohort.label}</span>}
      </div>
      {alert}
      {tab === 'people' && <><People view={view} act={act} busy={busy} />{create}</>}
      {tab === 'squads' && <Squads view={view} act={act} busy={busy} />}
      {tab === 'week' && <ThisWeek key={`${view.cohort.id}-${view.cohort.open_week}`} view={view} act={act} busy={busy} />}
      {tab === 'requests' && <Requests view={view} act={act} busy={busy} />}
    </div>
  );
}
