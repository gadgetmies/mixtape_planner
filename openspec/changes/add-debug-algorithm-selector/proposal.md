## Why

After `add-astar-search` lands, A\* is the default and only user-facing
algorithm. That is the right call for end users, but it removes the
ability to A/B-compare algorithms on real playlists — exactly the
ability we need while A\* is new and the scoring model is being
tuned.

We want a developer-only affordance that:

- Lets a developer pick which algorithm (`graphWalk.js` DFS,
  `breadthWalk.js` best-first, or `astarWalk.js` A\*) runs for a given
  Generate Order click.
- Reports comparison metrics (wall-clock, paths found, best penalty)
  so we can see whether a tuning change actually helps.
- Does not clutter the normal UI — end users continue to see only
  Generate Order with A\* under the hood.

The natural mechanism is a URL parameter (`?debug=1`) gating an extra
panel in advanced options.

**Depends on** `add-astar-search` for the A\* worker.

## What Changes

- Read a `debug` flag from the URL on Planner mount; persist it for
  the session in `sessionStorage` so reloads survive without
  re-adding the query string.
- When `debug` is true, render an "Algorithm" `Select` in the
  advanced-options panel with values `dfs`, `best-first`, `astar`
  (default `astar`).
- Wire the Generate Order button to dispatch to the worker matching
  the current selection.
- Wrap the legacy DFS (`src/lib/graphWalk.js`) in a thin worker
  (`src/lib/graphWalkWorker.js`) so it can run off the main thread
  for fair comparison. The DFS algorithm itself is not modified.
- When `debug` is true, render a per-run "Stats" block above the
  result chart showing: selected algorithm, wall-clock duration, total
  paths returned, best penalty. The block updates after each
  Generate Order completes.

## Capabilities

### New Capabilities

- `debug-tools`: developer-only affordances surfaced behind a
  `?debug=1` URL parameter.

### Modified Capabilities

- `harmonic-search-algorithm`: in debug mode, the selected algorithm
  determines which worker runs. The default-mode requirement from
  `add-astar-search` (A\* only, no selector) remains true when debug
  mode is off.

## Impact

- New file: `src/lib/graphWalkWorker.js` (thin DFS worker wrapper).
- `src/Planner.js` — debug-flag detection, conditional Select, stats
  block, conditional dispatch.
- Untouched: `src/lib/graphWalk.js`, `src/lib/breadthWalk.js`,
  `src/lib/astarWalk.js` themselves.
- Behavioural for end users: no visible change — A\* still runs on
  every Generate Order.
- Behavioural for developers: with `?debug=1` in the URL, the
  Planner gains an algorithm picker and a stats panel.

See `design.md` for the rationale around `?debug=1`, the
sessionStorage decision, and the DFS-in-a-worker trade-offs.
