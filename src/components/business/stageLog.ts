/**
 * The portal's stage log: the `note_added` and `session_held` rows of `engagement_events`,
 * grouped by the stage row they belong to. Pure, so it is unit-tested. Times stay the ISO
 * strings Postgres returns; nothing here converts to the `{ seconds }` shape the Firestore
 * build used.
 */

export const LOG_KINDS = ['note_added', 'session_held'] as const;
export type LogKind = (typeof LOG_KINDS)[number];

export interface StageLogEntry {
  kind: LogKind;
  text: string;
  /** ISO timestamp (`engagement_events.created_at`). */
  at: string;
}

export interface EventRowForLog {
  engagement_id: string;
  kind: string;
  detail: unknown;
  created_at: string;
}

export const LOG_KIND_LABEL: Record<LogKind, string> = {
  note_added: 'Note',
  session_held: 'Session held',
};

const isLogKind = (kind: string): kind is LogKind => (LOG_KINDS as readonly string[]).includes(kind);

function detailText(detail: unknown): string {
  if (typeof detail !== 'object' || detail === null) return '';
  const text = (detail as { text?: unknown }).text;
  return typeof text === 'string' ? text.trim() : '';
}

/**
 * Group log rows by engagement, oldest first. A note with no text is dropped (it says
 * nothing); a session with no text is kept, because that it happened is the record.
 */
export function foldStageLogs(rows: readonly EventRowForLog[]): Map<string, StageLogEntry[]> {
  const byEngagement = new Map<string, StageLogEntry[]>();
  const ordered = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const row of ordered) {
    if (!isLogKind(row.kind)) continue;
    const text = detailText(row.detail);
    if (row.kind === 'note_added' && text.length === 0) continue;
    const entries = byEngagement.get(row.engagement_id) ?? [];
    entries.push({ kind: row.kind, text, at: row.created_at });
    byEngagement.set(row.engagement_id, entries);
  }
  return byEngagement;
}

/** A log time for display; an unparseable value reads as unknown, never as 1970. */
export function formatLogTime(at: string): string {
  const ms = Date.parse(at);
  return Number.isNaN(ms) ? 'Time unknown' : new Date(ms).toLocaleString();
}
