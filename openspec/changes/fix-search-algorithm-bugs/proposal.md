## Why

Four correctness bugs in the search algorithms produce wrong, slow, or
non-reproducible behaviour. None of them require an architectural change to
fix.

1. **DFS branch-and-bound prune is off by one** — `src/lib/graphWalk.js:111`
   compares `node.currentPenalty` (cumulative penalty *before* this node's
   contribution) against `bestRoute.penalty`, when the locally computed
   `currentPenalty` (including this node) is the correct bound. The search
   descends one extra ply beyond the bound on every prune — exponential
   overhead at depth.

2. **Seeded shuffle does nothing** — both `graphWalk.js:152` and
   `breadthWalk.js:109` use
   `tracks.sort(() => seedrandom(seed) - 0.5)`. `seedrandom(seed)`
   constructs a new RNG instance each comparator call and returns an object;
   `obj - 0.5` is `NaN`. The comparator never indicates an order, so no
   shuffle happens. The `seed` UI control is effectively dead.

3. **`return` should be `continue` in `breadthWalk.js`** —
   `breadthWalk.js:126` and `breadthWalk.js:159` `return` out of the entire
   `iterate(paths, outro)` function on a single pruned node, dropping every
   remaining node in a batch of up to 100. This collapses the effective
   batch size to ~1 whenever pruning fires and is the single biggest perf
   bug in the best-first search.

4. **Module-level mutable state in `breadthWalk.js`** — `foundPaths` and
   `lowestPenalties` (`breadthWalk.js:16-17`) live at module scope and are
   never reset between runs. It happens to work because the UI constructs a
   fresh `new worker()` per Generate click, but the day someone reuses the
   worker or imports the module twice, prior runs poison later ones.

5. **Non-transitive sort comparators** — `breadthWalk.js:190` and
   `Planner.js:764` both use `Math.random() - 0.5` as a sort tiebreaker.
   This is undefined behaviour for `Array.prototype.sort` and can produce
   inconsistent orderings.

These are small, contained changes that improve correctness, performance,
and reproducibility.

## What Changes

- Use the post-addition `currentPenalty` in the DFS B&B prune check.
- Replace the broken shuffle with a single seeded RNG and Fisher–Yates.
- Replace `return` with `continue` in the two early-exit branches of
  `iterate` in `breadthWalk.js`.
- Move `foundPaths` and `lowestPenalties` to local state inside `run`.
- Replace `Math.random() - 0.5` tiebreakers with a stable tiebreaker (e.g.
  a deterministic key derived from the track).

## Capabilities

### New Capabilities

- `harmonic-search-algorithm`: correctness and reproducibility requirements
  for the search engine, independent of which algorithm (DFS or best-first)
  is in use.

### Modified Capabilities

(none.)

## Impact

- `src/lib/graphWalk.js` — prune comparison; shuffle initialisation.
- `src/lib/breadthWalk.js` — `return` → `continue`; module state moved into
  `run`; shuffle initialisation; tiebreaker.
- `src/Planner.js` — tiebreaker in the path-list sort.
- Behaviour: the seed control becomes meaningful again; best-first throughput
  improves substantially under pruning; DFS prunes more aggressively without
  losing valid paths; results are reproducible for a given seed.
