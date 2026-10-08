## ADDED Requirements

### Requirement: Alternative paths shown in the UI are pairwise diverse

The system SHALL post-process the paths emitted by any search algorithm
so that the alternatives shown in the result panel are pairwise
distinct by at least `D` tracks (Hamming distance over the
position-indexed sequence), where `D` defaults to
`max(1, targetLength / 4)`. The post-processing SHALL happen in
`Planner.js`, not inside any search algorithm.

#### Scenario: Two near-identical paths are not both shown
- **WHEN** the active search algorithm emits two candidate paths that
  differ in only one position
- **THEN** at most one of them SHALL appear in the displayed
  alternatives list

#### Scenario: Diverse paths are all shown
- **WHEN** the active search algorithm emits N candidate paths each
  differing from all others in at least `D` positions
- **THEN** all N SHALL appear in the displayed alternatives list
  (up to the configured maximum)

#### Scenario: Lower-penalty path wins over a near-duplicate
- **WHEN** the active search algorithm emits two candidate paths that
  differ in fewer than `D` positions
- **AND** path A has the lower total penalty
- **THEN** path A SHALL be retained and path B SHALL be discarded

#### Scenario: Works for any algorithm
- **WHEN** the user switches between the DFS, best-first, and A\*
  algorithms
- **THEN** the diversity post-processing SHALL apply to all of them
  identically; the algorithm files themselves SHALL NOT be modified
  for this requirement

### Requirement: The result panel shows a tempo chart

The result panel SHALL display a chart of per-position tempo for the
selected path, in the same style as the existing key chart, with the
configured `maxTempoDifference` corridor drawn as a reference band
around each transition.

#### Scenario: Tempo chart updates when alternative is selected
- **WHEN** the user clicks a different alternative-result button
- **THEN** the tempo chart updates to show the newly selected path's
  per-position tempo

### Requirement: Per-step penalty filter is user-configurable

The system SHALL expose a toggle in the advanced-options panel that
controls whether the search applies the per-step penalty tolerance
filter, independent of playlist size. The magic
`minimumTrackCountForPenalties` threshold SHALL be removed from the
Planner code path.

#### Scenario: Toggle defaults to on for large playlists
- **WHEN** the user loads a playlist with more than 80 tracks and has
  not previously interacted with the toggle
- **THEN** the "Filter by per-step penalty" toggle SHALL default to
  on

#### Scenario: Toggle is available for small playlists
- **WHEN** the user loads a playlist with fewer than 80 tracks
- **THEN** the "Filter by per-step penalty" toggle SHALL still be
  present in the advanced-options panel and SHALL respect the user's
  selection
