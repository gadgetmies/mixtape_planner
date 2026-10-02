## 1. Recover the core sources (before any feature edit)

- [x] 1.1 Copy tfe's `apps/desktop/vendor/setplanner_core.js` (at tfe `main`, last re-vendored in `20510a91`) into the scratch area. Split it at its `// src/...` markers into the 8 module sections.
- [x] 1.2 Recreate `src/lib/seededRandom.js`, `src/lib/walks/context.js`, `src/lib/walks/search.js`, `src/lib/walks/finalize.js`, `src/lib/setPlannerCore.js` and `src/setPlannerEntry.js` as ES modules:
  - `export`s and `import`s restored.
  - esbuild collision renames undone (e.g. `edgeQuality2`).
  - A recovery header and doc comments added (design D2).
- [x] 1.3 Diff the bundle's `penalties.js` / `pathDiversity.js` sections against the committed files. Keep the committed files where the rebuild matches, and reconcile only real differences, keeping the React app's imports and `src/test/pathDiversity.js` green.
- [x] 1.4 Read-only: diff `../mixtape_planner` (breadth main checkout) untracked `src/lib/setPlannerCore.js`, `src/setPlannerEntry.js` and the untracked tests against the recovered sources. Record the differences in `docs/core-recovery.md`. Do not modify, stage or stash anything there, and confirm its `git status` is unchanged afterwards.
- [x] 1.5 Commit as "recovered from vendored bundle (tfe 20510a91)".

## 2. Build script and byte-identity proof

- [x] 2.1 Add `esbuild` as an exact-pinned devDependency. Pick the version by trying releases until the rebuild matches, and record it.
- [x] 2.2 Add `build:core` (tfe's flags, `--outfile=build-core/setplanner_core.js`) and add `build-core/` to `.gitignore`.
- [x] 2.3 Add `scripts/check-core-identity.sh <vendored-path>`: it runs `build:core` and `cmp`s the output. It strips only a documented header if exact identity is impossible.
- [x] 2.4 Run the check against tfe's vendored file. It must report identity. Record the command, the esbuild version and the result in `docs/core-recovery.md` and the commit message. **Gate: no task in groups 3–5 starts until this passes.**
- [x] 2.5 Add `test:core` (esbuild-bundle each `src/test/core*.js` for node and run it). Add `src/test/coreDefaults.js` with fixed-seed `planSet` snapshots of 3 synthetic crates (unrated, rated, rated + arc) taken from the recovered core.

## 3. Artist spacing window

- [x] 3.1 `walks/context.js`: parse `artistWindow`, node `people` and `windowPrefix`. Build `peopleById` and a `conflicts(order, candidate)` helper (design D6). It is inactive when the window is ≤ 1.
- [x] 3.2 `walks/search.js`: make `legalEdges` take the current order and apply `conflicts` for L ≥ 1, so the greedy and randomized dives get the check. `dfsStep` checks it before computing costs, so partials stay window-legal.
- [x] 3.3 Tests `src/test/coreWindow.js`:
  - Window 1 / absent equals the 2.5 snapshots.
  - The window holds in sampled dives, in exhaustive DFS (best equals brute force over legal orderings) and in the partial fallback on an infeasible crate.
  - The prefix blocks position 1, and position 0 is never rejected.

## 4. Label term

- [x] 4.1 `walks/context.js`: parse `labelWeight` and node `label`. Add `labelPenalty(a, b)`, which is ≥ 0, and `transition(edge, fromId)`. It branches so that w = 0 / absent returns exactly `wCos·cosine`.
- [x] 4.2 `walks/search.js`: pass the source id at all three `transition` call sites (`cMin`, `legalEdges`, `dfsStep`). The ceiling, the tie bound and the reported cost then include the term; `edgeQuality` / `S` stay untouched.
- [x] 4.3 Tests `src/test/coreLabel.js`:
  - w = 0 with labels equals the 2.5 snapshots.
  - Every step cost is ≥ 0 at w = ±1.
  - Pruned exhaustive top-k equals a brute-force enumeration at w ∈ {−1, 0, 1} on 6-node crates.
  - Cohesion versus variety on a synthetic equal-cosine two-label crate.
  - A higher-`S` ordering outranks a better-label ordering.
  - An unknown label adds 0.

## 5. Docs and handoff to tfe

- [x] 5.1 README: add a "Headless core (used by track-feature-extractor)" section with `yarn build:core`, `yarn test:core`, the no-third-party-code rule, the new inputs (`artistWindow`, `people`, `windowPrefix`, `labelWeight`, `label`), and the rule that tfe vendors `build-core/setplanner_core.js` unchanged.
- [x] 5.2 Tell the tfe half (`track-feature-extractor` `planner-artist-window-label-term`) the final commit and that its `set-planner.md` copy step must use `build-core/`.
- [x] 5.3 Clean the history into atomic commits: recovery, build script, window, label, docs.
- [x] 5.4 `yarn test:core` and the existing `src/test/*` green. Final bundle byte-identity recorded: `check-core-identity.sh` against the newly vendored tfe file after re-vendoring.
