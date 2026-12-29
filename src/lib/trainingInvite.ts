/**
 * A training invite link (#124). The secret sits after the "#", which browsers never send to a
 * server, so it stays out of request logs. It is held here only until the invite is claimed.
 */
const KEY = 'dssg_training_invite';
const TOKEN = /^[0-9a-f]{64}$/;

export const trainingInviteUrl = (origin: string, token: string) => `${origin}/training/join#${token}`;

export function tokenFromHash(hash: string): string | null {
  const token = hash.replace(/^#/, '');
  return TOKEN.test(token) ? token : null;
}

export function rememberTrainingInvite(token: string): void {
  try {
    localStorage.setItem(KEY, token);
  } catch {
    // Storage blocked: they can open the link again once signed in.
  }
}

export function pendingTrainingInvite(): string | null {
  try {
    return tokenFromHash(localStorage.getItem(KEY) ?? '');
  } catch {
    return null;
  }
}

export function clearTrainingInvite(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
