// Which door a person came in by, carried across the Google redirect. The tab only decides
// where the sign-in is allowed to land. It never grants a role: the role is read from
// public.users, which only the service role can elevate.

export type LoginIntent = 'nonprofit' | 'diplomat' | 'volunteer';

/** Which tabs offer email and password beside Google. The team tab is Google only. */
export function hasPasswordSignIn(tab: LoginIntent): boolean {
  return tab !== 'diplomat';
}

/** The only email domain that may sign in through the Data Diplomats door. */
export const TEAM_EMAIL_DOMAIN = 'datadiplomats.org';

const INTENT_KEY = 'dssg_login_intent';
const NOTICE_KEY = 'dssg_login_notice';

export function writeLoginIntent(intent: LoginIntent): void {
  try {
    sessionStorage.setItem(INTENT_KEY, intent);
  } catch {
    // Storage blocked: the redirect still works, the tab check just falls back to nonprofit.
  }
}

export function readLoginIntent(): LoginIntent | null {
  try {
    const value = sessionStorage.getItem(INTENT_KEY);
    return value === 'nonprofit' || value === 'diplomat' || value === 'volunteer' ? value : null;
  } catch {
    return null;
  }
}

export function clearLoginIntent(): void {
  try {
    sessionStorage.removeItem(INTENT_KEY);
  } catch {
    // ignore
  }
}

/** A message to show on the login page after a sign-in was refused, on the tab it was tried from. Read once. */
export function setLoginNotice(message: string, tab: LoginIntent = 'nonprofit'): void {
  try {
    sessionStorage.setItem(NOTICE_KEY, JSON.stringify({ message, tab }));
  } catch {
    // ignore
  }
}

export function takeLoginNotice(): { message: string; tab: LoginIntent } | null {
  try {
    const stored = sessionStorage.getItem(NOTICE_KEY);
    sessionStorage.removeItem(NOTICE_KEY);
    return stored ? (JSON.parse(stored) as { message: string; tab: LoginIntent }) : null;
  } catch {
    return null;
  }
}

export interface SignInVerdict {
  allowed: boolean;
  notice?: string;
}

/**
 * Whether a freshly signed-in account may stay. The Data Diplomats door admits only team
 * accounts, i.e. profiles whose role is admin. Nonprofit sign-ins are admitted with any
 * role, since a new partner gets the client role from the provisioning trigger.
 */
export function admitSignIn(
  intent: LoginIntent | null,
  role: 'client' | 'admin' | null,
  email: string | null,
): SignInVerdict {
  if (intent !== 'diplomat') return { allowed: true };

  // The team door takes only the team's own email domain, whatever the role.
  const domain = email?.trim().toLowerCase().split('@')[1];
  if (domain !== TEAM_EMAIL_DOMAIN) {
    return {
      allowed: false,
      notice: `Data Diplomats sign-in needs a @${TEAM_EMAIL_DOMAIN} email. Use For Nonprofits for any other account.`,
    };
  }
  if (role !== 'admin') {
    return {
      allowed: false,
      notice:
        `${email?.trim()} does not have team access yet. Ask DSSG to add it, then sign in here again.`,
    };
  }
  return { allowed: true };
}

/** The repo's own deployment, where unlaunched work can be tried out. Not the launched portal. */
export const TEST_HOST = 'nonprofit-success-ai-chi.vercel.app';

/** The official portal, where the volunteer experience is launched. */
export const PRODUCTION_HOST = 'portal.nyc-dssg.org';

/**
 * The Volunteers tab (#108) is on for the official portal and the test deployment, or
 * where VITE_VOLUNTEERS_ENABLED is 'true'. Setting it to 'false' turns it off everywhere.
 */
export function volunteersEnabled(
  flag: string | undefined = import.meta.env?.VITE_VOLUNTEERS_ENABLED,
  host: string | undefined = globalThis.location?.hostname,
): boolean {
  if (flag === 'false') return false;
  return flag === 'true' || host === TEST_HOST || host === PRODUCTION_HOST;
}

/**
 * The mission and signed certificate (#108) for a team that staff have assigned. Needs
 * migration 0016 and the stored signature, both in place on the hosted project. Setting
 * VITE_MISSION_ENABLED to 'false' turns it off everywhere.
 */
export function missionEnabled(flag: string | undefined = import.meta.env?.VITE_MISSION_ENABLED): boolean {
  return flag !== 'false';
}

/** /mission-preview, the walkthrough with nothing saved: test site and local work only. */
export function missionPreviewEnabled(host: string | undefined = globalThis.location?.hostname): boolean {
  return missionEnabled() && (host === TEST_HOST || host === 'localhost');
}

const DOOR_KEY = 'dssg_volunteer_door';

/**
 * Remembers across reloads that this account came in by the Volunteers tab. Like the tab
 * itself it only picks the home screen and grants no access: there is no volunteer role yet.
 */
export function rememberDoor(uid: string, intent: LoginIntent | null): void {
  if (!intent) return; // A restored session carries no tab; keep what was chosen.
  try {
    if (intent === 'volunteer') localStorage.setItem(DOOR_KEY, uid);
    else localStorage.removeItem(DOOR_KEY);
  } catch {
    // Storage blocked: the person lands on the default home.
  }
}

export function cameInAsVolunteer(uid: string): boolean {
  try {
    return localStorage.getItem(DOOR_KEY) === uid;
  } catch {
    return false;
  }
}

export function forgetDoor(): void {
  try {
    localStorage.removeItem(DOOR_KEY);
  } catch {
    // ignore
  }
}
