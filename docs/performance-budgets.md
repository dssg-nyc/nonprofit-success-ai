# Performance budgets

CI fails when a change goes over a limit in [`budgets.json`](../budgets.json).

| Budget | Measured, 29 Dec 2026 | Limit |
|---|---|---|
| First-load JavaScript (entry and App) | 834.3 kB | 920 kB |
| The same, gzipped | 256.6 kB | 283 kB |
| First-load CSS | 85.5 kB | 95 kB |
| `npm run test` in CI | 7 to 12 s over the last 12 runs | 45 s |
| `npm run build` in CI | 0 to 2 s over the last 12 runs | 15 s |

Sizes have about 10% headroom. Times have much more, because shared CI runners vary: they
are there to catch something badly wrong, not small drift.

Check sizes locally with
`VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=x npm run build -- --manifest && node budgets.mjs size`.
The build needs both values: without them it drops most of the app and the sizes read far too low.
The live portal loaded 834 kB when these limits were set.

If a limit is in the way of work that is worth its weight, raise it in the same pull request
and say why. If the app gets lighter, lower it.
