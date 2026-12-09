/** Learning Hub content shapes (#82). See content.ts for the rules every lesson follows. */

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  /** One paragraph tying the lesson to a real nonprofit pain. */
  why: string;
  /** The walkthrough. `videoUrl` is optional until the recording exists. */
  watch: { steps: string[]; videoUrl?: string };
  /** A ready-made prompt to copy, and an example of a good answer to compare against. */
  tryIt: { prompt: string; exampleOutput: string };
  /** Steps to do the same thing on the organization's own (non-sensitive) task. */
  applyIt: string[];
  /** What a person must verify before the output is used. */
  checkIt: string[];
  /** One question that is also the lesson's impact measure. */
  reflect: string;
}

export interface Track {
  id: string;
  title: string;
  summary: string;
  /** Required tracks are recommended first and shown as such. */
  required: boolean;
  tools: string[];
  lessons: Lesson[];
}
