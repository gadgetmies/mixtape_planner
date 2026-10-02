# Headless core: recovery from the vendored bundle

The headless set-ordering core (`src/setPlannerEntry.js`, `src/lib/setPlannerCore.js`,
`src/lib/seededRandom.js`, `src/lib/walks/{context,search,finalize}.js`) was never
committed here. Its only surviving copy was the esbuild bundle that
track-feature-extractor (tfe) vendors at `apps/desktop/vendor/setplanner_core.js`
(last re-vendored in tfe `20510a91`, 614 lines, unchanged on tfe `main` since).
OpenSpec change `planner-artist-window-label-term`, task group 1.

## Method

1. Split the bundle at its `// src/...` markers (8 sections: `penalties`,
   `seededRandom`, `walks/context`, `pathDiversity`, `walks/finalize`,
   `walks/search`, `setPlannerCore`, `setPlannerEntry`).
2. Rewrote each section as an ES module: top-level `var` -> `export const`,
   `function` -> `export function`, imports added for every cross-module reference.
   The import order reproduces the bundle's module order.
3. Undid the one esbuild collision rename: `edgeQuality: edgeQuality2` in
   `search.js` is the destructured `edgeQuality` shadowing `context.js`'s export.
4. Comments: esbuild keeps comments inside object patterns/literals and before
   `case` clauses, so the comments in `buildContext`'s parameter destructuring,
   the `makeCurve` `case 'rising'` comment and the `finalize` `found:` comment are
   the originals. All other comments are lost; each recovered file has a recovery
   header plus new doc comments placed only where esbuild drops them (verified by
   the byte-identity check).

## Shared modules reconciled

The bundle's `penalties.js` section is the committed file tree-shaken
(`penaltyFn` / `normalizedSine` unused) -- **unchanged**.

The bundle's `pathDiversity.js` section differed from the committed file in two
places; the committed file was changed to match the bundle (the bundle is the
shipped truth and the section must rebuild exactly):

| | committed (`breadth` 06928aa) | bundle / now |
|---|---|---|
| `defaultDiversityThreshold` | `floor(len / 4)` | `floor(len / 3)` (tfe `7744a5d0`, "stronger diversity threshold") |
| id-less `trackIdentity` fallback | `` `${artist}\x01${title}` `` | `` `${artist}${title}` `` |

Effect on the React app: its default Hamming dedupe is slightly stronger
(e.g. 20-track paths: D 5 -> 6). The `\x01` separator only matters for tracks
without an `id`, which `parseTracklist` always sets; re-adding it is a possible
follow-up (it would change the bundle bytes, not the core's behaviour, since
core nodes always carry ids). `src/test/pathDiversity.js` was updated to the
`/3` threshold.

`src/test/pathDiversity.js` also had a pre-existing failure on the base commit
(the "lower-penalty wins" scenario expected the default D = 1 to collapse a
1-position difference, contradicting the explicit-D scenario); fixed in its own
commit by passing D = 2.

## Comparison with the `breadth` main checkout (read-only)

`../mixtape_planner` (branch `breadth`, the user's in-progress work) was only
read; its `git status` was identical before and after.

- **Untracked `src/lib/setPlannerCore.js` (197 lines)** is an older, pre-anytime
  model, not the shipped core:
  - one plain randomized DFS that collects up to `maxComplete = 5000` complete
    routes, ranked by **ascending total cost** only (no rating objective, no
    `edgeQuality`/`S`, no branch-and-bound, no dives, no diverse pool, no partial
    fallback, no `avoidStrength`/`excludeTwoStar`/`maxMixCost`);
  - `transition = wCos*cosine + wKey*keyDist + wBpm*bpmDiff` (the recovered core
    has cosine only; key/BPM became hard edge filters, tfe ADR 0019);
  - uses third-party `seedrandom` (the recovered core has the in-repo
    `seededRandom.js`);
  - arcs support only named curves (no explicit `targets`);
  - no `planStart`/`planStep`; returns `{candidates:[{order,cost}], found, expanded, timedOut}`.
  It shares `makeCurve`/`collectIds`/arc normalisation nearly verbatim (and the
  original destructuring comments, which confirm the recovered ones).
- **Untracked `src/setPlannerEntry.js`** assigns only `globalThis.planSet`
  (the recovered entry also assigns `planStart` / `planStep`). Its header comment
  was reused in the recovered entry.
- **Untracked tests** `algorithmCore.js`, `keysExtended.js`, `parseTracklist.js`,
  `pathToTSV.js`, `penalties.js` cover the React app's modules
  (`breadthWalk` helpers, `keys`, `parseTracklist`, `pathToTSV`, `penalties`);
  none touches the headless core. **Follow-up (not merged here):** they could be
  committed alongside the user's `breadthWalk.js` / `generateTracks.js` /
  `pathDiversity.js` test edits; the modified `src/test/pathDiversity.js` there
  still asserts the `/4` threshold and has the same "lower-penalty wins" bug.

Nothing from the main checkout was copied, staged, stashed or edited.

## Build and byte-identity proof

- `esbuild` is an exact-pinned devDependency: **0.28.1** (the version in tfe's
  root `package-lock.json` at `20510a91`). 0.24.0 (tfe's current root
  `node_modules`) also reproduces the bundle exactly; 0.28.1 was pinned.
- `yarn build:core` = `esbuild src/setPlannerEntry.js --bundle --format=iife
  --platform=browser --target=es2020 --outfile=build-core/setplanner_core.js`
  (tfe's documented flags; output in `build-core/`, gitignored, because Create
  React App's `yarn build` wipes `build/`).
- Proof, at the recovery commit, before any feature edit:

  ```
  $ scripts/check-core-identity.sh ../track-feature-extractor/apps/desktop/vendor/setplanner_core.js
  esbuild 0.28.1
    build-core/setplanner_core.js  19.6kb
  IDENTICAL: .../build-core/setplanner_core.js == .../apps/desktop/vendor/setplanner_core.js
  ```

  Exact byte identity (`cmp`); the documented-header fallback was not needed,
  so the script strips nothing.
- `yarn test:core` bundles each `src/test/core*.js` for node with the same
  esbuild and runs it; `src/test/coreDefaults.js` pins fixed-seed `planSet`
  results of three synthetic crates (unrated, rated, rated + arc) recorded from
  the recovered core.
