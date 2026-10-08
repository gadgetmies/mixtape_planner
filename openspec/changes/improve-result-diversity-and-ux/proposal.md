## Why

Three small but visible UX problems remain after the correctness and
algorithm changes:

1. **Returned paths are near-duplicates.** The UI exposes N alternative
   results as buttons (`Planner.js`), but the paths all come from the
   same DFS branch (on `main`) or the same best-first prefix (on
   `breadth`), typically differing only in the last few tracks. The
   "alternatives" feature isn't giving the user real alternatives.
2. **No tempo visualisation in the result chart.** The result panel
   shows the property curve and the key sequence, but not tempo.
   Tuning `maxTempoDifference` is essentially blind — users can't see
   whether the chosen path makes large tempo jumps.
3. **`filterByPenalty` is hidden behind a magic threshold.** It is
   silently gated on `tracks.length > minimumTrackCountForPenalties`
   (80) in `Planner.js:37`. Users on smaller playlists never get the
   benefit and have no way to opt in.

This change addresses all three **without modifying the search
algorithm files**. Diversity is applied as a post-processing step on
the paths array in `Planner.js` (algorithm-agnostic). The tempo chart
and the filter toggle are pure UI changes.

## What Changes

- Add a `dedupeByHammingDistance(paths, D)` helper in
  `src/lib/pathDiversity.js`. Wire it into `Planner.js` so that
  whichever algorithm emits paths, the post-processing pass ensures
  the displayed alternatives differ by at least `D` tracks (default
  `D = max(1, targetLength / 4)`).
- Add a tempo chart to the result panel of `Planner.js`, matching the
  existing key chart in layout, with the per-step
  `maxTempoDifference` band drawn as a reference.
- Remove the `minimumTrackCountForPenalties` magic threshold in
  `Planner.js`. Add an explicit "Filter by per-step penalty" toggle in
  advanced options, defaulted to on when `tracks.length > 80` for
  back-compat but always exposed and overridable.

## Capabilities

### New Capabilities

- `result-presentation`: how the UI surfaces alternative paths and
  per-result visualisations.

### Modified Capabilities

(none — the diversity step is post-processing in `Planner.js`, not in
the algorithm, so `harmonic-search-algorithm` is not modified.)

## Impact

- New file: `src/lib/pathDiversity.js`.
- `src/Planner.js` — wires diversity post-processing into the path-
  emitted callback; adds tempo chart; removes magic threshold; adds
  toggle.
- Untouched: `src/lib/graphWalk.js`, `src/lib/breadthWalk.js`,
  `src/lib/astarWalk.js`.
- Behavioural: the result buttons now show genuinely different paths
  regardless of which algorithm produced them; users can opt into
  per-step penalty filtering at any playlist size.
