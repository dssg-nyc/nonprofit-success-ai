import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, Sparkles } from 'lucide-react';
import { containsPersonalData, reviewDraft } from '@/agents/coach/review';
import { ApiError, postJson, withFallback } from '@/lib/api';
import { accessToken } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { COACH_TEXT_MAX, coachReviewResponseSchema } from '@/schemas/coach';
import type { CoachItem, CoachReview, CoachWarning } from '@/types';

const WARNING_TEXT: Record<CoachWarning, string> = {
  personal_data:
    'This looks like it contains an email address, phone number or ID number. It was not sent to the coach. Remove personal details before using this anywhere, including your AI tool.',
  unfilled_placeholders: 'There are still [bracketed] placeholders to fill in.',
  too_short: 'This is very short, so there is not much to review.',
};

const STATUS: Record<CoachItem['status'], { label: string; className: string; icon: typeof CheckCircle2 }> = {
  looks_ok: { label: 'Looks OK', className: 'text-emerald-700 bg-emerald-50 border-emerald-200', icon: CheckCircle2 },
  needs_attention: { label: 'Needs attention', className: 'text-amber-800 bg-amber-50 border-amber-200', icon: AlertTriangle },
  check_yourself: { label: 'Check yourself', className: 'text-slate-700 bg-slate-50 border-slate-200', icon: Eye },
};

type CoachResult = CoachReview & { source: 'model' | 'fallback' | 'local' };

/**
 * "Try it here" (#82, phase 3): paste an AI tool's answer and get it reviewed against the
 * lesson's checklist by `/api/coach-review`. Personal data never leaves the browser: the
 * local screen answers instead. Any API failure shows the local checklist review.
 */
export default function CoachPanel({ lessonTitle, checklist }: { lessonTitle: string; checklist: string[] }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CoachResult | null>(null);

  const review = async () => {
    const input = { lessonTitle, checklist, text: text.trim() };
    if (!input.text) return;
    setBusy(true);
    if (containsPersonalData(input.text)) {
      setResult({ ...reviewDraft(input), source: 'local' });
      setBusy(false);
      return;
    }
    const out = await withFallback<CoachResult>(
      async () => {
        const token = await accessToken(supabase.auth);
        if (!token) throw new ApiError('unauthorized', null);
        return postJson('/api/coach-review', input, coachReviewResponseSchema, {
          headers: { Authorization: `Bearer ${token}` },
        });
      },
      () => ({ ...reviewDraft(input), source: 'local' as const }),
    );
    setResult(out.data);
    setBusy(false);
  };

  return (
    <div className="border-t border-slate-100 pt-4 space-y-3">
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <Sparkles size={16} className="text-dssg-orange" aria-hidden="true" /> Try it here: check your AI's answer
      </h3>
      <label className="block text-sm text-slate-600">
        Paste the answer your AI tool gave you. Leave out names, emails, phone numbers and anything about a real client,
        donor or volunteer.
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setResult(null);
          }}
          maxLength={COACH_TEXT_MAX}
          rows={6}
          className="mt-2 w-full rounded-xl border-2 border-slate-200 p-3 text-sm text-slate-800"
        />
      </label>
      <button
        type="button"
        onClick={() => void review()}
        disabled={busy || !text.trim()}
        className="inline-flex items-center gap-2 py-2.5 px-4 min-h-11 rounded-xl bg-dssg-blue text-white text-sm font-bold hover:bg-dssg-blue-light disabled:opacity-50"
      >
        {busy ? 'Reviewing…' : 'Review against the checklist'}
      </button>

      {result && (
        <div className="space-y-3" aria-live="polite">
          {result.warnings.map((w) => (
            <p key={w} role="alert" className="flex gap-2 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden="true" /> {WARNING_TEXT[w]}
            </p>
          ))}
          <ul className="space-y-2">
            {result.items.map((item) => {
              const s = STATUS[item.status];
              const Icon = s.icon;
              return (
                <li key={item.check} className="border border-slate-200 rounded-xl p-3 space-y-1">
                  <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full border ${s.className}`}>
                    <Icon size={12} aria-hidden="true" /> {s.label}
                  </span>
                  <p className="text-sm font-medium text-slate-900">{item.check}</p>
                  <p className="text-sm text-slate-600">{item.note}</p>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-slate-500">
            {result.source === 'model'
              ? 'AI feedback is a second pair of eyes, not a final check. You decide what goes out.'
              : 'Go through each item yourself before you use the answer.'}
          </p>
        </div>
      )}
    </div>
  );
}
