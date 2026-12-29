import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { setLoginNotice } from '../../lib/loginIntent';
import { supabase } from '../../lib/supabase';
import { clearTrainingInvite, pendingTrainingInvite, rememberTrainingInvite, tokenFromHash } from '../../lib/trainingInvite';
import { trainingError } from '../../lib/trainingState';
import '../mission/mission.css';

/** Where a training invite lands. It holds the invite across sign-in, then claims it once. */
export default function JoinTraining({ uid, ended = false }: { uid: string | null; ended?: boolean }) {
  const { hash } = useLocation();
  // Follows the address bar: opening a second link in the same tab changes only the hash.
  const token = useMemo(() => tokenFromHash(hash) ?? pendingTrainingInvite(), [hash]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!uid || !token || ended) return undefined;
    let active = true;
    setError('');
    void supabase.rpc('claim_training_invite', { p_token: token }).then(({ error: failed }) => {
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
  }, [uid, token, ended]);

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
