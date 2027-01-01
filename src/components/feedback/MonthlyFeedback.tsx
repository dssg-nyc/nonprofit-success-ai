import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { feedbackMonth, markShown, shownThisMonth, type FeedbackRole } from '../../lib/feedback';

/** Pages with a job of their own, where a popup would get in the way. */
const QUIET = ['/reset-password', '/join/', '/training/join', '/mission-preview'];

const FIELD = 'mt-1 w-full px-3 py-2 text-sm rounded-xl border border-slate-200';

/**
 * A short, skippable survey in a popup when someone opens the portal, at most once a month
 * (#108). Escape closes it without recording anything; "Skip this month" records a skip. It stays
 * hidden if anything about reading it fails, including a database without the table yet.
 */
export default function MonthlyFeedback({ uid, role, learner }: { uid: string; role: FeedbackRole; learner: boolean }) {
  const [state, setState] = useState<'hidden' | 'asking' | 'sending' | 'thanks'>('hidden');
  const [rating, setRating] = useState(0);
  const [working, setWorking] = useState('');
  const [improve, setImprove] = useState('');
  const [failed, setFailed] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { pathname } = useLocation();
  const quiet = QUIET.some((path) => pathname.startsWith(path));
  const open = state !== 'hidden' && !quiet;

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, [open]);

  useEffect(() => {
    if (quiet) return;
    let active = true;
    const month = feedbackMonth(new Date());
    if (shownThisMonth(uid, month)) return;
    const check = async () => {
      // A database without 0024 would refuse a learner's answer, so do not ask for one.
      if (learner && (await supabase.rpc('feedback_learners_ready')).error) return;
      // Filtered by user: staff can read everyone's rows.
      const { data, error } = await supabase
        .from('feedback_responses')
        .select('id')
        .eq('user_id', uid)
        .eq('month', month)
        .limit(1);
      if (!active || error || !data || data.length > 0) return;
      markShown(uid, month);
      setState('asking');
    };
    void check();
    return () => {
      active = false;
    };
  }, [uid, quiet, learner]);

  if (!open) return null;

  const skip = () => {
    setState('hidden');
    void supabase.from('feedback_responses').insert({ role, skipped: true }).then();
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rating) return;
    setState('sending');
    setFailed(false);
    const { error } = await supabase
      .from('feedback_responses')
      .insert({ role, rating, working: working.trim() || null, improve: improve.trim() || null });
    // 23505: already answered this month, on another device.
    if (error && error.code !== '23505') {
      setFailed(true);
      setState('asking');
      return;
    }
    setState('thanks');
  };

  return (
    <dialog
      ref={dialog}
      onClose={() => setState('hidden')}
      aria-label="Monthly feedback"
      className="bento-card m-auto w-[min(34rem,92vw)] max-h-[90vh] overflow-y-auto p-5 md:p-6 text-slate-700 backdrop:bg-[rgba(2,10,24,0.75)]"
    >
      {state === 'thanks' ? (
        <div className="flex items-center justify-between gap-4">
          <p role="status" className="text-sm font-bold text-dssg-blue">
            Thanks. Your feedback is saved.
          </p>
          <button type="button" onClick={() => setState('hidden')} className="text-xs font-bold text-slate-500 py-2">
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={send}>
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-base font-display font-bold text-dssg-blue">Quick monthly check-in</h2>
            <button type="button" onClick={skip} className="text-xs font-bold text-slate-500 py-1 whitespace-nowrap">
              Skip this month
            </button>
          </div>
          <fieldset className="mt-3">
            <legend className="text-sm text-slate-600">How is the portal working for you? 1 is poor, 5 is great.</legend>
            <div className="flex gap-2 mt-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <label
                  key={n}
                  className={`w-11 h-11 flex items-center justify-center rounded-xl border cursor-pointer font-bold focus-within:outline focus-within:outline-2 ${
                    rating === n ? 'bg-dssg-orange text-white border-transparent' : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
                  {n}
                </label>
              ))}
            </div>
          </fieldset>
          {rating > 0 && (
            <div className="mt-3 grid gap-3">
              <label className="text-xs font-bold text-slate-500">
                What is working? (optional)
                <textarea rows={3} maxLength={1000} value={working} onChange={(e) => setWorking(e.target.value)} className={FIELD} />
              </label>
              <label className="text-xs font-bold text-slate-500">
                What should we improve? (optional)
                <textarea rows={3} maxLength={1000} value={improve} onChange={(e) => setImprove(e.target.value)} className={FIELD} />
              </label>
            </div>
          )}
          {failed && (
            <p role="alert" className="text-sm font-bold text-red-600 mt-3">
              That did not send. Try again.
            </p>
          )}
          {rating > 0 && (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">Please leave out names and contact details.</p>
              <button
                type="submit"
                disabled={state === 'sending'}
                className="px-6 py-2.5 rounded-xl font-bold bg-dssg-orange text-white disabled:opacity-50"
              >
                Send feedback
              </button>
            </div>
          )}
        </form>
      )}
    </dialog>
  );
}
