## ADDED Requirements

### Requirement: A\* is the default and only user-facing search algorithm

After this change, the Planner SHALL run A\* by default and SHALL NOT
expose a user-facing selector for switching to the legacy best-first
algorithm. The legacy `breadthWalk.js` module SHALL remain in the
codebase (callable by other code such as a debug panel), but the
default Generate Order flow SHALL invoke the A\* worker.

#### Scenario: Generate Order always uses A\* in the default UI
- **WHEN** the user opens the Planner and clicks Generate Order
- **THEN** the search SHALL run using the new A\* worker

#### Scenario: No user-facing algorithm selector is present
- **WHEN** the user opens the advanced-options panel in the default
  (non-debug) UI
- **THEN** no Algorithm `Select` control SHALL be present

### Requirement: The A\* algorithm is implemented in a self-contained module

The A\* implementation SHALL live in `src/lib/astarWalk.js` (algorithm)
and `src/lib/astarWorker.js` (Web Worker entry point). The
implementation SHALL NOT import from `src/lib/breadthWalk.js` and
SHALL NOT modify it.

#### Scenario: A\* module has no dependency on breadthWalk
- **WHEN** a reviewer inspects `astarWalk.js`
- **THEN** there SHALL be no `import` statement referencing
  `breadthWalk.js`

#### Scenario: breadthWalk.js is untouched by this change
- **WHEN** a reviewer diffs this change against the previous main
- **THEN** `src/lib/breadthWalk.js` SHALL appear unchanged

### Requirement: A\* frontier is a binary heap

The A\* search SHALL store its frontier in a data structure with
`O(log N)` push and pop, ordered by `f = g + h` ascending. It SHALL NOT
sort the entire frontier on each outer iteration.

#### Scenario: Push cost scales logarithmically
- **WHEN** the frontier holds N nodes
- **AND** a new child is pushed
- **THEN** the cost SHALL be `O(log N)` rather than `O(N log N)`

#### Scenario: Pop returns the minimum-`f` node
- **WHEN** the search pops a node from the frontier
- **THEN** the popped node SHALL be the one with the smallest `f`
  value currently in the frontier

### Requirement: A\* uses an admissible heuristic

The A\* search SHALL compute, for each frontier node, a heuristic `h`
that is a lower bound on the remaining penalty along any continuation.

#### Scenario: Heuristic never over-estimates
- **WHEN** the search evaluates a frontier node with cumulative
  penalty `g` and heuristic `h`
- **AND** the optimal continuation from this node has true remaining
  penalty `h*`
- **THEN** `h ≤ h*` SHALL hold for every node

#### Scenario: f is non-decreasing along any path
- **WHEN** a node with `f_parent = g_parent + h_parent` is expanded
  into a child with `f_child = g_child + h_child`
- **THEN** the relation `f_child ≥ f_parent` SHALL hold (consistency)

### Requirement: A\* frontier is bounded by a configurable beam width

The A\* search SHALL accept a beam-width parameter `K` and SHALL ensure
the frontier never exceeds `K` nodes. When the limit is reached, the
worst-`f` node SHALL be discarded to make room for a new node.

#### Scenario: Frontier stays within bound
- **WHEN** the search is configured with beam width `K`
- **AND** the search has run for any duration
- **THEN** the frontier size SHALL be at most `K`

#### Scenario: Beam discards the worst node, not the new one
- **WHEN** the frontier is at capacity `K`
- **AND** a new child with `f_new` would be pushed
- **AND** the current worst-`f` node has `f_worst`
- **THEN** if `f_new < f_worst` the new node SHALL be admitted and the
  worst node dropped; otherwise the new node SHALL be discarded

### Requirement: A\* remaining-tracks state is a bitmask

The A\* search SHALL represent the per-node "remaining tracks" set as a
fixed-size bitmask (e.g. `bigint`), supporting `O(1)` membership test
and `O(1)` removal.

#### Scenario: No array clone on child push
- **WHEN** the search pushes a child node
- **THEN** it SHALL NOT allocate a new array of remaining tracks; the
  child's remaining-set SHALL be derived from the parent's bitmask in
  `O(1)`

#### Scenario: Membership test is constant-time
- **WHEN** the search asks whether track `i` is still available at a
  node
- **THEN** the answer SHALL be obtained in `O(1)` from the node's
  bitmask

### Requirement: A\* reports via injected callbacks

The A\* algorithm SHALL receive `onPath(path)`, `onDone()`, and
`shouldStop()` from its caller. It SHALL NOT call `postMessage` or any
Web Worker API directly.

#### Scenario: New path emitted via callback
- **WHEN** the search completes a new full-length path
- **THEN** it SHALL invoke `onPath(path)` exactly once for that path

#### Scenario: Caller can request a stop
- **WHEN** the caller's `shouldStop()` returns true between expansions
- **THEN** the search SHALL invoke `onDone()` and return promptly

#### Scenario: Algorithm runs without a Web Worker
- **WHEN** the search is invoked from a Node test harness with no
  Web Worker globals
- **THEN** it SHALL execute and report paths via the provided callbacks
  without referencing `postMessage`

### Requirement: A\* supports a quality-based early stop

The A\* search SHALL accept early-stop parameters `M` (minimum
complete paths) and `X` (penalty tolerance fraction). The search SHALL
stop as soon as it has emitted at least `M` complete paths all of
which are within `X` of the best penalty found so far.

#### Scenario: Sufficient near-best paths trigger stop
- **WHEN** the search has emitted M complete paths
- **AND** each of those paths has total penalty within `X · best` of
  the best penalty seen
- **THEN** the search SHALL invoke `onDone()` and stop expanding nodes

#### Scenario: Fewer than M paths does not trigger early stop
- **WHEN** the search has emitted fewer than M complete paths
- **THEN** the search SHALL continue regardless of penalty distribution
