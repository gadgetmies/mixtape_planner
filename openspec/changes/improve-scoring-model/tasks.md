## 1. Smoothness term (A\* only)

- [ ] 1.1 Extend the penalty computation in `src/lib/astarWalk.js` to
      accept and apply a smoothness weight `α`.
- [ ] 1.2 Expose `α` in the advanced-options UI (Slider 0..2,
      default 0.5), gated on Algorithm = A\*.
- [ ] 1.3 Add a small unit assertion in the A\* test harness: with
      `α > 0`, a path with one large jump beats a smoothly-graded
      path only if its curve fit is sufficiently better.
- [ ] 1.4 Confirm `graphWalk.js` and `breadthWalk.js` are unchanged.

## 2. Tempo target curve (A\* only)

- [ ] 2.1 Add a second target-curve selector in `Planner.js` for
      tempo, plus the same chart preview, gated on Algorithm = A\*.
- [ ] 2.2 Extend the worker payload sent to the A\* worker to
      include `tempoTarget: { fn, args }` and `tempoWeight: β`.
- [ ] 2.3 Extend the A\* penalty computation to add the tempo
      contribution.
- [ ] 2.4 Extend the A\* admissible heuristic to include the
      per-position min-over-remaining lower bound for the tempo
      contribution.

## 3. Tempo-ratio extension (A\* only)

- [ ] 3.1 Add an A\*-local `calculateTempoDifferenceAstar(t1, t2)`
      covering the ratio set `{1, 2, 1/2, 3/2, 2/3, 4/3, 3/4}`. Use
      it only from `astarWalk.js`.
- [ ] 3.2 Add a unit assertion: 80 vs 120 returns 0%; 60 vs 120
      returns 0%; 120 vs 130 returns ~7.7%.
- [ ] 3.3 Confirm `graphWalk.js` and `breadthWalk.js` continue to
      use the unchanged legacy `calculateTempoDifference`.

## 4. Documentation

- [ ] 4.1 Update `docs/algorithm-analysis.md` §5.1 to mark the
      relevant improvements as implemented, noting that they apply
      to A\* only.
