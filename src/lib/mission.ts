/**
 * The 48-hour mission (#108): what the screens and the certificate say. Pure, so it is tested
 * without a browser. The clock that decides completion lives in the database
 * (0016_volunteer_missions); everything here is display.
 */

import { SPRINT_HOURS } from './volunteerSprint';

const HOUR_MS = 60 * 60 * 1000;

export interface Mission {
  nonprofit: string;
  objective: string;
  /** The effort from the nonprofit's grant application, in a few words. Staff write it. */
  effort?: string | null;
  /** null until the team accepts. */
  startedAt: Date | null;
}

/** One concrete checkpoint per stage, in SPRINT_STAGES order. */
export const CHECKPOINTS: readonly (readonly string[])[] = [
  ['Meet your team and pick who does what', 'Say the outcome back in one sentence'],
  ['Everyone can open the tools and the repository', 'Agree how the nonprofit will use the result'],
  ['First working version the team can click through', 'Cut anything the outcome does not need'],
  ['Check it against the scope with real use in mind', 'Fix what breaks'],
  ['Push to the main repository', 'Write the handoff so the nonprofit can run it without you'],
];

export function formatCountdown(msLeft: number): string {
  const total = Math.max(0, Math.ceil((Number.isFinite(msLeft) ? msLeft : 0) / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(total / 3600))}:${two(Math.floor((total % 3600) / 60))}:${two(total % 60)}`;
}

export function missionEnd(startedAt: Date): Date {
  return new Date(startedAt.getTime() + SPRINT_HOURS * HOUR_MS);
}

export function briefingLines(mission: Pick<Mission, 'nonprofit' | 'objective'>): string[] {
  return [
    `${mission.nonprofit} is counting on your team.`,
    `Your objective: ${mission.objective}`,
    `You have ${SPRINT_HOURS} hours. What you ship is theirs to keep.`,
  ];
}

/** A name fit to print: one line, single spaces, at most 60 characters. */
export function certificateName(raw: string | null | undefined): string {
  const name = (raw ?? '').replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim();
  // Cut by whole characters, so an emoji or a rare script is never split in half.
  return Array.from(name).slice(0, 60).join('');
}

export interface CertificateData {
  volunteer: string;
  nonprofit: string;
  effort?: string | null;
  /** The day the 48 hours ended. */
  completedOn: Date;
  certificateId?: string;
}

export function certificateStatement(nonprofit: string): string {
  return (
    `took part in a ${SPRINT_HOURS}-hour volunteer sprint for social good, giving their skills as part of ` +
    `a team building for ${nonprofit}.`
  );
}

const PLACEHOLDER = /[[\]{}<>]|^(abc|xyz|tbd|todo|n\/?a|none|null|undefined|test)$/i;

/**
 * The short name of the effort, or '' when there is nothing fit to print. A long application
 * answer or a placeholder is left off the certificate, never cut or pasted in.
 */
export function certificateEffort(raw: string | null | undefined): string {
  const text = (raw ?? '')
    .replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!,;:]+$/, '')
    .replace(/\s+efforts?$/i, '');
  return text.length < 3 || text.length > 80 || PLACEHOLDER.test(text) ? '' : text;
}

/** The impact sentence, or '' so the certificate simply goes without it. */
export function certificateImpact(effort: string | null | undefined): string {
  const name = certificateEffort(effort);
  return name ? `The volunteer made significant progress in the nonprofit’s ${name} efforts.` : '';
}

export interface AssignmentForm {
  team: string;
  nonprofit: string;
  objective: string;
  effort: string;
}

/** What staff typed, as arguments for assign_volunteer_mission(), or what to fix. */
export function assignmentFrom(
  form: AssignmentForm,
):
  | { ok: true; args: { p_invite_code: string; p_nonprofit: string; p_objective: string; p_effort?: string } }
  | { ok: false; error: string } {
  const code = form.team.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
  const nonprofit = form.nonprofit.trim();
  const objective = form.objective.trim();
  if (!code) return { ok: false, error: "Paste the team's invite link." };
  if (!nonprofit) return { ok: false, error: 'Name the nonprofit.' };
  if (!objective) return { ok: false, error: 'Say what the team should build.' };
  const effort = certificateEffort(form.effort);
  if (form.effort.trim() && !effort) {
    return { ok: false, error: 'Write the effort as a short phrase (3 to 80 characters), or leave it blank.' };
  }
  return {
    ok: true,
    args: { p_invite_code: code, p_nonprofit: nonprofit, p_objective: objective, ...(effort ? { p_effort: effort } : {}) },
  };
}

export function certificateDate(date: Date): string {
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/New_York' });
}

export function certificateFileName(volunteer: string): string {
  const slug = certificateName(volunteer).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  return `dssg-certificate-${slug || 'volunteer'}.png`;
}

/** How many of each stage's checkpoints are ticked, in SPRINT_STAGES order. Ticks are keyed "stage-item". */
export function stageProgress(done: Record<string, boolean>): { done: number; total: number }[] {
  return CHECKPOINTS.map((items, stage) => ({
    done: items.filter((_, i) => done[`${stage}-${i}`] === true).length,
    total: items.length,
  }));
}
