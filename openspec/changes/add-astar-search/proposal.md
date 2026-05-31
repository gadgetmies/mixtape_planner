## Why

The existing `src/lib/breadthWalk.js` is greedy best-first search with no
admissible heuristic, an unbounded frontier sorted by full-array
`Array.prototype.sort` on every iteration, and remaining-tracks state
cloned via `R.without` for every child push. The result is poor scaling
and inconsistent quality.

Rather than rewriting `breadthWalk.js` in place — which would make
review, rollback, and A/B comparison harder — this change **adds a new
algorithm in a new file** (`src/lib/astarWalk.js`) and exposes it as a
selectable alternative in the Planner UI. Bug fixes that apply to the
existing best-first search are tracked separately in
`fix-search-algorithm-bugs`; this change does not modify
`breadthWalk.js`.

The new algorithm is a bounded-beam A\* with a binary-heap frontier, an
admissible heuristic, a bitmask remaining-tracks set, and injected
callbacks.

## What Changes

- Add `src/lib/astarWalk.js` — A\* / beam search implementation.
- Add `src/lib/heap.js` (or pull in `heap-js`) for the binary-heap
  frontier.
- Add `src/lib/trackSet.js` for the `bigint` bitmask remaining-tracks
  set.
- Add `src/lib/astarWorker.js` — thin Web Worker entry point that
  imports `astarWalk` and wires `postMessage` to the algorithm's
  injected `onPath` / `onDone` / `shouldStop` callbacks.
- In `src/Planner.js`, wire Generate Order to the new A\* worker as
  the default (and only) user-facing algorithm. The legacy
  `breadthWalk.js` is left in the codebase but no longer reachable
  from the default UI.
- Expose the new algorithm's tunables (`beamWidth`, `minPaths`,
  `penaltyTolerance`) in advanced options.

(A 3-way developer selector covering DFS, best-first, and A\* with
comparison stats is added separately in
`add-debug-algorithm-selector`, gated behind a `?debug=1` URL
parameter.)

## Capabilities

### New Capabilities

(none new — this change refines the existing `harmonic-search-algorithm`
capability added by `fix-search-algorithm-bugs`.)

### Modified Capabilities

- `harmonic-search-algorithm`: add A\* / beam-search semantics, the heap
  frontier requirement, the bitmask remaining-set requirement, the
  callback-based reporting requirement, and the quality-based early
  stop. These requirements apply to the new algorithm; the existing
  best-first algorithm in `breadthWalk.js` is grandfathered.

## Impact

- New files: `src/lib/astarWalk.js`, `src/lib/heap.js` (or new
  dependency), `src/lib/trackSet.js`, `src/lib/astarWorker.js`.
- `src/Planner.js` — algorithm selector + new tunables in advanced
  options; conditional worker dispatch.
- Untouched: `src/lib/breadthWalk.js`, `src/lib/graphWalk.js` (other
  than the unrelated bug fixes in `fix-search-algorithm-bugs`).
- Behavioural: users get a noticeably faster algorithm by default;
  switching back to `best-first` keeps the existing behaviour available
  for comparison.

See `design.md` for the rationale, the heuristic admissibility
argument, and the trade-offs of the beam cap.
