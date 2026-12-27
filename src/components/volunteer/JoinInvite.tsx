import { useEffect } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { rememberDoor } from '../../lib/loginIntent';
import { isInviteCode, rememberInvite } from '../../lib/volunteerInvite';

/**
 * Where an invite link lands. It holds the code, then sends a signed-in person to their
 * volunteer home and anyone else to sign in; the team panel does the joining.
 */
export default function JoinInvite({ uid }: { uid: string | null }) {
  const { code } = useParams();
  const valid = isInviteCode(code);

  useEffect(() => {
    if (!valid) return;
    rememberInvite(code);
    if (uid) {
      rememberDoor(uid, 'volunteer');
      // A full load, so App and the header pick up that this is now a volunteer.
      window.location.replace('/volunteer');
    }
  }, [code, uid, valid]);

  if (!valid) return <Navigate to="/" replace />;
  if (uid) return null;
  // Saved here as well as in the effect, because the redirect renders the sign-in page first.
  rememberInvite(code);
  return <Navigate to="/login" replace />;
}
