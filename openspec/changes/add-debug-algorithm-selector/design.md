## Context

After `add-astar-search`, the Planner has one path: Generate Order →
A\* worker. That is the right shape for end users but useless for
A/B-comparing algorithms during tuning. We need a developer-only
affordance.

Three search algorithms exist in the codebase:

- `src/lib/graphWalk.js` — recursive DFS with B&B. Lives on `main`
  and `breadth`. Not wired into a worker on the `breadth` branch.
- `src/lib/breadthWalk.js` — best-first search in a Web Worker.
  Wired up on `breadth`, but no longer the default after
  `add-astar-search`.
- `src/lib/astarWalk.js` — new A\* / beam search. Default after
  `add-astar-search`.

This change adds a debug panel that lets a developer pick which of
the three runs, and surfaces per-run stats for comparison.

## Goals / Non-Goals

**Goals:**

- Provide a developer-only 3-way algorithm selector that does not
  clutter the default UI.
- Make the selection easy to enable (a URL param) and easy to share
  with collaborators (paste the same URL).
- Report comparable per-run stats: wall-clock duration, number of
  paths returned, best penalty.
- Run all three algorithms off the main thread for fair comparison.

**Non-Goals:**

- This change does NOT modify the algorithms themselves.
- This change does NOT add side-by-side execution. Only one
  algorithm runs per Generate Order click.
- This change does NOT introduce a separate dev build or env var.

## Decisions

### 1. URL parameter `?debug=1` as the gate

A query string is the lightest-weight discoverable mechanism:

- No build change required — works against the deployed GitHub Pages
  site.
- Shareable: paste the URL to a collaborator and they get the same
  view.
- Easy to revoke: drop the query string (or clear the debug session
  flag via a "Disable debug" button).

We persist the active state in `sessionStorage` under
`mixtape_planner.debug` so a page reload survives without
re-appending `?debug=1`. The flag clears with the tab.

A keyboard shortcut or hidden gesture would be cuter but less
discoverable for a hobby project. An env-var build flag would be
invisible to anyone using the deployed app.

### 2. DFS needs a worker wrapper

`graphWalk.js` is currently called inline from `Planner.js` on `main`
(blocks render) and is not wired at all on `breadth`. Comparing it
to A\* fairly requires running it off the main thread, so we add
`src/lib/graphWalkWorker.js` — a thin wrapper that calls
`graphWalk.graphWalk(...)` inside the worker and posts the resulting
paths array as a single `done` message.

`graphWalk.graphWalk` is async and returns paths only on completion
(unlike best-first / A\* which stream). That is fine for a debug
tool — the developer waits for the timeout, sees a single final
result, and reads the stats. We do not retrofit streaming into
`graphWalk.js` for this change.

### 3. Stats block

After each Generate Order, the debug stats block shows:

```
Algorithm:      A*
Wall-clock:     2.4s   (of 3.0s budget)
Paths returned: 7
Best penalty:   42.1
```

Wall-clock measured from worker construction to either the `done`
message or the timeout cutoff, whichever fires first. Best penalty
read from the lowest-penalty path in the returned list.

Persisting a history of past runs (compare run 1 vs run 2) would be
useful but is more than this change. Future addition.

### 4. Why "debug" rather than "advanced"

Calling it "Advanced" suggests the algorithm picker is just another
knob — users might twiddle it and end up confused about why their
results differ from a friend's. Calling it "Debug" signals that this
is a developer tool not intended for normal use, and gating it on a
URL parameter reinforces that.

## Risks / Trade-offs

- **`graphWalk.js` in a worker may misbehave.** The recursive
  `setImmediate`-driven iteration was authored against the main
  thread polyfill. Web Workers do not have `setImmediate` natively;
  `workerize-loader` ships a polyfill that should suffice, but we
  will verify.
- **Default-mode users may discover and use `?debug=1`.** That is
  fine — the worst they get is the picker and a stats block. We do
  not change correctness for anyone.
- **`sessionStorage` persistence can confuse**: a developer enables
  debug mode in tab A, opens tab B from a bookmark, and sees no
  picker. Document this in the in-app debug-mode hint text.
- **Comparison fairness:** the three algorithms have different early-
  stop semantics. The stats block measures observed wall-clock and
  paths-returned, not work done. That is what a developer cares
  about, but we should mention it in the design doc so nobody draws
  wrong conclusions.
