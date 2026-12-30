import { useRef, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { ApiError, transitionEngagement } from '../../lib/api';
import type { EngagementStage } from '../../types';
import { bearerOptions } from '../authHeaders';
import { STAGE_LABEL, transitionErrorMessage, transitionTargets } from './transition';

/**
 * The staff control that moves a business to a stage through
 * `POST /api/engagement-transition`. The browser never writes `engagements`; every rule is
 * `transition_engagement()`'s, and a refusal is shown with the guard's name as sent.
 *
 * One idempotency key per attempted move: it is kept across a network failure, so a retry
 * of a request that did land replays the result and cannot move the stage twice, and it is
 * replaced once the server has answered or the form changes.
 */
export function StageTransition({
  businessId,
  currentStage,
  onTransitioned,
}: {
  businessId: string;
  currentStage: EngagementStage | null;
  onTransitioned: (toStage: EngagementStage) => void;
}) {
  const targets = transitionTargets(currentStage);
  const [choice, setChoice] = useState<EngagementStage | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const key = useRef<string | null>(null);

  // The selected target, or the first offered one when the selection is no longer offered
  // (the stage moved under this control).
  const target = targets.find((t) => t.stage === choice) ?? targets[0] ?? null;
  const reasonMissing = target?.reasonRequired === true && reason.trim().length === 0;

  const submit = async () => {
    if (!target || busy || reasonMissing) return;
    setBusy(true);
    setError(null);
    setDone(null);
    key.current ??= crypto.randomUUID();
    try {
      const trimmed = reason.trim();
      const result = await transitionEngagement(
        {
          businessId,
          toStage: target.stage,
          idempotencyKey: key.current,
          ...(trimmed.length > 0 ? { reason: trimmed } : {}),
        },
        await bearerOptions(),
      );
      key.current = null;
      setReason('');
      setChoice(null);
      setDone(`Moved to ${STAGE_LABEL[result.toStage]}.`);
      onTransitioned(result.toStage);
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError('client_error', null);
      // Keep the key only when no answer arrived: the request may have landed.
      if (apiError.status !== null) key.current = null;
      setError(transitionErrorMessage(apiError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bento-card p-6" aria-label="Stage transition">
      <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-4 flex items-center gap-2">
        <ArrowRightLeft size={13} /> Stage transition
      </h3>
      <p className="text-xs text-slate-500 mb-4">
        Current stage: <span className="font-bold text-slate-700">{currentStage ? STAGE_LABEL[currentStage] : 'None yet'}</span>
      </p>
      {targets.length === 0 ? (
        <p className="text-xs text-slate-500">Membership is the final stage. There is no further stage to move to.</p>
      ) : (
        <div className="space-y-3">
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Move to</span>
            <select
              value={target?.stage ?? ''}
              onChange={(e) => { setChoice(e.target.value as EngagementStage); key.current = null; setError(null); }}
              className="mt-1 w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-blue-100"
            >
              {targets.map((t) => (
                <option key={t.stage} value={t.stage}>
                  {t.kind === 'reversal' ? `Back to ${STAGE_LABEL[t.stage]}` : STAGE_LABEL[t.stage]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Reason {target?.reasonRequired ? '(required)' : '(optional)'}
            </span>
            <textarea
              value={reason}
              onChange={(e) => { setReason(e.target.value); key.current = null; }}
              maxLength={2000}
              placeholder={
                target?.stage === 'budget_check'
                  ? 'Attest that the contract is signed, and where it is filed'
                  : 'Kept on the transition record'
              }
              className="mt-1 w-full h-16 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-100 resize-none"
            />
          </label>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy || reasonMissing}
            className="w-full py-2 bg-dssg-blue text-white rounded-lg text-[10px] font-bold uppercase tracking-widest disabled:opacity-50 hover:bg-blue-700 transition-all"
          >
            {busy ? 'Moving…' : target?.kind === 'reversal' ? 'Move back' : 'Move stage'}
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-xs font-bold text-rose-600 leading-relaxed">{error}</p>}
      {done && <p role="status" className="mt-3 text-xs font-bold text-emerald-600">{done}</p>}
    </section>
  );
}
