import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { setLoginNotice } from '../../lib/loginIntent';
import { supabase } from '../../lib/supabase';
import { clearTrainingInvite, pendingTrainingInvite, rememberTrainingInvite, tokenFromHash } from '../../lib/trainingInvite';
import { TRAINING_NOTICE_VERSION } from '../../lib/trainingNotice';
import { trainingError } from '../../lib/trainingState';
import TrainingNotice from './TrainingNotice';
import { PRIMARY } from './ui';
import '../mission/mission.css';

/** Where a training invite lands. It holds the invite across sign-in, shows the
 * consent notice, and claims the invite only once they agree. */
export default function JoinTraining({ uid, ended = false }: { uid: string | null; ended?: boolean }) {
  const { hash } = useLocation();
  // Follows the address bar: opening a second link in the same tab changes only the hash.
  const token = useMemo(() => tokenFromHash(hash) ?? pendingTrainingInvite(), [hash]);
  const [error, setError] = useState('');
  const [ticked, setTicked] = useState(false);
  // The invite they agreed for. A different link, or account, asks again.
  const [agreed, setAgreed] = useState('');
  const asking = `${uid} ${token}`;
  const joining = agreed === asking;

  useEffect(() => {
    if (!uid || !token || ended || !joining) return undefined;
    let active = true;
    setError('');
    void supabase.rpc('claim_training_invite', { p_token: token, p_notice_version: TRAINING_NOTICE_VERSION }).then(({ error: failed }) => {
      if (!active) return;
      // Kept only when trying again could work: the email still needs confirming, or no connection.
      if (!failed || (failed.code === 'P0001' && failed.message !== 'email_not_confirmed')) clearTrainingInvite();
      if (failed) setError(trainingError(failed));
      // A full load, so App and the header pick up the new role.
      else window.location.replace('/training');
    });
    return () => {
      active = false;
    };
  }, [uid, token, ended, joining]);

  if (ended) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <section className="mission">
          <p className="mission-label">Training</p>
          <h1 className="mission-title">Your place in this cohort has ended</h1>
          <p className="m-0">Your finished work is kept. If this is a surprise, contact staff.</p>
        </section>
      </div>
    );
  }
  if (token && !uid) {
    rememberTrainingInvite(token);
    setLoginNotice('You have a training invite. Sign in or create an account with the email it was sent to.');
    return <Navigate to="/login" replace />;
  }
  if (token && !joining) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <section className="bento-card p-6 md:p-8 space-y-5">
          <p className="m-0 text-xs font-bold text-dssg-orange uppercase">Training invite</p>
          <h1 className="m-0 text-2xl font-display font-bold text-dssg-blue">Before you join Training</h1>
          <TrainingNotice />
          <label className="flex gap-3 items-start rounded-xl border-2 border-slate-200 p-4 text-sm text-slate-900">
            <input type="checkbox" className="mt-1" checked={ticked} onChange={(e) => setTicked(e.target.checked)} />
            I have read this and agree that DSSG NYC may keep and use my information as described.
          </label>
          <button type="button" disabled={!ticked} className={PRIMARY} onClick={() => setAgreed(asking)}>Agree and join</button>
          <p className="m-0 text-xs text-slate-500">Not ready? Close this page and you will not be joined. To set up your invite, staff already entered your email (stored scrambled), region and meeting times. Email dssgnyc@gmail.com to have that removed.</p>
        </section>
      </div>
    );
  }
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <section className="mission" role="status">
        <div className="mission-radar" aria-hidden="true" />
        <p className="mission-label">Training invite</p>
        <h1 className="mission-title">{!token ? 'This link is incomplete' : error ? 'You are not in yet' : 'Opening your workspace'}</h1>
        <p className="m-0">{!token ? 'Open the full link from your invite, or ask staff for a new one.' : error || 'One moment.'}</p>
      </section>
    </div>
  );
}
