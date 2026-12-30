import { describe, expect, it } from 'vitest';
import { BUILD_CATEGORY_ID, CATEGORIES, PROMPTS, categoryFromParam, filterPrompts, promptsIn } from '../prompts/library';
import { givebutterUrl, isActiveMembership } from '../membership/membership';

describe('prompt library (#82)', () => {
  it('has unique ids and only known categories', () => {
    expect(new Set(PROMPTS.map((p) => p.id)).size).toBe(PROMPTS.length);
    const ids = new Set(CATEGORIES.map((c) => c.id));
    for (const p of PROMPTS) expect(ids.has(p.category)).toBe(true);
  });

  it('gives every category at least five prompts', () => {
    for (const c of CATEGORIES) expect(promptsIn(c.id).length).toBeGreaterThanOrEqual(5);
  });

  it('fills every field, with a [bracket] to fill in', () => {
    for (const p of PROMPTS) {
      expect(p.id).toMatch(/^[a-z0-9-]+$/);
      for (const v of [p.title, p.useWhen, p.prompt, p.check]) expect(v.trim().length).toBeGreaterThan(0);
      expect(p.prompt).toMatch(/\[[^\]]+\]/);
    }
  });

  it('filters by every word and by category', () => {
    expect(filterPrompts(PROMPTS, '', null)).toHaveLength(PROMPTS.length);
    const hits = filterPrompts(PROMPTS, 'THANK volunteer', null);
    expect(hits.length).toBeGreaterThan(0);
    expect(filterPrompts(PROMPTS, '', 'grants').every((p) => p.category === 'grants')).toBe(true);
    expect(filterPrompts(PROMPTS, 'zzzz-nothing', null)).toHaveLength(0);
  });
});

describe('Build category (#140)', () => {
  const build = promptsIn(BUILD_CATEGORY_ID);

  it('is a listed category with a prompt for each part of the sprint', () => {
    expect(CATEGORIES.some((c) => c.id === BUILD_CATEGORY_ID)).toBe(true);
    expect(build).toHaveLength(12);
    for (const stage of ['Kickoff', 'Set up', 'Build', 'Test', 'Ship']) {
      expect(build.some((p) => p.useWhen.startsWith(`${stage}:`))).toBe(true);
    }
  });

  it('never asks a volunteer to paste data, and names the secrets rule where code ships', () => {
    for (const p of build) expect(p.prompt).not.toMatch(/\[paste (the |your )?(data|rows|records)/i);
    expect(build.find((p) => p.id === 'profile-dataset')?.prompt).toContain('Do not ask me to paste rows');
    for (const id of ['review-change', 'demo-ready', 'handoff-note']) {
      expect(build.find((p) => p.id === id)?.prompt).toMatch(/key/);
    }
  });

  it('opens from the address bar only for a real category', () => {
    expect(categoryFromParam(BUILD_CATEGORY_ID)).toBe(BUILD_CATEGORY_ID);
    expect(categoryFromParam('grants')).toBe('grants');
    expect(categoryFromParam('nope')).toBeNull();
    expect(categoryFromParam('')).toBeNull();
    expect(categoryFromParam(null)).toBeNull();
  });
});

describe('membership (#82)', () => {
  const now = new Date('2026-12-10T00:00:00Z');
  it('is active only when status is active and not expired', () => {
    expect(isActiveMembership(null, now)).toBe(false);
    expect(isActiveMembership({ status: 'lapsed', expires_at: null }, now)).toBe(false);
    expect(isActiveMembership({ status: 'active', expires_at: null }, now)).toBe(true);
    expect(isActiveMembership({ status: 'active', expires_at: '2027-01-01T00:00:00Z' }, now)).toBe(true);
    expect(isActiveMembership({ status: 'active', expires_at: '2026-12-01T00:00:00Z' }, now)).toBe(false);
    expect(isActiveMembership({ status: 'active', expires_at: 'not a date' }, now)).toBe(false);
  });

  it('accepts only https Givebutter URLs', () => {
    expect(givebutterUrl('https://givebutter.com/c/nyc-dssg-membership')).toBe('https://givebutter.com/c/nyc-dssg-membership');
    expect(givebutterUrl('https://www.givebutter.com/x')).not.toBeNull();
    expect(givebutterUrl('http://givebutter.com/x')).toBeNull();
    expect(givebutterUrl('https://givebutter.com.evil.test/x')).toBeNull();
    expect(givebutterUrl('https://evilgivebutter.com/x')).toBeNull();
    expect(givebutterUrl('javascript:alert(1)')).toBeNull();
    expect(givebutterUrl(undefined)).toBeNull();
  });
});
