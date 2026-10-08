## ADDED Requirements

### Requirement: The legacy DFS is callable from a worker

The system SHALL provide `src/lib/graphWalkWorker.js`, a thin Web
Worker wrapper around `src/lib/graphWalk.js`'s `graphWalk` function,
so the DFS algorithm can be invoked off the main thread. The wrapper
SHALL NOT modify the DFS algorithm itself.

#### Scenario: DFS worker invocation
- **WHEN** the debug panel selects `dfs` and Generate Order is
  clicked
- **THEN** a fresh worker is constructed from
  `src/lib/graphWalkWorker.js` and invoked with the standard search
  parameters
- **AND** the worker SHALL post a single `done` message containing
  the resulting paths array when `graphWalk` resolves

#### Scenario: DFS worker can be cancelled
- **WHEN** the debug panel is showing a running DFS search
- **AND** the developer triggers the cancellation control
- **THEN** the DFS worker SHALL be terminated and no further
  messages SHALL be processed

#### Scenario: src/lib/graphWalk.js is unchanged by this change
- **WHEN** a reviewer diffs this change
- **THEN** `src/lib/graphWalk.js` SHALL appear unchanged
