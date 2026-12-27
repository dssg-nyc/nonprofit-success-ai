import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { clearInvite, inviteUrl, pendingInvite, teamError } from '../../lib/volunteerInvite';
import { TEAM_MAX, canJoinTeam } from '../../lib/volunteerSprint';

interface Team {
  invite_code: string;
  members: number;
}

/** The volunteer's team and the link that brings friends onto it (#108). */
export default function TeamPanel({ onJoined }: { onJoined: () => void }) {
  const [team, setTeam] = useState<Team | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const code = pendingInvite();
      let notice = '';
      if (code) {
        const { error } = await supabase.rpc('join_volunteer_team', { p_invite_code: code });
        const failure = error ? teamError(error) : null;
        if (!failure || failure.final) clearInvite();
        if (!failure) {
          // Remembered on the account, so the profile is still asked after a reload.
          await supabase.auth.updateUser({ data: { joined_by_invite: true } });
          onJoined();
        }
        notice = failure?.message ?? "You're in. You and your friends are on the same team.";
      }
      const { data, error } = await supabase.rpc('my_volunteer_team');
      if (!active) return;
      if (error) {
        notice = teamError(error).message;
        setUnavailable(true);
      }
      setTeam((data as unknown as Team | null) ?? null);
      // A second run of this effect finds no pending invite; do not wipe the first one's notice.
      if (notice) setMessage(notice);
      setBusy(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [onJoined]);

  const createTeam = async () => {
    setBusy(true);
    setMessage('');
    const { data, error } = await supabase.rpc('create_volunteer_team');
    if (error) setMessage(teamError(error).message);
    else setTeam(data as unknown as Team);
    setBusy(false);
  };

  const link = team ? inviteUrl(window.location.origin, team.invite_code) : '';

  // The share sheet and clipboard must be called straight from the tap, with nothing awaited first.
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Hack with me', text: 'Join my 48-hour hack for social good.', url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
      }
    } catch {
      // Closed the share sheet, or copying is blocked: the link is on screen to copy by hand.
    }
  };

  return (
    <section aria-labelledby="team-heading" className="bento-card p-6 md:p-8">
      <h2 id="team-heading" className="text-lg font-display font-bold text-dssg-blue">
        Your team
      </h2>
      <p className="text-sm text-slate-600 mt-2">
        {team
          ? `${team.members} of ${TEAM_MAX} seats filled, counting you.`
          : `Bring friends onto the same team. Up to ${TEAM_MAX} people, you included.`}
      </p>
      {message && (
        <p role="status" className="text-sm font-bold text-dssg-orange mt-3">
          {message}
        </p>
      )}
      {!team && (
        <button
          type="button"
          onClick={createTeam}
          disabled={busy || unavailable}
          className="mt-4 px-8 py-3 rounded-xl font-bold bg-dssg-orange text-white disabled:opacity-50"
        >
          Hack with your friends
        </button>
      )}
      {team && canJoinTeam(team.members) && (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            readOnly
            aria-label="Invite link"
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 px-4 py-3 text-sm rounded-xl border border-slate-200"
          />
          <button type="button" onClick={share} className="px-6 py-3 rounded-xl font-bold bg-dssg-orange text-white">
            {copied ? 'Link copied' : 'Hack with your friends'}
          </button>
        </div>
      )}
      {team && !canJoinTeam(team.members) && <p className="text-sm font-bold text-dssg-blue mt-3">Your team is full.</p>}
      {team && canJoinTeam(team.members) && (
        <p className="text-xs text-slate-500 mt-2">
          Anyone with this link can take a seat, so send it only to people you want on your team.
        </p>
      )}
    </section>
  );
}
