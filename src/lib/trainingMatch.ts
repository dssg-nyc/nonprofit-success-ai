/**
 * Seating Associates with Fellows (#124, phase 2). Pure and repeatable: the same people always
 * give the same proposal. It only proposes. Staff approve, and the database checks again.
 *
 * Hard rules: a squad never passes its cap, and every squad keeps at least one hour a week
 * when everyone is free, whatever their time zones. Then, in order: same region, the emptier
 * squad, the squad with more shared time, the lower number.
 */

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export const PARTS = { am: [9, 12], pm: [12, 17], eve: [17, 21] } as const;
export type Part = keyof typeof PARTS;

export const REGIONS = [
  { id: 'northeast', label: 'Northeast' }, { id: 'south', label: 'South' }, { id: 'midwest', label: 'Midwest' },
  { id: 'west', label: 'West' }, { id: 'international', label: 'Outside the U.S.' },
] as const;
export const ZONES: string[] = typeof Intl.supportedValuesOf === 'function'
  ? Intl.supportedValuesOf('timeZone')
  : ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'UTC'];

/** Fifteen-minute slots, so half-hour and quarter-hour time zones line up. */
const PER_HOUR = 4;
const WEEK = 7 * 24 * PER_HOUR;

export interface Person {
  id: string;
  role: 'fellow' | 'associate';
  number: number;
  status: 'pool' | 'active' | 'removed';
  region: string | null;
  time_zone: string | null;
  windows: string[];
  squad_id: string | null;
}

export interface Group {
  fellow: string;
  associates: string[];
  /** The first shared hour, as a slot in the UTC week. */
  meets: number;
}

export interface Proposal {
  groups: Group[];
  unmatched: { id: string; reason: string }[];
}

export function offsetMinutes(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Math.round((Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
}

/** When someone is free, as slots of the UTC week. `at` settles daylight saving time. */
export function freeSlots(windows: readonly string[], timeZone: string | null, at: Date): Set<number> {
  const slots = new Set<number>();
  if (!timeZone) return slots;
  let offset: number;
  try {
    offset = offsetMinutes(timeZone, at);
  } catch {
    return slots;
  }
  for (const w of windows) {
    const [day, part] = w.split('-');
    const d = (DAYS as readonly string[]).indexOf(day);
    const hours = PARTS[part as Part];
    if (d < 0 || !hours) continue;
    for (let s = hours[0] * PER_HOUR; s < hours[1] * PER_HOUR; s += 1) {
      const utc = d * 24 * PER_HOUR + s - offset / 15;
      slots.add(((utc % WEEK) + WEEK) % WEEK);
    }
  }
  return slots;
}

const both = (a: ReadonlySet<number>, b: ReadonlySet<number>) => new Set([...a].filter((x) => b.has(x)));

/** The start of the first full hour in the set, or null. */
export function firstHour(slots: ReadonlySet<number>): number | null {
  for (const s of [...slots].sort((a, b) => a - b)) {
    if ([1, 2, 3].every((n) => slots.has((s + n) % WEEK))) return s;
  }
  return null;
}

/** "Sat 10:00 AM" in the given zone. */
export function slotLabel(slot: number, timeZone: string, at: Date): string {
  const local = (((slot + offsetMinutes(timeZone, at) / 15) % WEEK) + WEEK) % WEEK;
  const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][Math.floor(local / (24 * PER_HOUR))];
  const minutes = (local % (24 * PER_HOUR)) * 15;
  const hour = Math.floor(minutes / 60);
  return `${day} ${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function proposeSquads(people: readonly Person[], cap: number, at: Date): Proposal {
  const free = new Map(people.map((p) => [p.id, freeSlots(p.windows, p.time_zone, at)]));
  const here = people.filter((p) => p.status !== 'removed');
  const squads = here
    .filter((p) => p.role === 'fellow')
    .sort((a, b) => a.number - b.number)
    .map((fellow) => {
      const seated = here.filter((p) => p.role === 'associate' && fellow.squad_id !== null && p.squad_id === fellow.squad_id);
      return {
        fellow,
        size: seated.length,
        shared: seated.reduce((s, p) => both(s, free.get(p.id)!), free.get(fellow.id)!),
        added: [] as string[],
      };
    });

  const waiting = here.filter((p) => p.role === 'associate' && !p.squad_id);
  const fits = (p: Person) => squads.filter((s) => firstHour(both(s.shared, free.get(p.id)!)) !== null).length;
  // Seat the hardest to place first.
  const order = waiting.map((p) => ({ p, options: fits(p) })).sort((a, b) => a.options - b.options || a.p.number - b.p.number);

  const unmatched: Proposal['unmatched'] = [];
  for (const { p, options } of order) {
    const mine = free.get(p.id)!;
    const best = squads
      .map((s) => ({ s, shared: both(s.shared, mine) }))
      .filter(({ s, shared }) => s.size < cap && firstHour(shared) !== null)
      .sort((a, b) =>
        Number(b.s.fellow.region === p.region) - Number(a.s.fellow.region === p.region)
        || a.s.size - b.s.size
        || b.shared.size - a.shared.size
        || a.s.fellow.number - b.s.fellow.number)[0];
    if (!best) {
      unmatched.push({
        id: p.id,
        reason: mine.size === 0 ? 'No time zone or times yet' : options === 0 ? 'No Fellow shares an hour' : 'Squads that fit are full or have no shared hour left',
      });
      continue;
    }
    best.s.shared = best.shared;
    best.s.size += 1;
    best.s.added.push(p.id);
  }
  return {
    groups: squads.filter((s) => s.added.length > 0).map((s) => ({ fellow: s.fellow.id, associates: s.added, meets: firstHour(s.shared)! })),
    unmatched,
  };
}
