# Performance budgets

CI fails when a change goes over a limit in [`budgets.json`](../budgets.json).

| Budget | Measured, 29 Dec 2026 | Limit |
|---|---|---|
| First-load JavaScript (entry and App) | 366.7 kB | 405 kB |
| The same, gzipped | about 115 kB | 127 kB |
| First-load CSS | 85.5 kB | 95 kB |
| `npm run test` in CI | 7 to 12 s over the last 12 runs | 45 s |
| `npm run build` in CI | 0 to 2 s over the last 12 runs | 15 s |

Sizes have about 10% headroom. Times have much more, because shared CI runners vary: they
are there to catch something badly wrong, not small drift.

Check sizes locally with `npm run build -- --manifest && node budgets.mjs size`.

If a limit is in the way of work that is worth its weight, raise it in the same pull request
and say why. If the app gets lighter, lower it.
