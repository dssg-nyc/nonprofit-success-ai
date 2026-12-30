import { CATEGORIES, PROMPTS, promptsIn } from './library';
import type { LibraryPrompt, PromptCategory } from './types';

/**
 * The prompt library as a Claude skill (#97): one folder a nonprofit uploads to Claude,
 * so the prompts are available there without opening the portal. Built from the same
 * `PROMPTS` the `/learn` page shows, so the two cannot drift.
 */
export const SKILL_NAME = 'nonprofit-prompts';

export interface SkillFile {
  /** Path inside the skill folder. */
  path: string;
  content: string;
}

const categoryPath = (c: PromptCategory): string => `prompts/${c.id}.md`;

function promptSection(x: LibraryPrompt): string {
  return [
    `## ${x.title}`,
    '',
    `Use when: ${x.useWhen}`,
    '',
    '```text',
    x.prompt,
    '```',
    '',
    `Check before using the answer: ${x.check}`,
  ].join('\n');
}

function categoryFile(c: PromptCategory): SkillFile {
  const sections = promptsIn(c.id).map(promptSection);
  return {
    path: categoryPath(c),
    content: [`# ${c.title}`, '', c.summary, '', sections.join('\n\n'), ''].join('\n'),
  };
}

function skillFile(): SkillFile {
  const list = CATEGORIES.map(
    (c) => `- [${c.title}](${categoryPath(c)}): ${c.summary} (${promptsIn(c.id).length} prompts)`,
  );
  return {
    path: 'SKILL.md',
    content: [
      '---',
      `name: ${SKILL_NAME}`,
      'description: Ready-made prompts for everyday nonprofit work (fundraising, grants, marketing, volunteers, writing, operations, programs, data, board) and for building a hackathon project. Use when someone at a nonprofit asks for help with one of these tasks, or asks which prompts are available.',
      '---',
      '',
      '# Nonprofit prompt library',
      '',
      `${PROMPTS.length} prompts from the NYC-DSSG partner portal, grouped by the kind of work.`,
      '',
      '## How to use a prompt',
      '',
      '1. Open the file for the kind of work and pick the prompt whose "Use when" line fits the request. If none fits, say so and help without one.',
      '2. Each prompt has parts in [brackets]. Ask the person for the ones they have not given you. Never fill a bracket with an invented fact, number, name or quote.',
      '3. Run the prompt with their answers in place of the brackets.',
      '4. After the result, tell the person what to check, using the prompt\'s "Check before using the answer" line. They are responsible for the final text.',
      '',
      'Do not ask for, or include, details that identify a client, donor or volunteer unless the person offers them and the task needs them.',
      '',
      '## Prompts by kind of work',
      '',
      ...list,
      '',
    ].join('\n'),
  };
}

/** Every file of the skill folder, `SKILL.md` first. Pure: same library in, same files out. */
export function buildSkillPack(): SkillFile[] {
  return [skillFile(), ...CATEGORIES.map(categoryFile)];
}
