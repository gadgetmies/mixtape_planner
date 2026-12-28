# Mixtape Planner

A web app that reorders tracks from a tracklist into a sequence of harmonically compatible transitions, optimizing for musical key relationships and energy flow.

**Try it live:** [gadgetmies.github.io/mixtape_planner](https://gadgetmies.github.io/mixtape_planner/)

![Screenshot](./screenshot.png)

## Features

- **Harmonic mixing** — reorders tracks so adjacent tracks are musically compatible based on their keys (using the Camelot / musical key wheel system)
- **Energy-aware** — factors track energy levels into the ordering to create natural flow
- **Path diversity** — offers different ordering algorithms for varied results
- **Visual tracklist** — view your reorganized playlist with an interactive chart

## Usage

1. Go to the app
2. Click **Import / Edit TSV** in the sidebar
3. Paste a tab-separated block with columns `Artist`, `Title`, `Tempo`, `Key` (and any other columns)
4. Click **Parse** to load the tracklist
5. Click **Solve** to reorder the tracks harmonically

## Algorithm

The planner uses a graph walk algorithm that models tracks as nodes and transitions as edges weighted by harmonic compatibility and energy penalties. Read the full analysis in [docs/algorithm-analysis.md](docs/algorithm-analysis.md).

## Headless core (used by track-feature-extractor)

`src/setPlannerEntry.js` and `src/lib/setPlannerCore.js` + `src/lib/walks/*` are a
headless, synchronous set-ordering core: JSON in, JSON out, with no Worker, DOM or
`postMessage`. [track-feature-extractor](https://github.com/gadgetmies/track-feature-extractor)
(tfe) runs it in an embedded V8 through the globals `planSet(params)`,
`planStart(params)` and `planStep(sliceMs)`. The web UI here still uses
`breadthWalk.js`. The sources were recovered from tfe's vendored bundle; see
[docs/core-recovery.md](docs/core-recovery.md).

```bash
yarn build:core   # -> build-core/setplanner_core.js (pinned esbuild, IIFE, es2020)
yarn test:core    # node tests: src/test/core*.js
scripts/check-core-identity.sh ../track-feature-extractor/apps/desktop/vendor/setplanner_core.js
```

Rules:

- **No third-party code in the bundle.** The core imports only `src/lib/*`. It uses
  the in-repo `seededRandom.js`, not `seedrandom`, which stays for the React app.
- **tfe vendors `build-core/setplanner_core.js` unchanged** as
  `apps/desktop/vendor/setplanner_core.js` and never hand-edits it. To change
  planner behaviour, edit the sources here, run `yarn build:core`, and copy the file.
  `check-core-identity.sh` proves that a vendored copy equals the current build.

Optional inputs (all absent means the original behaviour, byte-for-byte):

| Input | Where | Meaning |
|---|---|---|
| `artistWindow` | param, int | No two tracks sharing a person within N positions. Absent or ≤ 1: off. |
| `people` | node, int[] | The node's people. Absent or empty: never conflicts. |
| `windowPrefix` | param, int[][] | People sets of the tracks before position 0, oldest first. Position 0 is never rejected. |
| `labelWeight` | param, number | Signed adjacent label cost: > 0 cohesive (a label change costs `w`), < 0 vary (a repeat costs `|w|`). Absent or 0: off. Cost-only, so ratings still win. |
| `label` | node, int | The node's label id. Absent: unknown, costs 0. |
| `required` | param, int[] | Node ids that every complete ordering contains. When none can hold them all, the result is `partial` and keeps as many of them as possible, then the longest chain. Absent or empty: off. |

## Tech Stack

- React 17
- Material-UI
- ApexCharts (for visualization)
- Ramda (functional utilities)
- Create React App

## Development

```bash
yarn install
yarn start        # dev server at localhost:3000
yarn test         # run tests
yarn build        # production build
yarn build:core   # headless core bundle (see above)
yarn test:core    # headless core tests
```

## License

MIT
