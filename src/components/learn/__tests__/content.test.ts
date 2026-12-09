import { describe, expect, it } from 'vitest';
import { COACH_CHECKLIST_MAX } from '@/schemas/coach';
import { findLesson, TRACKS } from '../content';
import { officeHoursBookingUrl, workshopsEmbedUrl } from '../workshops';

describe('learning content (#82)', () => {
  it('starts with the required AI Foundations track', () => {
    expect(TRACKS[0].id).toBe('ai-foundations');
    expect(TRACKS[0].required).toBe(true);
  });

  it('has unique track ids and lesson ids within each track', () => {
    expect(new Set(TRACKS.map((t) => t.id)).size).toBe(TRACKS.length);
    for (const track of TRACKS) {
      expect(new Set(track.lessons.map((l) => l.id)).size).toBe(track.lessons.length);
    }
  });

  it('uses URL-safe ids', () => {
    for (const track of TRACKS) {
      expect(track.id).toMatch(/^[a-z0-9-]+$/);
      for (const lesson of track.lessons) expect(lesson.id).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it('fills all six parts of every lesson, at 15 minutes or less', () => {
    for (const track of TRACKS) {
      expect(track.lessons.length).toBeGreaterThan(0);
      for (const l of track.lessons) {
        const where = `${track.id}/${l.id}`;
        expect(l.why.trim(), where).not.toBe('');
        expect(l.watch.steps.length, where).toBeGreaterThan(0);
        expect(l.tryIt.prompt.trim(), where).not.toBe('');
        expect(l.tryIt.exampleOutput.trim(), where).not.toBe('');
        expect(l.applyIt.length, where).toBeGreaterThan(0);
        expect(l.checkIt.length, where).toBeGreaterThan(0);
        expect(l.reflect.trim(), where).not.toBe('');
        expect(l.minutes, where).toBeLessThanOrEqual(15);
      }
    }
  });

  it('keeps every checklist inside the coach route\'s limits', () => {
    for (const track of TRACKS) {
      for (const l of track.lessons) {
        expect(l.checkIt.length, l.id).toBeLessThanOrEqual(COACH_CHECKLIST_MAX);
        for (const c of l.checkIt) expect(c.length, l.id).toBeLessThanOrEqual(300);
        expect(l.title.length, l.id).toBeLessThanOrEqual(160);
      }
    }
  });

  it('never shows an email address in lesson text', () => {
    const text = JSON.stringify(TRACKS);
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });

  it('finds lessons by track and lesson id', () => {
    expect(findLesson('grant-writing', 'need-statement')?.index).toBe(0);
    expect(findLesson('grant-writing', 'nope')).toBeNull();
    expect(findLesson('nope', 'need-statement')).toBeNull();
  });
});

describe('workshop links (#82)', () => {
  it('accepts only Google Calendar embed URLs over https', () => {
    const ok = 'https://calendar.google.com/calendar/embed?src=abc%40group.calendar.google.com&mode=AGENDA';
    expect(workshopsEmbedUrl(ok)).toBe(ok);
    expect(workshopsEmbedUrl(undefined)).toBeNull();
    expect(workshopsEmbedUrl('')).toBeNull();
    expect(workshopsEmbedUrl('http://calendar.google.com/calendar/embed?src=x')).toBeNull();
    expect(workshopsEmbedUrl('https://evil.example/calendar/embed')).toBeNull();
    expect(workshopsEmbedUrl('https://calendar.google.com.evil.example/calendar/embed')).toBeNull();
    expect(workshopsEmbedUrl('https://calendar.google.com/calendar/u/0/r')).toBeNull();
    expect(workshopsEmbedUrl('javascript:alert(1)')).toBeNull();
  });

  it('accepts only Google appointment-schedule booking links', () => {
    expect(officeHoursBookingUrl('https://calendar.app.google/AbC123')).toBe('https://calendar.app.google/AbC123');
    expect(officeHoursBookingUrl('https://calendar.google.com/calendar/appointments/schedules/xyz')).not.toBeNull();
    expect(officeHoursBookingUrl('https://calendar.google.com/calendar/r')).toBeNull();
    expect(officeHoursBookingUrl('https://calendly.com/someone')).toBeNull();
    expect(officeHoursBookingUrl(undefined)).toBeNull();
  });
});
