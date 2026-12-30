import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CATEGORIES, PROMPTS } from '../prompts/library';
import { SKILL_NAME, buildSkillPack } from '../prompts/skillPack';

const committed = join(import.meta.dirname, '..', '..', '..', '..', 'skills', SKILL_NAME);

describe('prompt library skill pack (#97)', () => {
  const files = buildSkillPack();

  it('starts with a SKILL.md that names the skill and says when to use it', () => {
    const skill = files[0];
    expect(skill.path).toBe('SKILL.md');
    expect(skill.content.startsWith(`---\nname: ${SKILL_NAME}\ndescription: `)).toBe(true);
    const description = /^description: (.+)$/m.exec(skill.content)?.[1] ?? '';
    expect(description.length).toBeGreaterThan(40);
    expect(description.length).toBeLessThanOrEqual(1024);
  });

  it('has one file per category, each linked from SKILL.md', () => {
    expect(files).toHaveLength(CATEGORIES.length + 1);
    for (const c of CATEGORIES) {
      const path = `prompts/${c.id}.md`;
      expect(files.some((f) => f.path === path)).toBe(true);
      expect(files[0].content).toContain(`(${path})`);
    }
  });

  it('carries every prompt once, with its use-when and its check', () => {
    const all = files.slice(1).map((f) => f.content).join('\n');
    for (const p of PROMPTS) {
      expect(all.split(p.prompt)).toHaveLength(2);
      expect(all).toContain(`Use when: ${p.useWhen}`);
      expect(all).toContain(`Check before using the answer: ${p.check}`);
    }
  });

  it('matches the committed folder (run `npm run skill:pack` after changing a prompt)', () => {
    expect(existsSync(committed)).toBe(true);
    for (const f of files) expect(readFileSync(join(committed, f.path), 'utf8')).toBe(f.content);
    const onDisk = ['SKILL.md', ...readdirSync(join(committed, 'prompts')).map((n) => `prompts/${n}`)];
    expect(onDisk.sort()).toEqual(files.map((f) => f.path).sort());
  });
});
