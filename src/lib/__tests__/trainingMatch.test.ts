import { describe, expect, it } from 'vitest';
import { firstHour, freeSlots, proposeSquads, slotLabel, type Person } from '../trainingMatch';

const WINTER = new Date('2027-01-15T12:00:00Z');
const SUMMER = new Date('2027-07-15T12:00:00Z');
const NY = 'America/New_York';

const person = (role: 'fellow' | 'associate', number: number, change: Partial<Person> = {}): Person => ({
  id: `${role[0]}${number}`, role, number, status: 'pool', region: 'northeast', time_zone: NY, windows: ['sat-am'], squad_id: null, ...change,
});

describe('time zones', () => {
  it('reads a shared hour back in each person\'s own time', () => {
    const hour = firstHour(freeSlots(['sat-am'], NY, WINTER))!;
    expect(slotLabel(hour, NY, WINTER)).toBe('Sat 9:00 AM');
    expect(slotLabel(hour, 'America/Los_Angeles', WINTER)).toBe('Sat 6:00 AM');
    expect(slotLabel(hour, 'Asia/Kolkata', WINTER)).toBe('Sat 7:30 PM');
  });
  it('follows daylight saving time', () => {
    const utc = (at: Date) => slotLabel(firstHour(freeSlots(['sat-am'], NY, at))!, 'UTC', at);
    expect([utc(WINTER), utc(SUMMER)]).toEqual(['Sat 2:00 PM', 'Sat 1:00 PM']);
  });
  it('wraps a window over the end of the week', () => {
    const slots = freeSlots(['sat-eve'], 'Pacific/Honolulu', WINTER);
    expect(slotLabel(firstHour(slots)!, 'UTC', WINTER)).toBe('Sun 3:00 AM');
    expect(freeSlots(['mon-am'], 'Asia/Tokyo', WINTER).size).toBe(12);
  });
  it('has no free time for an unknown zone', () => {
    expect(freeSlots(['sat-am'], 'Mars/Base', WINTER).size).toBe(0);
    expect(freeSlots(['sat-am'], null, WINTER).size).toBe(0);
  });
});

describe('proposeSquads', () => {
  it('gives the same answer whatever order people arrive in', () => {
    const people = [person('fellow', 1), person('fellow', 2, { region: 'west' }), ...[1, 2, 3, 4, 5].map((n) => person('associate', n))];
    expect(proposeSquads([...people].reverse(), 3, WINTER)).toEqual(proposeSquads(people, 3, WINTER));
  });
  it('never passes the cap, counting people already seated', () => {
    const people = [
      person('fellow', 1, { squad_id: 'q' }), person('associate', 1, { squad_id: 'q', status: 'active' }),
      person('associate', 2), person('associate', 3),
    ];
    const { groups, unmatched } = proposeSquads(people, 2, WINTER);
    expect(groups).toMatchObject([{ fellow: 'f1', associates: ['a2'] }]);
    expect(unmatched.map((u) => u.id)).toEqual(['a3']);
  });
  it('keeps one hour the whole squad shares, not only pairs', () => {
    const { groups, unmatched } = proposeSquads([
      person('fellow', 1, { windows: ['tue-eve', 'sat-am'] }),
      person('associate', 1, { windows: ['tue-eve'] }),
      person('associate', 2, { windows: ['sat-am'] }),
    ], 12, WINTER);
    expect(groups[0].associates).toEqual(['a1']);
    expect(unmatched[0].id).toBe('a2');
  });
  it('prefers the same region, then the emptier squad', () => {
    const { groups } = proposeSquads([
      person('fellow', 1, { region: 'west' }), person('fellow', 2), person('associate', 1), person('associate', 2, { region: 'south' }),
    ], 12, WINTER);
    expect(groups).toMatchObject([{ fellow: 'f1', associates: ['a2'] }, { fellow: 'f2', associates: ['a1'] }]);
  });
  it('says why someone was left out, and never seats anyone removed', () => {
    const { groups, unmatched } = proposeSquads([
      person('fellow', 1), person('fellow', 2, { status: 'removed', windows: ['mon-am'] }),
      person('associate', 1, { windows: ['mon-am'] }), person('associate', 2, { windows: [] }), person('associate', 3, { status: 'removed' }),
    ], 12, WINTER);
    expect(groups).toEqual([]);
    expect(unmatched).toEqual([{ id: 'a1', reason: 'No Fellow shares an hour' }, { id: 'a2', reason: 'No time zone or times yet' }]);
  });
});
