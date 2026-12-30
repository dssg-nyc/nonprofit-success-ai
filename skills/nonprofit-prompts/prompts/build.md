# Build & prototype

For hackathon volunteers: scope, set up, build, test and ship a project.

## Scope the problem in plain language

Use when: Kickoff: you have an assignment and need to agree what to build.

```text
Help me scope a [48]-hour build for a nonprofit. Ask me these one at a time, in plain language, and wait for each answer:
1. What is painful for them today? Give one specific example from last week.
2. Who does this work now, and how long does it take?
3. What happens when it goes wrong?
4. If we show this to them in five minutes, which 3 to 5 things must they see working?
5. What can we not use or touch (data, tools, deadlines)?

What I know so far: [the scoped outcome from our assignment and what the nonprofit told us, no names]
Our team: [number of people and skills]

Then write a one-page scope: the problem in one sentence that says who is affected and what it costs them, the must-show list, what is out of scope, and the first thing to build.
```

Check before using the answer: A Data Diplomat or the nonprofit confirms the problem sentence and the must-show list before you build.

## List what we are assuming

Use when: Kickoff: the plan sounds right and nobody has checked it.

```text
Here is our plan: [paste the scope or plan]. List what it treats as settled without evidence, including questions it never asks (where the data comes from, who may see it, what happens with an empty or very large input). For each one, name the step that breaks if it is false, and drop any where nothing breaks. For the rest, give the cheapest check that could actually fail: read a document, look in the repository, run one small script, or build the risky part first. If nothing can settle it before building, say so rather than inventing a check. Rank by how much damage a wrong guess does, and end with the one to check first.
```

Check before using the answer: Run the first check before writing code, and note what the assistant could not see.

## Get oriented in a repository you have never seen

Use when: Set up: you just cloned the project and do not know where anything is.

```text
I am new to this repository: [repository name or link]. Before answering, read the README, any contributing or agent instruction files, the dependency manifest and the top-level folders. Then tell me: what it does in two sentences; how to install it, run it and run its tests, with the exact commands from the files and not from memory; where [the area I will work on] lives; the rules I must follow (branch names, tests, review); and three files to read first. Write "not found" where the repository does not say.
```

Check before using the answer: Run the install and test commands yourself; if one fails, fix the setup before you build.

## Choose a stack for a short build

Use when: Set up: the team is debating tools or agent frameworks.

```text
Help us choose a stack for a [48]-hour build.

What it must do: [must-show list]
Team skills: [languages and tools the team already knows]
Where it runs afterwards: [the nonprofit’s hosting, or "unknown"]
Existing code to build on: [repository, or "none"]

Answer these in order and stop at the first that fits: (1) Can plain code, or one model call with a few tools, do it? Then use no agent framework. (2) Does it live inside a TypeScript web app? Then keep the model call in that app’s server routes. (3) Does it need branching, loops, or a person approving a step part-way through? Only then pick a graph framework. Prefer what the team already knows over what is new. Give one recommendation, what we give up by choosing it, and the first command to run.
```

Check before using the answer: The nonprofit can host and pay for what you pick, and no model key ends up in browser code.

## Build the smallest version that works end to end

Use when: Build: you want something running before you make it good.

```text
Help me build the smallest version of [feature] that works end to end. First restate it as one question and name the evidence that answers it: a passing test, a printed number, a screenshot or a working request. If you cannot name the evidence, ask me once. Then build it on a new branch, never on main: hard-code what we can change later, and write one test of the main path rather than several tests of helpers. Keep a list of every shortcut you take. Finish with the answer and the command that reproduces it, the test and lint results, the shortcut list, and whether to throw this away or keep it.
```

Check before using the answer: Reproduce the evidence yourself with the command given, and put the shortcut list in the pull request.

## Turn a GitHub issue into a plan

Use when: Build: you picked up an issue and need steps you can follow.

```text
Turn this GitHub issue into a plan I can follow: [paste the issue title and text, or its link]. Read the code it touches before planning. Give numbered steps, each small enough to finish in under an hour, each with the files it changes and how I will know it worked. Put the riskiest step first. List what the issue leaves undecided as questions for [the Data Diplomat or the issue’s author], and do not answer them for me. Say what is out of scope.
```

Check before using the answer: Ask the open questions on the issue before you start, and assign the issue to yourself so nobody duplicates the work.

## Profile and clean a dataset

Use when: Build: you were handed a file and need to know what is in it.

```text
I need to prepare a dataset for [purpose]. Do not ask me to paste rows; work from this description.

Columns and types: [list]
Row count: [number]
Source and date: [where it came from]
Known problems: [missing values, duplicates, mixed formats]

Write a [Python or R] script that prints a profile: row count, missing values per column, duplicates on [key column], value ranges, and values that break a column’s expected format. Then write a second script that cleans the data into a new file and leaves the original untouched, printing how many rows each step changed or dropped. Flag every column that could identify a person.
```

Check before using the answer: Run both on a copy; the dropped-row counts make sense, and personal columns are removed or approved before data leaves the nonprofit’s systems.

## Put an MCP server in front of a dataset

Use when: Build: the outcome is an AI assistant that answers questions from the nonprofit’s data.

```text
Help me put a small, read-only MCP server in front of [dataset or API] so an AI assistant can answer questions like [two or three example questions]. Language: [TypeScript or Python]. Read the current MCP SDK documentation for that language before writing code rather than working from memory. Design [3 to 6] tools with clear action names and a shared prefix, typed and bounded inputs, results that are filtered and paged rather than whole tables, and error messages that say what to try next. Mark every tool read-only. Then write ten test questions, each needing more than one tool call and having one checkable answer, and show me how to try the server in MCP Inspector.
```

Check before using the answer: Answer the ten questions yourself from the data first; the server returns no personal data, and no key is committed.

## Review my change before I push

Use when: Test: the code works on your machine and is about to be shared.

```text
Review the change on my branch against [main] before I push. Report real problems only, most serious first, each with the file and line and how it would show up; leave style to the linter. Look for: logic that does not do what [the issue or scope] asks; errors that are caught and ignored, or a failure reported as success; secrets, keys or personal data in code, logs or test files; anything a user types that reaches a query, a file path or a prompt unchecked; and tests that cannot fail or that call a live service. Where you find nothing in one of these, say so.
```

Check before using the answer: Fix or answer each finding, then run the tests and the linter yourself before you push.

## Ask what we missed

Use when: Test: you want a second pair of eyes that asks questions instead of rewriting.

```text
Read the change in [the branch or pull request] and the code around it, then ask me 3 to 5 questions it raises and does not answer, most important first. Do not report bugs and do not fix anything. Aim at: what the change is for and whether the code matches; an input or state it does not handle (name it); a choice made without a stated reason; other code that calls what changed; and what is missing, such as a test, an error path or a document that is now wrong. Every question names a file, line or function. If the change raises nothing real, say so instead of inventing doubt.
```

Check before using the answer: Answer each question in the pull request description, or change the code.

## Get the demo ready

Use when: Ship: the demo is hours away and the tests are green.

```text
We demo [project] in [number] hours. Help me get it ready, fixing what you find rather than only listing it. Run the tests before and after. In this order: (1) start the real app and walk the demo path, [the steps we will show], with real requests and not only tests; (2) check that missing or wrong configuration fails at startup with a clear message; (3) check that nothing a user types reaches a file path, query or prompt unchecked, and that no key is in browser code or the repository; (4) read the README against the code and correct every command, path and claim that no longer holds, including the list of what does not work yet. Stop and ask me when a fix needs a decision. End with a table: what you found, what you changed, how it was tested, and what is still open.
```

Check before using the answer: Run the demo path yourself from a fresh clone, and say the open items out loud in the demo.

## Write the handoff note

Use when: Ship: the nonprofit has to run this after the team leaves.

```text
Write a handoff note for staff at [type of nonprofit] who will own [project] after this weekend. Use only what is in the repository and these facts: [what works, what does not, where it is hosted, which roles hold the accounts]. Sections: what it does in plain language; how to open and use it; what it costs to run each month; what is not finished; what to do when it breaks and which role to ask; and how a future volunteer sets it up, with exact commands. No jargon in the first three sections. Do not include passwords or keys; say where they are stored instead.
```

Check before using the answer: Someone outside the team follows the setup steps from a fresh clone, and the nonprofit confirms they can sign in to every account listed.
