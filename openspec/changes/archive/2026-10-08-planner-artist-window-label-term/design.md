## Context

**Current state.**
- This worktree is branched off `breadth`, which is strictly ahead of `main` and holds `openspec/`. Its committed `src/lib/` has the React app's modules (`penalties.js`, `pathDiversity.js`, `breadthWalk.js`, …) and **no headless core**.
- The tfe vendored bundle (`track-feature-extractor/apps/desktop/vendor/setplanner_core.js`, 614 lines, last re-vendored in tfe commit `20510a91`, 2026-08-29) is unminified esbuild IIFE output with per-module markers, in this order:
  1. `penalties.js`
  2. `seededRandom.js`
  3. `walks/context.js`
  4. `pathDiversity.js`
  5. `walks/finalize.js`
  6. `walks/search.js`
  7. `setPlannerCore.js`
  8. `setPlannerEntry.js`
- esbuild strips comments, normalizes formatting, tree-shakes unused exports (the bundle's `penalties.js` section has only `saw`/`raisingSaw`/`absoluteSine`/`makeCurve`), and renames scope-hoisting collisions (`edgeQuality: edgeQuality2` in `search.js`).
- The `breadth` **main checkout** (`../mixtape_planner`) has untracked `src/lib/setPlannerCore.js` (197 lines, an older pre-anytime model with `keyDist`/`bpmDiff` soft weights and a plain DFS), untracked `src/setPlannerEntry.js` (exports only `planSet`), untracked tests (`algorithmCore.js`, `keysExtended.js`, …) and uncommitted edits to `breadthWalk.js` / tests. That is the user's in-progress work. It does **not** match the bundle.
- The core facts the features touch (from the bundle):
  - `transition(edge) = wCos·edge.cosine`, edge-only.
  - `legalEdges(last, visited, pos)` serves `greedyDive` / `randomDive`. `dfsStep` repeats the checks inline.
  - `considerPartial` records DFS partials, and `result()` falls back to the best one.
  - The prune is `sMax = q + 2·remaining − arc` (quality upper bound; +2 is the max `edgeQuality`), with the tie test `cos + remaining·cMin > bound.cos`. `cMin` is the minimum `transition` over non-excluded edges.
  - The max-cost ceiling is `transition + arcPenalty > maxCost`.
  - `finalize` reports `cost = cos + arc`.

The paired tfe change is `track-feature-extractor` **`planner-artist-window-label-term`**. It owns the data (people sets from `PeopleIndex`, label ids), settings, UI, radio wiring and re-vendoring.

Decisions are tagged **(user)** when the user confirmed them on 2026-10-02 and **(agent)** when they are inferred. Inferred decisions the user should check are marked **⚑**.

## Goals / Non-Goals

**Goals:**
- Committed, rebuildable core sources whose build reproduces the vendored bundle exactly, before any feature edit **(user)**.
- A partial-order artist spacing window in every explorer and the partial fallback.
- A signed, non-negative adjacent label cost that keeps the bounds admissible and is a no-op at 0.
- Unchanged behaviour and output when the new inputs are absent.

**Non-Goals:**
- Wiring the React app to the headless core (still `breadthWalk.js`).
- Merging or reconciling the user's uncommitted `breadth` work: compared and reported only.
- A label window, parent labels, or label in rating quality **(user / tfe D6)**.

## Decisions

### D1. Shared core contract (user: shape; agent: names)
This mirrors tfe design D1. All inputs are optional.

| Input | Where | Meaning |
|---|---|---|
| `artistWindow` | param, int | N. Absent or ≤ 1: no window check (tfe handles N = 1 by dropping edges). |
| `people` | node, int[] | The node's set of people. Absent or empty: never conflicts. |
| `windowPrefix` | param, int[][] | People sets of the tracks before position 0, oldest → newest. |
| `labelWeight` | param, number | Signed: > 0 cohesive, < 0 vary. Absent, 0 or non-finite: no term. |
| `label` | node, int | The label identity. Absent: unknown. |

### D2. Recovery is a reverse transform verified by round-trip (user: approach; agent: method)
1. Split the bundle at its `// src/...` markers into one file per module.
2. Turn each section's `var`/`function` top-level declarations back into ES module `export`s, and add the `import`s implied by cross-module references.
3. Undo esbuild's collision renames (`edgeQuality2` → the original local name). Restore the same identifiers so the output is identical.
4. For `penalties.js` and `pathDiversity.js`, **keep the committed files** when the build reproduces their sections, since tree-shaking explains the missing exports. Reconcile them only where the sections differ, keeping the React app's imports working.
5. Comments are lost in the bundle. Add a short header to each recovered file ("recovered from the tfe vendored bundle at tfe 20510a91; original comments lost") and doc comments taken from tfe `docs/architecture/set-planner.md`. esbuild strips comments, so they don't affect the output.

*Alternative:* adopt the untracked `breadth` `setPlannerCore.js`. Rejected: it is an older model, the bundle is the shipped truth, and the file is the user's uncommitted work.

### D3. Reconciling with the `breadth` checkout (user)
- Read the untracked/modified files in `../mixtape_planner` (main checkout) **read-only**, diff them against the recovered sources, and record the result in the recovery commit message and a `docs/core-recovery.md` note.
- Never copy over, stage, stash or edit anything in that checkout.
- If the user's files hold changes absent from the bundle (e.g. new tests), list them as follow-ups. They are not merged here.

### D4. Build script and output path (agent ⚑)
- Add `esbuild` as a **pinned** devDependency (exact version, no caret). The version is chosen by trying recent releases until the rebuild is byte-identical, and recorded.
- Add `"build:core": "esbuild src/setPlannerEntry.js --bundle --format=iife --platform=browser --target=es2020 --outfile=build-core/setplanner_core.js"`. The flags are exactly tfe's documented invocation.
- The **output dir is `build-core/`, not `build/`** (gitignored). `build/` is Create React App's output and `yarn build` wipes it.
- tfe's `set-planner.md` copy step is updated by the tfe half to `build-core/setplanner_core.js`. Flagged because it departs from the tfe doc's `build/` path.
- Add `"test:core"`: it bundles each `src/test/core*.js` with esbuild (`--platform=node`) and runs it under `node`. This is the existing assert-style harness without depending on CRA/jest resolution of extensionless imports.

### D5. Byte-identity proof before any feature edit (user)
- `scripts/check-core-identity.sh <path-to-vendored>` runs `build:core` and `cmp`s the output against the given vendored file. Its result is recorded in the recovery commit.
- If exact identity proves impossible (e.g. a comment banner or trailing newline differs), the only allowed difference is a **documented header**, and the script strips exactly that header before `cmp`.
- No feature task starts until this passes.

### D6. Window check over the partial order (user: rule; agent: placement)
- `context.js` builds `peopleById: Map<id, Set<int>>` and `W = artistWindow > 1 ? artistWindow : 0`.
- `conflicts(order, candidate)`: for the last `min(W, L)` entries of `order`, plus the prefix entries whose distance `L + (prefixLen − i)` is ≤ W, test intersection with `peopleById.get(candidate)`.
- It applies when placing position L ≥ 1. **A start node is never rejected** (radio's start is the on-air track).
- `legalEdges` takes the current `order` instead of only `last`, so both dives get the check. `dfsStep` checks before computing costs, so `considerPartial` and the partial fallback only ever see window-legal chains.
- When `W = 0` the check is skipped entirely, so the code path and output are unchanged.

### D7. Label term in the transition hook (user: mapping; agent: placement)
- `labelPenalty(a, b) = (la == null || lb == null) ? 0 : (w > 0 ? (la !== lb ? w : 0) : (la === lb ? −w : 0))`, so it is always ≥ 0.
- `transition(edge, fromId) = wCos·edge.cosine + labelPenalty(fromId, edge.to)`. All three call sites (the `cMin` loop over `edges[src]`, `legalEdges`, `dfsStep`) know the source id.
- `cMin` is recomputed with the term, so it stays the true per-step minimum and the tie bound stays admissible. `sMax` is untouched because the term never enters `edgeQuality`.
- With `w = 0` or absent, `labelPenalty ≡ 0`. `transition` then returns exactly `wCos·cosine`: no `+ 0` on a float path that could change a value. Implement it as a branch, not an addition of 0.

### D8. Label is cost-only (agent ⚑, mirrors tfe D6)
The term enters `cos` (reported `cost`, the tiebreak, the ceiling), never `q`/`S`. Its effect is a tiebreak whenever ratings or the curve separate candidates. This is consistent with tfe ADR 0018. The dive weights `exp(edgeQuality − arc)` are therefore unchanged; the label reaches the dives only through the ceiling.

### D9. Tests (agent)
New `src/test/core*.js` files, run by `test:core`:
- **Recovery round-trip:** `check-core-identity.sh` in CI order, first.
- **Defaults unchanged:** fixed-seed `planSet` results on 3 synthetic crates are identical with and without `artistWindow = 1` / `labelWeight = 0` / `people` / `label`.
- **Window:**
  - Every ordering from (a) seed dives, (b) `randomDive` (via `maxComplete` sampling) and (c) DFS exhaustion on a small crate satisfies the window.
  - A crate that is infeasible under the window returns a `partial` result that satisfies it.
  - The prefix blocks position 1 and position 0 is never rejected.
- **Label:**
  - Every step cost is ≥ 0 at w = ±1.
  - **Admissibility:** on small crates, exhaustive DFS with pruning returns the same top-k as an unpruned brute-force enumeration at w ∈ {−1, 0, 1}.
  - On a synthetic equal-cosine two-label crate, w > 0 ranks fewest-label-changes first and w < 0 ranks most-alternation first.
  - A higher-`S` ordering outranks a better-label one.

### D10. README (agent)
A "Headless core (used by track-feature-extractor)" section: what it is, `yarn build:core` / `test:core`, the no-third-party-code rule, and that tfe vendors `build-core/setplanner_core.js` and must never hand-edit it.

## Risks / Trade-offs

- [The esbuild version that produced the bundle is unknown] → Try releases in order and pin the first exact match. Fall back to the documented-header rule (D5) only for non-AST differences.
- [Tree-shaken exports are lost in recovery] → For `penalties.js` / `pathDiversity.js` the committed files are the source. The recovered-only modules lose nothing the bundle used.
- [Recovery touches the React app's shared modules] → Only if their sections differ. Any change is checked against the existing `src/test/*` and `yarn build`.
- [The user's untracked core diverges from the recovered one] → Compared and reported, never merged (D3).
- [The window makes the DFS slower] → The check is O(N · |people|) per step, N ≤ 8, and skipped entirely when inactive.

## Migration Plan

1. Recovery commit, then the build script commit with the identity proof.
2. Feature commits: window, then label, then tests and README.
3. tfe re-vendors from `build-core/setplanner_core.js`.
4. Rollback: revert the feature commits. The recovery commits stay useful on their own.

## Open Questions

- Which esbuild version reproduces the bundle? **Resolved:** 0.28.1 (pinned; 0.24.0 also matches), exact byte identity, no header stripped (`docs/core-recovery.md`).
- Should the user's untracked `breadth` tests be ported onto the recovered core later? Listed as a follow-up only.

## Implementation notes (agent, during apply)

- **Prefix distance (D6 vs the spec scenario wording).** The window is `|p − q| ≤ N` with prefix entries at −1, −2, …. So with `N = 3` and prefix `[[7]]`, a node with person 7 is blocked at positions 1 *and* 2 (distances 2 and 3), and first allowed at position 3. The spec scenario "Prefix blocks position 1" says "may be at position 2 or later only if no other conflict applies"; position 2 *is* such a conflict (distance 3 ≤ N). The implementation follows D6/D3 (distance ≤ N); `coreWindow.js` asserts positions 1 and 2 blocked, 0 allowed.
- **Invalid inputs.** A non-finite `artistWindow` is treated as absent; a fractional N > 1 is floored. A non-finite `labelWeight` (NaN, ±Infinity) is treated as 0. `windowPrefix` is ignored when the window is off.
- **Ids.** `transition(edge, fromId)` looks labels up by numeric node id; the `cMin` loop converts the `edges` object key with `Number(src)`, the same convention as `collectIds`.
- **`pathDiversity.js` reconciliation** changed the React app's default dedupe threshold to `floor(len/3)` and dropped the `\x01` identity separator, to match the shipped bundle (`docs/core-recovery.md`).
