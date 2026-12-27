/**
 * "Hack with your friends" (#108): the invite link and what it says when a join fails. The
 * cap and membership rules live in the database (0014_volunteer_teams).
 */

const PENDING_KEY = 'dssg_team_invite';
const CODE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isInviteCode(value: string | null | undefined): value is string {
  return !!value && CODE.test(value);
}

export function inviteUrl(origin: string, code: string): string {
  return `${origin}/join/${code}`;
}

/** Holds an opened invite across sign-in, including an email confirmation in another tab. */
export function rememberInvite(code: string): void {
  if (!isInviteCode(code)) return;
  try {
    localStorage.setItem(PENDING_KEY, code);
  } catch {
    // Storage blocked: they can open the link again once signed in.
  }
}

export function pendingInvite(): string | null {
  try {
    const code = localStorage.getItem(PENDING_KEY);
    return isInviteCode(code) ? code : null;
  } catch {
    return null;
  }
}

export function clearInvite(): void {
  try {
    localStorage.removeItem(PENDING_KEY);
  } catch {
    // ignore
  }
}

export interface TeamError {
  message: string;
  /** False when trying the same invite later could work, so it is kept. */
  final: boolean;
}

export function teamError(error: { code?: string; message?: string }): TeamError {
  // PostgREST's "function not found": the migration has not reached this database.
  if (error.code === 'PGRST202') {
    return { message: "Team invites aren't switched on yet. The team database update still has to be applied.", final: false };
  }
  if (error.message === 'team_full') return { message: 'That team already has five people.', final: true };
  if (error.message === 'invite_not_found') return { message: "That invite link doesn't match a team.", final: true };
  if (error.message === 'already_on_team') {
    return { message: "You're already on a team with other people, so you stayed on it.", final: true };
  }
  return { message: 'The team could not be loaded. Refresh to try again.', final: false };
}
