## 1. Diversity post-processing (Planner-level, algorithm-agnostic)

- [ ] 1.1 Add `src/lib/pathDiversity.js` exposing
      `dedupeByHammingDistance(paths, D)` that returns a filtered
      list keeping the lowest-penalty representative of each
      near-duplicate cluster.
- [ ] 1.2 Wire it into the path-handling code in `src/Planner.js`
      (the `message` listener that accumulates `pathsRef.current` on
      the `breadth` branch; the equivalent post-collection step on
      `main`).
- [ ] 1.3 Default `D = max(1, Math.floor(targetLength / 4))`; allow
      override via an advanced-options input.
- [ ] 1.4 Confirm `graphWalk.js`, `breadthWalk.js`, and `astarWalk.js`
      are unchanged by this change.

## 2. Tempo chart

- [ ] 2.1 Add a second `Chart` block in the result panel of
      `Planner.js` modelled on the existing keys chart, plotting
      per-position tempo.
- [ ] 2.2 Add a reference corridor (shaded area) showing the
      `maxTempoDifference` band relative to the previous track's
      tempo.
- [ ] 2.3 Confirm the chart updates when the user selects a
      different alternative.

## 3. Expose `filterByPenalty`

- [ ] 3.1 Remove the `MINIMUM_TRACK_COUNT_FOR_PENALTIES` magic gate
      at the call sites; pass the user's preference instead.
- [ ] 3.2 Add a `Switch` control in advanced options labelled
      "Filter by per-step penalty"; default state is
      `tracks.length > 80` on first load and persists per-session
      thereafter.
- [ ] 3.3 Confirm the toggle is visible regardless of playlist size.

## 4. Documentation

- [ ] 4.1 Update `docs/algorithm-analysis.md` §5.3 to mark the
      items as implemented.
