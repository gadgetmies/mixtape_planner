## 1. Support libraries

- [ ] 1.1 Add `src/lib/heap.js` — a minimal binary heap supporting
      `push`, `pop`, `peek`, and `replaceWorst`; alternatively add
      `heap-js` as a dependency.
- [ ] 1.2 Add a small smoke test: insert a sequence; pop in sorted
      order; bounded mode discards the worst entry.
- [ ] 1.3 Add `src/lib/trackSet.js` — `bigint` bitmask helpers
      (`create`, `has`, `without`, `forEach`) for sets sized by
      `tracks.length`.
- [ ] 1.4 Test the bitmask against the existing `R.without` behaviour
      for small track counts (≤ 32).

## 2. A\* algorithm module

- [ ] 2.1 Add `src/lib/astarWalk.js` exposing
      `run({ tracks, intro, outro, targetLength, penalties, tolerance,
      maxTempoDifference, useConservativeKeyTransitions, seed,
      filterByPenalty, beamWidth, minPaths, penaltyTolerance,
      onPath, onDone, shouldStop })`.
- [ ] 2.2 Implement the admissible heuristic `h(pos, remaining)` per
      the design doc.
- [ ] 2.3 Implement the main loop: heap-driven pop, expand
      key/tempo-compatible children, push with `f = g + h`, apply the
      beam cap on push.
- [ ] 2.4 Apply the quality-based early stop using `minPaths` and
      `penaltyTolerance`.
- [ ] 2.5 Check `shouldStop()` between expansions; invoke `onDone()`
      and return promptly when true.
- [ ] 2.6 Add a unit assertion that `h` is a lower bound on the
      remaining penalty for a hand-constructed example.
- [ ] 2.7 Add a tiny end-to-end test: a 6-track synthetic playlist
      with a known-optimal path; the algorithm returns that path.

## 3. Web Worker wrapper

- [ ] 3.1 Add `src/lib/astarWorker.js` that imports `astarWalk`,
      wires `postMessage` callbacks for `onPath` and `onDone`, and
      maintains a worker-side `stopped` flag exposed via
      `shouldStop`.
- [ ] 3.2 Handle a `stop` inbound message by setting `stopped = true`.

## 4. Planner integration

- [ ] 4.1 In `src/Planner.js`, wire the Generate Order button to the
      new A\* worker. Do NOT add a user-facing algorithm selector —
      that lives in `add-debug-algorithm-selector`.
- [ ] 4.2 Render the new tunables (`beamWidth`, `minPaths`,
      `penaltyTolerance`) in advanced options.
- [ ] 4.3 Confirm the legacy `breadthWalk.js` module is still
      importable (used by the debug change), even though it is no
      longer the default.

## 5. Verification

- [ ] 5.1 Confirm `git diff src/lib/breadthWalk.js` is empty for this
      change.
- [ ] 5.2 Manually run Generate Order on a known playlist; confirm
      A\* produces a result.
- [ ] 5.3 Update `docs/algorithm-analysis.md` to describe the new
      algorithm.
