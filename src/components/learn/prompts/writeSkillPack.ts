import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { SKILL_NAME, buildSkillPack } from './skillPack';

/**
 * A command-line script, not part of the app (`scripts/` is git-ignored, so it lives beside
 * the library). Writes the prompt library as a Claude skill folder (#97):
 *
 *   npm run skill:pack
 *
 * Output is `skills/nonprofit-prompts/`, which is committed so it can be downloaded
 * without a build. `skillPack.test.ts` fails when the committed folder no longer matches
 * the library; run this again to fix it.
 */
const root = join(import.meta.dirname, '..', '..', '..', '..', 'skills', SKILL_NAME);

rmSync(root, { recursive: true, force: true });
const files = buildSkillPack();
for (const file of files) {
  const target = join(root, file.path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, file.content);
}
console.log(`Wrote ${files.length} files to skills/${SKILL_NAME}/`);
