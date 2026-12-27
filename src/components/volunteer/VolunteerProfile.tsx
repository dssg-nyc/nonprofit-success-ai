import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { QUESTIONS, WEB_TO_LEAD, profileError, type Answers } from '../../lib/volunteerProfile';
import Recaptcha from './Recaptcha';

const FIELD = 'mt-1 w-full px-4 py-3 text-sm rounded-xl border border-slate-200';

/**
 * Asked of a volunteer who joined a team by invite (#108), until it has been sent once.
 * Answers go to DSSG's Salesforce as a volunteer Lead and are not kept by the portal.
 */
export default function VolunteerProfile({ joined }: { joined: boolean }) {
  const [needed, setNeeded] = useState(false);
  const [done, setDone] = useState(false);
  const [answers, setAnswers] = useState<Answers>({});
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [round, setRound] = useState(0);
  const captcha = useRef('');
  const [started] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      const meta = data.user?.user_metadata ?? {};
      if (!active || meta.volunteer_lead_sent_at || !(joined || meta.joined_by_invite)) return;
      setNeeded(true);
      setAnswers((a) => ({ name: (meta.full_name as string | undefined) ?? '', ...a }));
    });
    return () => {
      active = false;
    };
  }, [joined]);

  if (!needed) return null;

  const set = (id: string, value: string | string[] | boolean) => {
    setAnswers((a) => ({ ...a, [id]: value }));
    setError('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = profileError(answers) ?? (captcha.current ? null : 'Check the "I\'m not a robot" box before sending.');
    if (problem) {
      setError(problem);
      return;
    }
    setSending(true);
    setError('');
    try {
      const { data } = await supabase.auth.getSession();
      const reply = await fetch('/api/volunteer-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ answers, captcha: { response: captcha.current, timestamp: started } }),
      });
      if (!reply.ok) throw new Error(String(reply.status));
      setDone(true);
      await supabase.auth.updateUser({ data: { volunteer_lead_sent_at: new Date().toISOString() } });
    } catch {
      // A reCAPTCHA answer works once, so draw a fresh box for the retry.
      captcha.current = '';
      setRound((n) => n + 1);
      setError('That did not send. Check the box again and retry.');
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <section className="bento-card p-6 md:p-8">
        <p role="status" className="text-sm font-bold text-dssg-blue">
          Thanks. Your volunteer profile was sent.
        </p>
      </section>
    );
  }

  return (
    <section aria-labelledby="profile-heading" className="bento-card p-6 md:p-8">
      <h2 id="profile-heading" className="text-lg font-display font-bold text-dssg-blue">
        Finish your volunteer profile
      </h2>
      <p className="text-sm text-slate-600 mt-2">
        The same questions as our volunteer sign-up. Your answers and account email are saved in DSSG's
        Salesforce so we can match you with projects.
      </p>
      <form onSubmit={submit} noValidate className="mt-5 space-y-5">
        {QUESTIONS.map((q) => {
          const label = `${q.title}${q.optional ? ' (optional)' : ''}`;
          if (q.options) {
            const multi = q.type === 'checkbox';
            const picked = answers[q.id];
            return (
              <fieldset key={q.id}>
                <legend className="text-sm font-bold text-slate-700">{label}</legend>
                <div className="flex flex-wrap gap-2 mt-2">
                  {q.options.map((option) => {
                    const on = multi ? Array.isArray(picked) && picked.includes(option) : picked === option;
                    return (
                      <label key={option} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-sm text-slate-700 cursor-pointer">
                        <input
                          type={multi ? 'checkbox' : 'radio'}
                          name={q.id}
                          checked={on}
                          onChange={(e) => {
                            if (!multi) return set(q.id, option);
                            const list = Array.isArray(picked) ? picked : [];
                            set(q.id, e.target.checked ? [...list, option] : list.filter((v) => v !== option));
                          }}
                        />
                        {option}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          }
          const props = {
            maxLength: q.max,
            value: String(answers[q.id] ?? ''),
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(q.id, e.target.value),
            className: FIELD,
          };
          return (
            <label key={q.id} className="block text-sm font-bold text-slate-700">
              {label}
              {q.type === 'textarea' ? <textarea rows={3} {...props} /> : <input type="text" {...props} />}
            </label>
          );
        })}
        <div className="space-y-2 text-sm text-slate-700">
          {(
            [
              ['conduct', 'I reviewed the code of conduct and understand the ethical standards. (required)'],
              ['contactConsent', 'You may email me about volunteering and projects I signed up for. (required)'],
              ['newsletter', 'Send me the weekly newsletter on jobs, grants and volunteer projects, from our Substack. (optional)'],
            ] as const
          ).map(([id, label]) => (
            <label key={id} className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" className="mt-1" checked={answers[id] === true} onChange={(e) => set(id, e.target.checked)} />
              <span>{label}</span>
            </label>
          ))}
          <p className="text-xs">
            Read the{' '}
            <a href="https://github.com/dssg/hitchhikers-guide/blob/master/sources/dssg-manual/conduct-culture-and-communications/README.md" target="_blank" rel="noopener noreferrer">
              conduct policy
            </a>{' '}
            and{' '}
            <a href="https://dssgfellowship.org/2015/09/18/an-ethical-checklist-for-data-science/" target="_blank" rel="noopener noreferrer">
              ethical standards
            </a>
            .
          </p>
        </div>
        <Recaptcha key={round} siteKey={WEB_TO_LEAD.recaptchaSiteKey} onAnswer={(r) => { captcha.current = r; setError(''); }} />
        {error && (
          <p role="alert" className="text-sm font-bold text-red-600">
            {error}
          </p>
        )}
        <button type="submit" disabled={sending} className="px-8 py-3 rounded-xl font-bold bg-dssg-orange text-white disabled:opacity-50">
          Send my profile
        </button>
      </form>
    </section>
  );
}
