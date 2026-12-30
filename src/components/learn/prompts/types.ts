/** The free prompt library (#82): ready-to-copy prompts for everyday nonprofit work. */

export interface PromptCategory {
  id: string;
  title: string;
  summary: string;
}

export interface LibraryPrompt {
  /** URL-safe, unique within the library. */
  id: string;
  category: string;
  title: string;
  /** One line: the situation this prompt is for. */
  useWhen: string;
  /** The prompt to copy. Parts in [brackets] are filled in by the member. */
  prompt: string;
  /** What a person checks before using the answer. */
  check: string;
}

/**
 * The category the volunteer sprint page links to (#140). It lives here, not beside the
 * prompts, so that page does not load the whole library for one id.
 */
export const BUILD_CATEGORY_ID = 'build';
