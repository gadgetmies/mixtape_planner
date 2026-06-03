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
```

## License

MIT
