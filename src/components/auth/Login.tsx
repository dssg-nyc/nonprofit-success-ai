import React, { useState } from 'react';
import { supabase, signInWithGoogle, requestPasswordReset } from '../../lib/supabase';
import {
  clearLoginIntent,
  hasPasswordSignIn,
  takeLoginNotice,
  volunteersEnabled,
  writeLoginIntent,
  type LoginIntent,
} from '../../lib/loginIntent';
import { pendingInvite } from '../../lib/volunteerInvite';
import { motion } from 'motion/react';
import { Mail, Lock } from 'lucide-react';
import { GoogleLogo } from './GoogleLogo';
import AuthBrand from './AuthBrand';

const TABS: { id: LoginIntent; label: string }[] = [
  { id: 'nonprofit', label: 'For Nonprofits' },
  { id: 'diplomat', label: 'For Data Diplomats' },
  ...(volunteersEnabled() ? [{ id: 'volunteer' as const, label: 'Volunteers' }] : []),
];

export default function Login() {
  // Someone who opened a friend's invite link starts on the Volunteers tab.
  const [invited] = useState(() => volunteersEnabled() && pendingInvite() !== null);
  // A sign-in refused by App.tsx (for example, a non-team account on the Data Diplomats tab).
  const [refused] = useState(takeLoginNotice);
  const [tab, setTab] = useState<LoginIntent>(refused?.tab ?? (invited ? 'volunteer' : 'nonprofit'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  // Non-error outcomes: "check your email" after sign-up or a reset request.
  const [info, setInfo] = useState('');
  const [error, setError] = useState(refused?.message ?? '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    try {
      if (isResetting) {
        await requestPasswordReset(email);
        // Same message whether or not the address has an account, so this can't probe for one.
        setInfo('If an account exists for that email, a reset link is on its way. Check your inbox.');
        return;
      }

      // No profile write here. The public.users row is created by the on_auth_user_created
      // trigger (0001_core.sql), so it cannot be skipped by a signup path that forgets it.
      // Written before the call: App.tsx reads it as soon as the session arrives, to pick the home.
      writeLoginIntent(tab);

      if (isRegistering) {
        const { data, error: authError } = await supabase.auth.signUp({ email, password });
        if (authError) throw authError;
        // With email confirmation on, sign-up returns no session and the auth listener
        // never fires, so say what happens next instead of leaving the button idle.
        if (!data.session) {
          clearLoginIntent();
          setInfo('Check your email to confirm your account, then sign in.');
          setIsRegistering(false);
        }
        return;
      }

      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
    } catch (err: unknown) {
      clearLoginIntent();
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  // Redirects to Google. The account is whichever one the person picks in Google's chooser.
  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle(tab);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      setLoading(false);
    }
  };

  const isDiplomat = tab === 'diplomat';
  const hasForm = hasPasswordSignIn(tab);

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-64px)] p-4 bg-slate-50 auth-split">
      <AuthBrand />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="auth-card w-full max-w-md bg-white p-8 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-200"
      >
        <div className="text-center mb-6">
          <h2 className="text-3xl font-display font-bold text-dssg-blue tracking-tight">
            {hasForm && isResetting
              ? 'Reset Password'
              : hasForm && isRegistering
                ? 'Join the Mission'
                : tab === 'volunteer'
                  ? 'Volunteer Portal'
                  : 'Partner Portal'}
          </h2>
          <p className="text-slate-500 mt-2 text-xs font-medium">
            DSSG NYC's Success Portal for {TABS.length > 2 ? 'Partner Orgs, Project Managers and Volunteers' : 'Partner Org and Project Managers'}
          </p>
        </div>

        <div role="tablist" aria-label="Who is signing in" className={`grid ${TABS.length > 2 ? 'grid-cols-3' : 'grid-cols-2'} gap-1 p-1 mb-6 bg-slate-100 rounded-xl`}>
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`login-tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls="login-panel"
              onClick={() => {
                setTab(item.id);
                setError('');
              }}
              className={`py-2.5 px-3 rounded-lg text-sm font-bold transition-all ${
                tab === item.id
                  ? 'bg-white text-dssg-blue shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div id="login-panel" role="tabpanel" aria-labelledby={`login-tab-${tab}`} className="space-y-4">
          {tab === 'volunteer' ? (
            <p className="text-sm text-slate-600 leading-relaxed">
              {invited
                ? 'A friend invited you to hack with them. Sign in or create an account to join their team.'
                : 'For tech volunteers. Sign in with Google or your email to see the 48-hour sprint and your assignment.'}
            </p>
          ) : isDiplomat ? (
            <p className="text-sm text-slate-600 leading-relaxed">
              For DSSG and Data Diplomats team members. Sign in with your @datadiplomats.org Google
              account. Other email domains are turned away, and DSSG grants team access.
            </p>
          ) : (
            <p className="text-sm text-slate-600 leading-relaxed">
              For partner organizations. Sign in to track your engagement, or{' '}
              <a href="https://www.nyc-dssg.org/apply" className="font-bold underline">
                apply for the in-kind tech grant
              </a>
              .
            </p>
          )}

          <button
            onClick={handleGoogleLogin}
            type="button"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-white border-2 border-slate-200 hover:border-slate-300 rounded-xl font-bold text-slate-700 hover:bg-slate-50 active:scale-[0.99] transition-all flex items-center justify-center gap-3 shadow-sm group disabled:opacity-50"
          >
            <GoogleLogo className="w-5 h-5 group-hover:scale-105 transition-transform" />
            <span>{isDiplomat ? 'Sign in with Google' : 'Continue with Google'}</span>
          </button>

          {hasForm && (
            <>
              <div className="relative py-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-100"></div>
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-4 text-[10px] font-bold uppercase tracking-widest text-slate-300">Account Credentials</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-widest font-bold text-slate-400 ml-1">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-dssg-blue focus:border-transparent transition-all outline-none"
                      placeholder="name@business.com"
                    />
                  </div>
                </div>

                {!isResetting && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="text-[10px] uppercase tracking-widest font-bold text-slate-400 ml-1">Password</label>
                    {!isRegistering && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsResetting(true);
                          setError('');
                          setInfo('');
                        }}
                        className="text-[11px] font-bold text-slate-400 hover:text-blue-600 py-1"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input
                      id="login-password"
                      type="password"
                      autoComplete={isRegistering ? 'new-password' : 'current-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-dssg-blue focus:border-transparent transition-all outline-none"
                      placeholder="••••••••"
                    />
                  </div>
                </div>
                )}

                {info && (
                  <div role="status" className="text-emerald-700 text-[11px] font-bold bg-emerald-50 p-4 rounded-xl border border-emerald-100 leading-relaxed">
                    {info}
                  </div>
                )}

                {error && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-red-600 text-[11px] font-bold bg-red-50 p-4 rounded-xl border border-red-100 leading-relaxed"
                  >
                    {error}
                  </motion.div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-dssg-orange text-white rounded-xl font-bold shadow-lg shadow-orange-900/10 hover:bg-dssg-orange-light active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    isResetting ? 'Send Reset Link' : isRegistering ? 'Create Account' : 'Sign In'
                  )}
                </button>
              </form>
            </>
          )}

          {!hasForm && error && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-red-600 text-[11px] font-bold bg-red-50 p-4 rounded-xl border border-red-100 leading-relaxed"
            >
              {error}
            </motion.div>
          )}
        </div>

        {hasForm && (
          <div className="mt-8 pt-6 border-t border-slate-100 text-center">
            <button
              onClick={() => {
                if (isResetting) setIsResetting(false);
                else setIsRegistering(!isRegistering);
                setError('');
                setInfo('');
              }}
              type="button"
              className="text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-blue-600 transition-colors py-2"
            >
              {isResetting || isRegistering ? 'Already have an account? Login' : "Request New Account Access"}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
