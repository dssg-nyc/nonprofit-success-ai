# Performance budgets

CI fails when a change goes over a limit in [`budgets.json`](../budgets.json).

| Budget | Measured, 30 Dec 2026 | Limit |
|---|---|---|
| First-load JavaScript (entry and App) | 614.2 kB | 676 kB |
| The same, gzipped | 186.7 kB | 206 kB |
| First-load CSS | 89.5 kB | 95 kB |
| `npm run test` in CI | 7 to 12 s over the last 12 runs | 45 s |
| `npm run build` in CI | 0 to 2 s over the last 12 runs | 15 s |

Sizes have about 10% headroom. Times have much more, because shared CI runners vary: they
are there to catch something badly wrong, not small drift.

Check sizes locally with
`VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=x npm run build -- --manifest && node budgets.mjs size`.
The build needs both values: without them it drops most of the app and the sizes read far too low.
A signed-in client's screens are lazy in `App.tsx`: importing one of them statically again
puts the lessons, prompts and schemas back into every first visit and fails the size check.

If a limit is in the way of work that is worth its weight, raise it in the same pull request
and say why. If the app gets lighter, lower it.
