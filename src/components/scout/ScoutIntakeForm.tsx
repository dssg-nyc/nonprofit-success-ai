import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { ApiError, postJson } from '../../lib/api';
import { accessToken } from '../../lib/session';
import { scoutIntakeResponseSchema } from '../../schemas';
import { COMPENSATION_OPTIONS, DELIVERABLE_OPTIONS, ORG_TYPE_OPTIONS } from '../../types';
import type { Compensation, Deliverable, OrgType, ScoutIntakeRequest } from '../../types';
import { motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Compass } from 'lucide-react';

interface ScoutIntakeFormProps {
  /** Instructional banner shown above the form — used by the post-login, first-time gate. */
  introNote?: string;
  /** When provided, the "thanks" screen offers a button to continue past this form. */
  onSubmitted?: () => void;
}

const initialForm = {
  contact_name: '',
  contact_email: '',
  org_name: '',
  contact_title: '',
  website: '',
  org_type: '' as OrgType | '',
  project_requirements: '',
  deliverables: [] as Deliverable[],
  timeline: '',
  resources: '',
  stakeholders: '',
  impact: '',
  compensation: '' as Compensation | '',
  scale: '',
  ein: '',
};

type TextField = Exclude<keyof typeof initialForm, 'deliverables'>;

export default function ScoutIntakeForm({ introNote, onSubmitted }: ScoutIntakeFormProps) {
  const [form, setForm] = useState(initialForm);

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getUser().then(({ data }) => {
      const email = data.user?.email;
      if (cancelled || !email) return;
      setForm((prev) => (prev.contact_email ? prev : { ...prev, contact_email: email }));
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<{ message: string; requestId: string | null } | null>(null);

  const update = (field: TextField, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };
  const toggleDeliverable = (d: Deliverable) => {
    setForm(prev => ({
      ...prev,
      deliverables: prev.deliverables.includes(d) ? prev.deliverables.filter(x => x !== d) : [...prev.deliverables, d],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // A checkbox group has no native "pick at least one", and the radio group's
    // `required` is per input; both are checked here before anything is sent.
    if (form.deliverables.length === 0 || !form.compensation) {
      setError({
        message: form.deliverables.length === 0
          ? 'Please choose at least one deliverable you expect to need.'
          : 'Please answer whether you are able to compensate DSSG NYC volunteers.',
        requestId: null,
      });
      return;
    }
    setSubmitting(true);
    setError(null);

    // The whole form goes to the route, which routes it (model, or the deterministic
    // heuristic when the model fails — the intake then carries a flag for the reviewer)
    // and files it through `submit_scout_intake`. The browser never writes the row: the
    // review tier is derived in the database from the recorded run, so nothing a client
    // sends can pre-approve its own intake. How the intake was triaged is not the
    // applicant's concern — the submitted screen is the same either way.
    //
    // The route requires a bearer token so model quota is spent only by sessions Supabase
    // Auth has issued and rate-limited. A visitor has no account, so the form signs them
    // in anonymously first. With no token, or a failed route, nothing was filed and the
    // applicant is told so, rather than shown a thank-you for an application that does
    // not exist.
    // The EIN is optional and only a hint: the route looks the org up in the IRS registry
    // by name without it, and never files it as an answer — the record it matched carries
    // the EIN ProPublica confirmed. There is no mission question: the server reads it from
    // the website (#84).
    const intake: ScoutIntakeRequest = {
      ...form,
      org_type: form.org_type || undefined,
      compensation: form.compensation as Compensation,
      ein: form.ein.trim() || undefined,
    };

    try {
      const token = await accessToken(supabase.auth, { anonymous: true });
      if (!token) throw new ApiError('unauthorized', null);
      await postJson('/api/route-intake', intake, scoutIntakeResponseSchema, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSubmitted(true);
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'client_error';
      if (!(err instanceof ApiError)) console.error('scout intake: unexpected client error', err);
      // The request id is the handler's log key: quoting it in a report turns "it
      // failed" into the exact line in the function logs.
      setError({ message: submitErrorMessage(code), requestId: err instanceof ApiError ? err.requestId : null });
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-64px)] p-4 bg-slate-50">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg bg-white p-10 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200 text-center"
        >
          <div className="inline-flex items-center justify-center w-16 h-16 bg-emerald-50 rounded-2xl mb-6">
            <CheckCircle2 className="text-emerald-600" size={32} />
          </div>
          <h2 className="text-2xl font-display font-bold text-dssg-blue tracking-tight mb-3">
            Thanks for reaching out
          </h2>
          <p className="text-slate-500 text-sm font-medium leading-relaxed">
            We've received your application. A member of the DSSG NYC team will review it and follow up by email soon.
          </p>
          {onSubmitted && (
            <button
              onClick={onSubmitted}
              className="mt-8 w-full py-3.5 bg-dssg-blue text-white rounded-xl font-bold hover:bg-dssg-blue-light active:scale-[0.98] transition-all"
            >
              Continue to your dashboard
            </button>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-64px)] p-4 py-12 bg-slate-50">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl bg-white p-8 sm:p-10 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200"
      >
        {introNote && (
          <div className="mb-8 p-5 bg-blue-50 border border-blue-100 rounded-xl text-sm font-medium text-dssg-blue leading-relaxed">
            {introNote}
          </div>
        )}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-50 rounded-2xl mb-4">
            <Compass className="text-dssg-blue" size={28} />
          </div>
          <h2 className="text-3xl font-display font-bold text-dssg-blue tracking-tight">Apply to Work with DSSG NYC</h2>
          <p className="text-slate-500 mt-2 text-sm font-medium">
            Tell us about your organization and your project — takes about 10 minutes. We read your mission from your website, so there's no need to type it.
          </p>
          <p className="text-slate-500 mt-2 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            These are the same questions as DSSG's Google Form, "Request for Pro Bono Service". You only need to fill out one of them.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Contact name" htmlFor="contact_name">
            <input id="contact_name" required autoComplete="name" value={form.contact_name}
              onChange={e => update('contact_name', e.target.value)} className={inputClass} placeholder="e.g. Jane Doe" />
          </Field>

          <Field label="Contact email" htmlFor="contact_email">
            <input id="contact_email" type="email" required autoComplete="email" value={form.contact_email}
              onChange={e => update('contact_email', e.target.value)} className={inputClass} placeholder="name@organization.org" />
          </Field>

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="Organization" htmlFor="org_name">
              <input id="org_name" required autoComplete="organization" value={form.org_name}
                onChange={e => update('org_name', e.target.value)} className={inputClass} placeholder="e.g. Bronx Literacy Fund" />
            </Field>
            <Field label="Your title" htmlFor="contact_title">
              <input id="contact_title" required autoComplete="organization-title" value={form.contact_title}
                onChange={e => update('contact_title', e.target.value)} className={inputClass} placeholder="e.g. Executive Director" />
            </Field>
          </div>

          <Field label="Your organization's website" htmlFor="website" hint="We read your mission and what you do from this site.">
            <input id="website" required inputMode="url" autoComplete="url" value={form.website}
              onChange={e => update('website', e.target.value)} className={inputClass} placeholder="e.g. bronxliteracy.org" />
          </Field>

          <Field label="Type of organization (optional)" htmlFor="org_type">
            <select id="org_type" value={form.org_type} onChange={e => update('org_type', e.target.value)} className={inputClass}>
              <option value="">Choose one</option>
              {ORG_TYPE_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </Field>

          <Field
            label="Project requirements"
            htmlFor="project_requirements"
            hint="Define the project deliverables, what you need, who your target audience is, what your current IT or data challenges are, and how you envision DSSG NYC helping you. If you have several requests, list them in priority order."
          >
            <textarea id="project_requirements" required maxLength={2000} value={form.project_requirements}
              onChange={e => update('project_requirements', e.target.value)} className={`${inputClass} h-36 resize-y`} />
          </Field>

          <fieldset className="space-y-2">
            <legend className={labelClass}>What type of deliverable do you expect is needed? (choose all that apply)</legend>
            <div className="grid sm:grid-cols-2 gap-2">
              {DELIVERABLE_OPTIONS.map(opt => (
                <label key={opt} className={choiceClass}>
                  <input type="checkbox" checked={form.deliverables.includes(opt)} onChange={() => toggleDeliverable(opt)}
                    className="w-4 h-4 accent-dssg-blue" />
                  {opt}
                </label>
              ))}
            </div>
          </fieldset>

          <Field label="Expected timeline & delivery dates" htmlFor="timeline">
            <input id="timeline" required maxLength={500} value={form.timeline}
              onChange={e => update('timeline', e.target.value)} className={inputClass} placeholder="e.g. Start in March, live before our September cohort" />
          </Field>

          <Field label="References or resources to get started (optional)" htmlFor="resources"
            hint="e.g. datasets, links, images, websites, existing products">
            <textarea id="resources" maxLength={2000} value={form.resources}
              onChange={e => update('resources', e.target.value)} className={`${inputClass} h-24 resize-y`} />
          </Field>

          <Field label="Who else is involved in this project?" htmlFor="stakeholders"
            hint="Help us understand who we will work with and what their roles are.">
            <textarea id="stakeholders" required maxLength={2000} value={form.stakeholders}
              onChange={e => update('stakeholders', e.target.value)} className={`${inputClass} h-24 resize-y`} />
          </Field>

          <Field label="Who does this work impact?" htmlFor="impact"
            hint="Describe the communities this project will impact and any geographic boundaries (citywide, borough, council district, community district).">
            <textarea id="impact" required maxLength={2000} value={form.impact}
              onChange={e => update('impact', e.target.value)} className={`${inputClass} h-24 resize-y`} />
          </Field>

          <fieldset className="space-y-2">
            <legend className={labelClass}>
              Are you able to compensate DSSG NYC volunteers for their services if they are not able to finish the project given their time and resource constraints?
            </legend>
            <div className="grid gap-2">
              {COMPENSATION_OPTIONS.map(opt => (
                <label key={opt} className={choiceClass}>
                  <input type="radio" name="compensation" value={opt} checked={form.compensation === opt}
                    onChange={() => update('compensation', opt)} className="w-4 h-4 accent-dssg-blue" />
                  {opt}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="EIN (optional)" htmlFor="ein" hint="Helps us find your IRS record.">
              <input id="ein" value={form.ein} onChange={e => update('ein', e.target.value)} className={inputClass}
                inputMode="numeric" pattern="[0-9]{2}-?[0-9]{7}" title="Nine digits, with or without the dash — e.g. 13-1624100"
                placeholder="e.g. 13-1624100" />
            </Field>
            <Field label="People served per year (optional)" htmlFor="scale">
              <input id="scale" maxLength={500} value={form.scale} onChange={e => update('scale', e.target.value)}
                className={inputClass} placeholder="e.g. ~400 clients, staff of 18" />
            </Field>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 font-medium"
            >
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>
                {error.message}
                {error.requestId && (
                  <span className="block mt-1 text-xs font-normal text-red-500">Reference: {error.requestId}</span>
                )}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 bg-dssg-orange text-white rounded-xl font-bold shadow-lg shadow-orange-900/10 hover:bg-dssg-orange-light active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              'Submit Application'
            )}
          </button>
          <p className="text-xs text-slate-500 text-center">
            Any specific questions? Email{' '}
            <a href="mailto:dssgnyc@gmail.com" className="font-bold text-dssg-blue hover:underline">dssgnyc@gmail.com</a>
            {OFFICE_HOURS_URL && (
              <>
                {' '}or{' '}
                <a href={OFFICE_HOURS_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-dssg-blue hover:underline">
                  book a meeting
                </a>
              </>
            )}
            .
          </p>
        </form>
      </motion.div>
    </div>
  );
}

/** What the applicant reads when nothing was filed. The code is the route's `error` field. */
function submitErrorMessage(code: string): string {
  switch (code) {
    case 'model_budget_exceeded':
      return "You've submitted several applications in the last hour. Please wait a little while and try again.";
    case 'invalid_input':
    case 'invalid_intake':
      return 'Some answers could not be accepted — please check each field is filled in and not overly long, then resubmit.';
    case 'salesforce_unavailable':
      return "We couldn't save your application just now. Please try again in a few minutes, or email dssgnyc@gmail.com.";
    case 'unauthorized':
    case 'network_error':
      return "We couldn't reach the server. Please check your connection and try again.";
    default:
      return "Something went wrong and your application was not saved. Please try again, or email us if the problem continues.";
  }
}

const inputClass = 'w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-dssg-blue focus:border-transparent transition-all outline-none';
const labelClass = 'text-[10px] uppercase tracking-widest font-bold text-slate-500 ml-1';
const choiceClass = 'flex items-center gap-3 min-h-11 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 cursor-pointer has-[:checked]:border-dssg-blue has-[:checked]:bg-blue-50';

/** The office-hours booking link, when configured (public env; the Learning Hub uses it too). */
const OFFICE_HOURS_URL = (() => {
  const raw = import.meta.env.VITE_OFFICE_HOURS_BOOKING_URL;
  try {
    return raw && new URL(raw).protocol === 'https:' ? raw : null;
  } catch {
    return null;
  }
})();

function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className={labelClass}>{label}</label>
      {hint && <p className="text-xs text-slate-500 ml-1 leading-relaxed">{hint}</p>}
      {children}
    </div>
  );
}
