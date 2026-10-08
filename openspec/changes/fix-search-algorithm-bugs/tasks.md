## 1. Fix DFS branch-and-bound off-by-one

- [ ] 1.1 In `src/lib/graphWalk.js`, change the prune condition at line 111
      to compare the locally computed `currentPenalty` (which already
      includes this node's contribution) against `bestRoute.penalty`.
- [ ] 1.2 Confirm with a tiny synthetic playlist (e.g. 8 tracks, target 4)
      that the number of expanded nodes drops vs the pre-fix baseline.

## 2. Fix the seeded shuffle

- [ ] 2.1 In `src/lib/graphWalk.js`, construct the RNG once
      (`const rng = seedrandom(String(seed))`) and apply Fisher–Yates to
      the candidate array.
- [ ] 2.2 Apply the same fix in `src/lib/breadthWalk.js`.
- [ ] 2.3 Add a small assertion: running the search twice with the same
      seed produces an identical sequence of expanded tracks (or
      identical paths).

## 3. Fix `return` vs `continue` in best-first iterate

- [ ] 3.1 In `src/lib/breadthWalk.js:126`, replace `return` with
      `continue` so that pruning one node does not abandon the rest of
      the batch.
- [ ] 3.2 In `src/lib/breadthWalk.js:159`, replace `return` with
      `continue` for the same reason.
- [ ] 3.3 Verify with a logging counter that the number of nodes
      processed per outer iteration is now close to the requested batch
      size of 100 (instead of collapsing toward 1).

## 4. Move module state into `run`

- [ ] 4.1 In `src/lib/breadthWalk.js`, move `foundPaths` and
      `lowestPenalties` from module scope (lines 16–17) into local
      variables inside `run`.
- [ ] 4.2 Confirm two successive worker invocations with different
      inputs produce results that depend only on those inputs.

## 5. Replace random sort tiebreakers

- [ ] 5.1 In `src/lib/breadthWalk.js:190`, replace
      `Math.random() - 0.5` with a deterministic tiebreaker (e.g. compare
      track ids or a stable hash of the path tail).
- [ ] 5.2 In `src/Planner.js:764`, apply the same replacement.

## 6. Documentation

- [ ] 6.1 Update `docs/algorithm-analysis.md`: mark the fixed items in
      §2.2, §3.2, and §6 (quick wins) accordingly.
