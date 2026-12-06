import { useEffect, useState, type ReactNode } from 'react';
import { fetchOnboarded, markOnboarded, type AppUser } from '../../lib/supabase';
import NonprofitValidationGate from './NonprofitValidationGate';

// Before 0008_onboarding the flag lived only in this browser. Moved onto the account once,
// so a client who already finished is not sent back through the intake.
const legacyKey = (uid: string) => `dssg_intake_gate_cleared_${uid}`;

interface FirstTimeIntakeGateProps {
  user?: AppUser | null;
  children: ReactNode;
}

/**
 * Shows the 501(c)(3) organization intake the first time a client signs in, and the
 * client's own pages after that. "Finished" is read from the account (users.onboarded_at),
 * so signing in again, on any device, picks up where the client left off.
 */
export default function FirstTimeIntakeGate({ user, children }: FirstTimeIntakeGateProps) {
  const [status, setStatus] = useState<'checking' | 'needs-validation' | 'cleared'>('checking');

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      setStatus('needs-validation');
      return;
    }
    let cancelled = false;
    void (async () => {
      let done = await fetchOnboarded();
      if (!done && localStorage.getItem(legacyKey(uid)) === 'true') {
        try {
          await markOnboarded(uid);
          done = true;
        } catch {
          // Leave the flag in place; the next sign-in tries again.
        }
      }
      if (done) {
        localStorage.removeItem(legacyKey(uid));
        localStorage.removeItem('dssg_onboarding_completed');
      }
      if (!cancelled) setStatus(done ? 'cleared' : 'needs-validation');
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  if (status === 'checking') {
    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-dssg-blue rounded-full animate-spin" />
      </div>
    );
  }

  if (status === 'needs-validation') {
    return (
      <NonprofitValidationGate
        user={user || null}
        onComplete={() => setStatus('cleared')}
      />
    );
  }

  return <>{children}</>;
}
