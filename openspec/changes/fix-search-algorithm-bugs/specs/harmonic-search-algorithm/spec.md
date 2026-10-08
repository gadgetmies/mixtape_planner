## ADDED Requirements

### Requirement: Branch-and-bound prune uses the bound that includes the current node

The DFS search SHALL compare the *post-addition* cumulative penalty (which
includes the current node's contribution) against the best known full-path
penalty when deciding to prune. It SHALL NOT prune against a stale
pre-addition bound.

#### Scenario: Prune fires when current penalty exceeds the best known
- **WHEN** the search is expanding a node whose cumulative penalty
  (including the node's own contribution) already equals or exceeds the
  penalty of the best complete path found so far
- **THEN** the search SHALL not descend further from this node

#### Scenario: Prune does not fire when only the parent bound exceeds the best
- **WHEN** the parent's cumulative penalty alone is greater than the best
  known, but the search has not yet committed to a specific child
- **THEN** the prune SHALL be evaluated using the cumulative penalty that
  includes the candidate child's contribution

### Requirement: Seeded runs are reproducible

The system SHALL produce identical search results given identical inputs
and the same numeric seed.

#### Scenario: Same seed, same result
- **WHEN** the user runs Generate Order twice with the same playlist,
  parameters, intro/outro, and seed value
- **THEN** the returned set of paths SHALL be identical in order and content

#### Scenario: Different seeds produce different exploration orders
- **WHEN** the user runs Generate Order twice with the same playlist and
  parameters but different seed values
- **THEN** the order in which candidate tracks are explored SHALL differ

#### Scenario: Shuffle is implemented with a single RNG instance
- **WHEN** the search initialises its candidate ordering from the seed
- **THEN** it SHALL construct exactly one seeded RNG instance per run and
  apply an unbiased shuffle (e.g. Fisher–Yates), rather than passing a
  random comparator to `Array.prototype.sort`

### Requirement: Batch iteration of frontier nodes does not drop siblings on a single prune

The best-first search SHALL process every node in a frontier batch
independently. An early-exit decision (pruning, no-suitable-tracks,
target-length reached, too-far-from-outro) for one node MUST NOT
terminate processing of the remaining nodes in the same batch.

#### Scenario: One node prunes, others continue
- **WHEN** a batch of N nodes is being processed
- **AND** one node hits an early-exit condition
- **THEN** the remaining N − 1 nodes SHALL still be processed in the same
  batch

#### Scenario: All nodes prune
- **WHEN** every node in a batch hits an early-exit condition
- **THEN** the batch completes normally and the outer loop continues to the
  next iteration

### Requirement: Search state is fresh on every invocation

The search SHALL NOT retain mutable state from a previous run. Counters,
caches, and best-so-far records SHALL be local to a single invocation.

#### Scenario: Two back-to-back runs with the same input
- **WHEN** the user runs Generate Order twice in succession with identical
  inputs
- **THEN** the second run SHALL behave as if no previous run had occurred

#### Scenario: Two runs with different inputs
- **WHEN** the user runs Generate Order with input A, then with input B
- **THEN** the second run's pruning decisions SHALL NOT be influenced by
  best-penalty records from run A

### Requirement: Sort comparators are deterministic and transitive

The system SHALL NOT use random or otherwise non-transitive comparators
with `Array.prototype.sort`. Tiebreakers SHALL be deterministic.

#### Scenario: Equal-penalty paths sort consistently
- **WHEN** two completed paths have equal total penalty
- **THEN** their relative order in the returned list SHALL be determined by
  a deterministic tiebreaker (e.g. a stable property of the path), not by
  random chance
