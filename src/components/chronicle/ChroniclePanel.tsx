import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { ApiError, requestChronicleDraft } from '../../lib/api';
import type { Tables } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';
import { ApprovalControl } from '../approvals/ApprovalControl';
import { APPROVAL_COLUMNS, provenanceLabel } from '../approvals/decision';
import type { ApprovalRow } from '../approvals/decision';
import { draftErrorMessage } from '../approvals/draftErrors';
import { bearerOptions } from '../authHeaders';

type Draft = Pick<
  Tables<'chronicle_drafts'>,
  'id' | 'readiness' | 'headline' | 'narrative' | 'outcomes' | 'success_factors' | 'failure_factors'
  | 'source_type' | 'model' | 'created_at'
>;
type Lesson = Pick<
  Tables<'lessons'>,
  'id' | 'outcome' | 'predicted_readiness' | 'prediction_correct' | 'success_factors' | 'failure_factors' | 'promoted_at'
>;

const DRAFT_COLUMNS =
  'id, readiness, headline, narrative, outcomes, success_factors, failure_factors, source_type, model, created_at';
const LESSON_COLUMNS =
  'id, outcome, predicted_readiness, prediction_correct, success_factors, failure_factors, promoted_at';

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

/**
 * Chronicle for staff: request an impact-story draft, read it, approve or reject it, and
 * promote the engagement's lesson candidate. A draft is labelled provisional until its
 * approval is approved; a draft from a thin record says so separately.
 */
export function ChroniclePanel({ engagementId, engagementIds }: {
  /** The stage row a new draft is requested for (the membership row once it exists). */
  engagementId: string;
  /** Every stage row of the business: the newest draft and the lesson across them are shown. */
  engagementIds: string[];
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [approval, setApproval] = useState<ApprovalRow | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const key = useRef<string | null>(null);
  const idsKey = engagementIds.join(',');

  const load = useCallback(async () => {
    const ids = idsKey.split(',').filter(Boolean);
    const [drafts, lessons] = await Promise.all([
      supabase.from('chronicle_drafts').select(DRAFT_COLUMNS).in('engagement_id', ids)
        .order('created_at', { ascending: false }).limit(1).maybeSingle(),
      supabase.from('lessons').select(LESSON_COLUMNS).in('engagement_id', ids)
        .order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (drafts.error || lessons.error) {
      console.error(`ChroniclePanel: load failed (${drafts.error?.code ?? lessons.error?.code})`);
      setError('Could not load the story or its lesson. They may exist. Reload to try again.');
    }
    setDraft(drafts.data ?? null);
    setLesson(lessons.data ?? null);
    if (drafts.data) {
      const { data: approvalRow, error: approvalError } = await supabase
        .from('approvals')
        .select(APPROVAL_COLUMNS)
        .eq('draft_id', drafts.data.id)
        .eq('entity_type', 'story')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (approvalError) {
        console.error(`ChroniclePanel: approval load failed (${approvalError.code})`);
        setError('Could not load the approval for this story.');
      }
      setApproval(approvalRow ?? null);
    } else {
      setApproval(null);
    }
    setLoading(false);
  }, [idsKey]);

  useEffect(() => { void load(); }, [load]);

  const request = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    key.current ??= crypto.randomUUID();
    try {
      const result = await requestChronicleDraft({ engagementId, idempotencyKey: key.current }, await bearerOptions());
      key.current = null;
      if (result.draftId === null) {
        setNotice('Nothing was drafted: the record is not ready for a story yet (the stage is not completed, or it has no plan and no recorded activity).');
      }
      await load();
    } catch (err) {
      const apiError = err instanceof ApiError ? err : new ApiError('client_error', null);
      if (apiError.status !== null) key.current = null;
      setError(draftErrorMessage(apiError, 'story'));
    } finally {
      setBusy(false);
    }
  };

  const promote = async () => {
    if (!lesson || promoting) return;
    setPromoting(true);
    setError(null);
    const { error: rpcError } = await supabase.rpc('promote_lesson', { p_lesson_id: lesson.id });
    if (rpcError) {
      console.error(`ChroniclePanel: promote_lesson failed (${rpcError.code})`);
      setError(
        rpcError.code === '42501'
          ? 'Lesson not promoted. Only DSSG staff of this organization can promote a lesson.'
          : `Lesson not promoted. The server refused the request (${rpcError.code}).`,
      );
    } else {
      await load();
    }
    setPromoting(false);
  };

  const approved = approval?.status === 'approved';
  const outcomes = draft ? strings(draft.outcomes) : [];

  return (
    <section className="bento-card p-6" aria-label="Impact story">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
          <BookOpen size={13} /> Chronicle · Impact story
        </h3>
        <button
          type="button"
          onClick={() => void request()}
          disabled={busy}
          className="px-4 py-2 bg-dssg-blue text-white rounded-lg text-[10px] font-bold uppercase tracking-widest disabled:opacity-50 hover:bg-blue-700 transition-all"
        >
          {busy ? 'Drafting…' : draft ? 'Request new draft' : 'Request draft'}
        </button>
      </div>
      {error && <p role="alert" className="mb-4 text-xs font-bold text-rose-600 leading-relaxed">{error}</p>}
      {notice && <p role="status" className="mb-4 text-xs font-medium text-amber-700 leading-relaxed">{notice}</p>}

      {loading ? (
        <p className="text-xs text-slate-400">Loading story…</p>
      ) : !draft ? (
        <p className="text-xs text-slate-500">No story has been drafted for this engagement.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-widest">
            {!approved && (
              <span className="px-2 py-1 rounded border bg-amber-50 text-amber-700 border-amber-200">Provisional</span>
            )}
            {draft.readiness === 'thin' && (
              <span className="px-2 py-1 rounded border bg-slate-50 text-slate-600 border-slate-200">Thin record</span>
            )}
            <span className="px-2 py-1 rounded border bg-slate-50 text-slate-600 border-slate-200">
              {provenanceLabel(draft.source_type, draft.model)}
            </span>
            <span className="text-slate-400">drafted {new Date(draft.created_at).toLocaleString()}</span>
          </div>
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-3">
            <p className="text-base font-display font-bold text-dssg-blue">{draft.headline}</p>
            <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{draft.narrative}</p>
            <FactorList title="Outcomes" items={outcomes} />
            <FactorList title="What helped" items={draft.success_factors} />
            <FactorList title="What got in the way" items={draft.failure_factors} />
          </div>
          <ApprovalControl approval={approval} subject="story" onResolved={setApproval} />
        </div>
      )}

      {lesson && (
        <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
          <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Lesson candidate</h4>
          <dl className="grid grid-cols-3 gap-3 text-xs">
            <div>
              <dt className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Outcome</dt>
              <dd className="font-bold text-slate-700">{lesson.outcome}</dd>
            </div>
            <div>
              <dt className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Scout predicted</dt>
              <dd className="font-bold text-slate-700">{lesson.predicted_readiness ?? 'No prediction on record'}</dd>
            </div>
            <div>
              <dt className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Prediction</dt>
              <dd className="font-bold text-slate-700">
                {lesson.prediction_correct === null ? 'Not comparable' : lesson.prediction_correct ? 'Correct' : 'Incorrect'}
              </dd>
            </div>
          </dl>
          <FactorList title="What helped" items={lesson.success_factors} />
          <FactorList title="What got in the way" items={lesson.failure_factors} />
          {lesson.promoted_at ? (
            <p className="text-xs font-bold text-emerald-600">
              Promoted {new Date(lesson.promoted_at).toLocaleString()}. Scout can now read this lesson.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Scout cannot read this lesson until staff promote it. Promotion is not undone from this screen.
              </p>
              <button
                type="button"
                onClick={() => void promote()}
                disabled={promoting}
                className="px-4 py-2 bg-white text-dssg-blue border border-blue-200 rounded-lg text-[10px] font-bold uppercase tracking-widest disabled:opacity-50 hover:bg-blue-50 transition-all"
              >
                {promoting ? 'Promoting…' : 'Promote lesson'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function FactorList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400 mb-1">{title}</p>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item} className="text-xs text-slate-600 leading-relaxed">{item}</li>
        ))}
      </ul>
    </div>
  );
}
