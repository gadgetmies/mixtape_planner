## ADDED Requirements

### Requirement: Debug mode is activated via a URL parameter

The Planner SHALL recognise the URL query parameter `debug=1` on
mount. When present, debug mode SHALL be activated for the current
browser session, and the active state SHALL persist across page
reloads within the same tab.

#### Scenario: Loading the Planner with ?debug=1 enables debug mode
- **WHEN** the user navigates to the Planner with `?debug=1` in the
  URL
- **THEN** debug mode SHALL be active and the debug affordances
  SHALL render

#### Scenario: Debug mode survives a page reload
- **WHEN** debug mode is active in a tab
- **AND** the user reloads the page without the query parameter
- **THEN** debug mode SHALL remain active for that tab

#### Scenario: Debug mode does not leak across tabs
- **WHEN** debug mode is active in tab A
- **AND** the user opens the Planner in a new tab B without the
  query parameter
- **THEN** debug mode SHALL NOT be active in tab B

#### Scenario: Debug mode can be disabled
- **WHEN** debug mode is active
- **AND** the user clicks the "Disable debug" affordance shown by
  the debug panel
- **THEN** debug mode SHALL be cleared for the current tab and the
  debug affordances SHALL no longer render until the page is loaded
  again with `?debug=1`

### Requirement: Debug mode exposes a 3-way algorithm selector

When debug mode is active, the Planner SHALL render an Algorithm
`Select` in the advanced-options panel with the values `dfs`,
`best-first`, and `astar`, defaulting to `astar`. The selected value
SHALL determine which search worker runs on the next Generate Order
click.

#### Scenario: Selecting DFS dispatches to the DFS worker
- **WHEN** debug mode is active and the user selects `dfs`
- **AND** clicks Generate Order
- **THEN** the search SHALL run using the DFS worker wrapping
  `src/lib/graphWalk.js`

#### Scenario: Selecting best-first dispatches to the legacy worker
- **WHEN** debug mode is active and the user selects `best-first`
- **AND** clicks Generate Order
- **THEN** the search SHALL run using the legacy `breadthWalk.js`
  worker

#### Scenario: Selecting A\* dispatches to the A\* worker
- **WHEN** debug mode is active and the user selects `astar`
- **AND** clicks Generate Order
- **THEN** the search SHALL run using the A\* worker introduced by
  `add-astar-search`

### Requirement: Debug mode shows per-run comparison statistics

When debug mode is active, the Planner SHALL display a stats block
after each Generate Order completes (or times out). The block SHALL
include at minimum: the selected algorithm name, wall-clock duration,
number of paths returned, and the best (lowest) penalty among the
returned paths.

#### Scenario: Stats appear after a completed run
- **WHEN** debug mode is active and a Generate Order run completes
  (either naturally or via timeout)
- **THEN** a Stats block SHALL render showing algorithm,
  wall-clock duration, paths returned, and best penalty

#### Scenario: Stats update across runs
- **WHEN** the developer runs Generate Order multiple times with
  different algorithm selections
- **THEN** the Stats block SHALL reflect the most recent run's
  values

### Requirement: Default-mode behaviour is unchanged

When debug mode is NOT active, the Planner SHALL behave exactly as
specified by `add-astar-search`: A\* runs on every Generate Order,
and no algorithm selector or stats block is rendered.

#### Scenario: No debug affordances in default mode
- **WHEN** the user loads the Planner without `?debug=1` and with no
  prior debug-mode flag stored for the tab
- **THEN** no Algorithm `Select`, "Disable debug" button, or Stats
  block SHALL be present in the UI
