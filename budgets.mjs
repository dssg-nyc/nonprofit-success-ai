// Performance budgets CI enforces. Limits live in budgets.json, how they were set in
// docs/performance-budgets.md.
//
//   node budgets.mjs time <budget> <command...>   run it, fail if it takes too long
//   node budgets.mjs size                         after `vite build --manifest`
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

/** What a first visit downloads: the entry, and App, which the entry imports straight away. */
export const FIRST_LOAD = ['index.html', 'src/app/App.tsx'];

/** The files those chunks need, following static imports only. */
export function firstLoad(manifest, roots = FIRST_LOAD) {
  const seen = new Set();
  const js = new Set();
  const css = new Set();
  const visit = (key) => {
    if (seen.has(key)) return;
    seen.add(key);
    const chunk = manifest[key];
    // A renamed entry must not quietly shrink what is measured.
    if (!chunk) throw new Error(`${key} is not in the build manifest`);
    js.add(chunk.file);
    (chunk.css ?? []).forEach((file) => css.add(file));
    (chunk.imports ?? []).forEach(visit);
  };
  roots.forEach(visit);
  return { js: [...js], css: [...css] };
}

/** One line per measurement; `ok` is false when any is over its limit or has none. */
export function judge(measured, budgets) {
  let ok = true;
  const lines = Object.entries(measured).map(([name, value]) => {
    const limit = budgets[name];
    const pass = typeof limit === 'number' && value <= limit;
    ok &&= pass;
    return `${pass ? 'ok  ' : 'OVER'} ${name}: ${value} (limit ${limit ?? 'missing'})`;
  });
  return { ok, lines };
}

function report(measured) {
  const { ok, lines } = judge(measured, JSON.parse(readFileSync('budgets.json', 'utf8')));
  console.log(lines.join('\n'));
  if (!ok) process.exitCode = 1;
}

function main([mode, name, ...command]) {
  if (mode === 'time' && name && command.length) {
    const started = Date.now();
    const run = spawnSync(command[0], command.slice(1), { stdio: 'inherit' });
    if (run.status !== 0) process.exit(run.status ?? 1);
    report({ [name]: Math.round((Date.now() - started) / 100) / 10 });
  } else if (mode === 'size') {
    const files = firstLoad(JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8')));
    const read = (file) => readFileSync(`dist/${file}`);
    const total = (list, size) => list.reduce((sum, file) => sum + size(read(file)), 0);
    report({
      firstLoadJsBytes: total(files.js, (b) => b.length),
      firstLoadJsGzipBytes: total(files.js, (b) => gzipSync(b).length),
      firstLoadCssBytes: total(files.css, (b) => b.length),
    });
  } else {
    console.error('usage: node budgets.mjs time <budget> <command...> | size');
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
