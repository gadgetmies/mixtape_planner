## Why

Today's scoring model has three musical blind spots:

1. **No smoothness term.** Path penalty is the sum of L1 deviations from the
   target curve at each position. Two paths with identical curve fit but
   very different track-to-track jumps score the same — even though
   listeners feel the jumps strongly.
2. **Tempo is only a pairwise filter.** `calculateTempoDifference` enforces
   that consecutive tracks are within `maxTempoDifference`, but there is no
   notion of a *tempo arc* across the set ("rise from 120 to 130 over
   30 tracks"). DJs commonly want one.
3. **Tempo ratios are limited to 1× and 2×.** The current
   `calculateTempoDifference` only considers the normal and double/half-time
   interpretations. An 80→120 transition (1.5×, very mixable) currently
   scores 33% off and is filtered out.

(Previously this change also added time-signature filtering and pulled
extra audio features like `loudness`, `acousticness`, `liveness`. Those
items depended on Spotify's `audio-features` endpoint, which is being
removed in `remove-spotify-integration`, so they are dropped here. The
TSV import format already accepts arbitrary property columns, so a user
who wants those features in the future can include them in their TSV.)

This change applies these improvements **only to the new A\* algorithm**
introduced in `add-astar-search`. The existing `graphWalk.js` and
`breadthWalk.js` keep their current scoring model.

**Depends on** `add-astar-search` for the algorithm and worker
scaffolding.

## What Changes

- Extend `src/lib/astarWalk.js` to accept and apply a transition-
  smoothness weight `α` (default 0.5), contributing
  `α · |property[i] − property[i-1]|` per step.
- Extend `src/lib/astarWalk.js` to accept a tempo target curve and weight
  `β` (default 0.3), contributing a per-position deviation
  `β · |target_tempo[i] − track[i].tempo|` to the total penalty. The
  admissible heuristic includes a lower bound on the remaining tempo
  contribution.
- Extend the tempo-distance helper used by the A\* algorithm to consider
  ratios `{1, 2, 1/2, 3/2, 2/3, 4/3, 3/4}` and take the minimum. The
  legacy helper used by `graphWalk.js` / `breadthWalk.js` is forked, not
  modified, to avoid inadvertent behaviour change.

## Capabilities

### New Capabilities

- `path-scoring`: the penalty / scoring model for a candidate path under
  the new A\* algorithm.

### Modified Capabilities

- `harmonic-search-algorithm`: A\* respects the new scoring model. The
  existing best-first algorithm in `breadthWalk.js` and the DFS in
  `graphWalk.js` are unaffected.

## Impact

- `src/lib/astarWalk.js` — penalty computation, tempo-distance helper
  fork.
- `src/Planner.js` — UI for smoothness weight and tempo target curve.
- Untouched: `src/lib/graphWalk.js`, `src/lib/breadthWalk.js`,
  `src/lib/penalties.js` (shared file, only additive changes if needed).
- Behavioural: A\* produces more musical-feeling results and admits
  looser tempo ratios that today's algorithms filter out; legacy
  algorithms behave identically to before.

See `design.md` for the rationale and the back-of-envelope on weight
defaults.
