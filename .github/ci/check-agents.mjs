// Agent-config guard (run by `npm run check:agents`, CI lint job).
// Fails when:
//   - an `Agent(` call in .claude/skills/**/*.md has no `subagent_type` inside the call
//     (scanned from `Agent(` to its matching `)`, so multi-line calls are handled), or
//   - .claude/settings.json is missing, or its permissions.deny lacks a required entry.
// Usage: node .github/ci/check-agents.mjs [root]   (root defaults to the cwd)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? ".");
const REQUIRED_DENY = [
  "Bash(git push:*)",
  "Bash(git commit:*)",
  "Bash(gh pr merge:*)",
  "Read(./.env*)",
];
const errors = [];

function* markdownFiles(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* markdownFiles(path);
    else if (entry.name.endsWith(".md")) yield path;
  }
}

for (const file of markdownFiles(join(root, ".claude/skills"))) {
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(/\bAgent\(/g)) {
    let depth = 1;
    let i = match.index + match[0].length;
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === "(") depth++;
      else if (text[i] === ")") depth--;
    }
    const call = text.slice(match.index, i);
    if (!/\bsubagent_type\b/.test(call)) {
      const line = text.slice(0, match.index).split("\n").length;
      errors.push(`${file.slice(root.length + 1)}:${line}: Agent( call has no subagent_type`);
    }
  }
}

const settingsPath = join(root, ".claude/settings.json");
if (!existsSync(settingsPath)) {
  errors.push(".claude/settings.json: missing");
} else {
  let deny;
  try {
    deny = JSON.parse(readFileSync(settingsPath, "utf8"))?.permissions?.deny;
  } catch (e) {
    errors.push(`.claude/settings.json: invalid JSON (${e.message})`);
  }
  if (deny !== undefined || !errors.some((e) => e.includes("invalid JSON"))) {
    if (!Array.isArray(deny) || deny.length === 0) {
      errors.push(".claude/settings.json: permissions.deny is missing or empty");
    } else {
      for (const rule of REQUIRED_DENY) {
        if (!deny.includes(rule)) errors.push(`.claude/settings.json: permissions.deny lacks ${rule}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("check:agents ok");
