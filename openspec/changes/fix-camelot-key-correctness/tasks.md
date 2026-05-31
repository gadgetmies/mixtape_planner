## 1. Wheel distance helper

- [ ] 1.1 Add `wheelDistance(a, b)` to `src/lib/keys.js` returning
      `min(|a - b|, 12 - |a - b|)`.
- [ ] 1.2 Add unit assertions for `wheelDistance` covering: same key
      (0), adjacent on each side of the seam (1), opposite-end pair (6),
      mid-wheel pair (3).

## 2. Fix `keyDistance` and `isSuitableKey`

- [ ] 2.1 Rewrite `keyDistance` to use `wheelDistance` plus the
      conservative-mode mode-swap surcharge.
- [ ] 2.2 Rewrite `isSuitableKey` using `wheelDistance(...) <= 1`; remove
      the `% 11` expression.
- [ ] 2.3 Verify existing `src/test/suitableKeys.js` assertions still pass.
- [ ] 2.4 Add assertions covering wrap-around adjacency (12⇄1) for both
      conservative and non-conservative modes.

## 3. Confirm planner behaviour

- [ ] 3.1 Run a Generate Order pass on a small playlist that includes
      tracks straddling the wheel seam; confirm the `tooFarFromOutro`
      pruner no longer drops valid wrap-around paths.
- [ ] 3.2 Update `docs/algorithm-analysis.md` to mark the relevant items
      as fixed (or remove them from the prioritised list).
