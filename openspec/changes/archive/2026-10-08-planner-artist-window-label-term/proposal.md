## Why

`track-feature-extractor` (tfe) embeds this repo's headless set-ordering core as a vendored esbuild bundle (`apps/desktop/vendor/setplanner_core.js`). It now needs two core features that the host can't express by pruning edges:
- an **artist spacing window**: no two tracks sharing a person within N positions, which depends on the partial order
- a signed **label term**: adjacent same-label versus different-label tracks

The core's **sources are not committed anywhere** in this repo. The bundle is unminified esbuild output with per-file `// src/lib/...` markers:
- `penalties.js`, `seededRandom.js`, `pathDiversity.js`, `setPlannerCore.js`
- `walks/context.js`, `walks/search.js`, `walks/finalize.js`
- the entry `src/setPlannerEntry.js`

The `breadth` checkout holds only an **untracked, older** `src/lib/setPlannerCore.js` (197 lines, the pre-anytime `keyDist`/`bpmDiff` model) and `src/setPlannerEntry.js` (assigns only `planSet`), plus uncommitted edits. `walks/*` and `seededRandom.js` exist nowhere. Before any feature edit the sources must be recovered from the bundle, committed, and shown to rebuild the bundle byte-for-byte. Otherwise a feature diff can't be told apart from recovery drift.

This is the **`mixtape_planner` half** of a dual-repo pair. The tfe half is the change **`planner-artist-window-label-term`** in `track-feature-extractor`. It supplies the people sets and label ids, the settings and UI, the radio wiring, and re-vendors this change's build output. It depends on the tfe foundation `library-credits-identities`. This half does not; it only defines and implements the core contract.

## What Changes

- **Recover the core sources** from the vendored bundle into `src/lib/**` and `src/setPlannerEntry.js`, committed as a "recovered from vendored bundle" commit.
  - Compare with, and never overwrite, the untracked files in the `breadth` main checkout. The user's uncommitted work there is left untouched.
- **Build script.** Add esbuild as a pinned devDependency and a `build:core` script reproducing tfe's documented invocation (`--bundle --format=iife --platform=browser --target=es2020 --outfile=build/setplanner_core.js`).
  - Prove the rebuild is **byte-identical** to the vendored file, or identical modulo a documented header, **before** any feature edit.
- **Artist spacing window (core).**
  - Optional `artistWindow` (int), node `people` (int array) and `windowPrefix` (people sets before position 0).
  - Enforced in the randomized dives, the greedy seed dives, the DFS branch-and-bound and the partial-chain fallback.
  - Absent inputs mean unchanged behaviour.
- **Label term (core).**
  - Optional signed `labelWeight` and node `label`.
  - `transition(edge, fromId) = wCos·cosine + labelPenalty(from, to)`, where the penalty is |w| for a differing pair when w > 0 and for an equal pair when w < 0. Unknown labels contribute 0.
  - Never negative, so `cMin` and the DFS bounds stay admissible. Feeds the max-cost ceiling and the reported cost.
  - Not part of rating quality.
- **Tests** in the existing `src/test/*` assert style: recovery round-trip, window in every explorer, label term at zero byte-identical, non-negativity and admissibility, and cohesion versus variety on a synthetic crate.
- **README note** on the headless core, its build command, and the vendoring contract with tfe.

## Capabilities

### New Capabilities
- `headless-core-source`: the recovered core sources, the pinned esbuild build script, and the byte-identity proof against the vendored bundle.
- `artist-spacing-window`: the core's partial-order window check across all explorers and the partial fallback, with an optional prefix.
- `label-adjacency-term`: the signed, non-negative adjacent label cost in the transition hook, the bounds and the ceiling.

### Modified Capabilities
(none: this repo has no `openspec/specs/` baseline for the headless core)

## Impact

- **New files:**
  - `src/lib/seededRandom.js`, `src/lib/walks/{context,search,finalize}.js`, `src/lib/setPlannerCore.js` (recovered), `src/setPlannerEntry.js` (recovered)
  - `scripts/` or `package.json` `build:core`, and `build/` (gitignored)
  - new tests under `src/test/`
- **Possibly touched:** `src/lib/penalties.js` and `src/lib/pathDiversity.js`, if the bundle's copies differ from the committed ones. They are reconciled so the bundle rebuilds exactly, and the React app's imports keep working.
- **Dependencies:** esbuild (devDependency, pinned). The bundle stays free of third-party code; `seedrandom` stays for the React app only.
- **Consumers:** tfe re-vendors the build output (`planner-artist-window-label-term`, tfe half).
