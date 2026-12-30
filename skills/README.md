# Claude skills

`nonprofit-prompts/` is the portal's free prompt library (`/learn`) packaged as a Claude
skill (#97). It holds the same prompts as the page: nothing about a partner, a client or
an engagement.

The folder is generated. Do not edit it by hand: change the prompt in
`src/components/learn/prompts/library.ts`, then run `npm run skill:pack`. A test fails
when the folder and the library disagree.

## Install it in Claude

1. Zip the folder: `cd skills && zip -r nonprofit-prompts.zip nonprofit-prompts`
2. In Claude, open Settings, then Capabilities, then Skills, and upload the zip. Skills
   need code execution turned on, and on a team plan an owner may have to allow uploads.
3. Start a new chat and ask for help with a task, for example "help me write a thank-you
   note to a donor". Claude picks the matching prompt and asks for the missing details.

In Claude Code, copy the folder to `~/.claude/skills/` instead.

Not yet done: nobody outside the team has installed it. #97 closes that item when one
partner has installed it and used a prompt.
