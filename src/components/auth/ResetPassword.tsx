import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { supabase, updatePassword } from '../../lib/supabase';
import AuthBrand from './AuthBrand';

const MIN_LENGTH = 8;

/**
 * Landing page for the emailed reset link. Supabase turns the link into a recovery session
 * (detectSessionInUrl), so this page only needs a session to exist and then sets the password.
 */
export default function ResetPassword() {
  const navigate = useNavigate();
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setHasSession(Boolean(data.session));
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && (event === 'PASSWORD_RECOVERY' || session)) setHasSession(true);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < MIN_LENGTH) {
      setError(`Use at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await updatePassword(password);
      setDone(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update the password.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-base focus:ring-2 focus:ring-dssg-blue focus:border-transparent transition-all outline-none';

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-64px)] p-4 bg-slate-50 auth-split">
      <AuthBrand />
      <div className="auth-card w-full max-w-md bg-white p-6 sm:p-8 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200">
        <h2 className="text-2xl sm:text-3xl font-display font-bold text-dssg-blue tracking-tight text-center mb-6">
          Set a new password
        </h2>

        {hasSession === null && (
          <div className="flex justify-center py-6">
            <div className="w-8 h-8 border-4 border-slate-200 border-t-dssg-blue rounded-full animate-spin" />
          </div>
        )}

        {hasSession === false && (
          <div className="space-y-4 text-center">
            <p className="text-sm text-slate-600">
              This reset link is invalid or has expired. Request a new one from the sign-in page.
            </p>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full py-3 bg-dssg-orange text-white rounded-xl font-bold"
            >
              Back to sign in
            </button>
          </div>
        )}

        {hasSession && done && (
          <div className="space-y-4 text-center">
            <p role="status" className="text-sm text-slate-600">
              Your password is updated.
            </p>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="w-full py-3 bg-dssg-orange text-white rounded-xl font-bold"
            >
              Continue to your dashboard
            </button>
          </div>
        )}

        {hasSession && !done && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {[
              { id: 'new-password', label: 'New password', value: password, set: setPassword },
              { id: 'confirm-password', label: 'Confirm password', value: confirm, set: setConfirm },
            ].map((f) => (
              <div key={f.id} className="space-y-1">
                <label htmlFor={f.id} className="text-[10px] uppercase tracking-widest font-bold text-slate-400 ml-1">
                  {f.label}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    id={f.id}
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={MIN_LENGTH}
                    value={f.value}
                    onChange={(e) => f.set(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            ))}
            {error && (
              <div role="alert" className="text-red-600 text-xs font-bold bg-red-50 p-4 rounded-xl border border-red-100">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-dssg-orange text-white rounded-xl font-bold disabled:opacity-50"
            >
              {loading ? 'Saving…' : 'Update password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
