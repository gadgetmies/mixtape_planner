# artist-spacing-window Specification

## Purpose
TBD - created by archiving change planner-artist-window-label-term. Update Purpose after archive.
## Requirements
### Requirement: Optional window inputs leave behaviour unchanged when absent
The core SHALL accept the optional `artistWindow` param, node `people` (int array) and `windowPrefix` (array of int arrays, oldest first). When `artistWindow` is absent or ≤ 1, the core SHALL skip the window check entirely. Its output SHALL then be identical to the recovered core's output for the same inputs and seed.

#### Scenario: Window 1 is a no-op
- **WHEN** `planSet` runs with `artistWindow = 1` and node `people`
- **THEN** the result equals the result without those inputs

### Requirement: No two overlapping tracks within N positions
With `artistWindow = N > 1`, no returned ordering SHALL place two nodes at positions p ≠ q with `|p − q| ≤ N` whose `people` arrays share a value. Nodes without `people` SHALL never conflict. The check SHALL apply in the greedy seed dives, the randomized dives and the depth-first branch-and-bound. The partial-chain fallback SHALL only return window-legal chains.

#### Scenario: Dives honour the window
- **WHEN** many dive-only orderings are sampled with `artistWindow = 3`
- **THEN** none places two nodes sharing a person within 3 positions

#### Scenario: Exhaustive DFS honours the window
- **WHEN** a small crate is planned to exhaustion with `artistWindow = 2`
- **THEN** every returned ordering satisfies the window, and the best one equals the best of a brute-force enumeration over window-legal orderings

#### Scenario: Partial fallback honours the window
- **WHEN** no complete ordering satisfies the window
- **THEN** the result is flagged `partial` and its chain satisfies the window

### Requirement: The window reaches back over a prefix
The core SHALL treat `windowPrefix` entries as occupying positions −1, −2, … (the last entry at −1). When placing position L ≥ 1, it SHALL reject a node that shares a person with a prefix entry within distance N. The node at position 0 SHALL never be rejected because of the prefix.

#### Scenario: Prefix blocks position 1
- **WHEN** `artistWindow = 3`, the prefix is `[[7]]` and node B has people `[7]`
- **THEN** B is never at position 1 or 2 (distances 2 and 3 from the prefix entry, both ≤ N), and may be at position 3 or later only if no other conflict applies

#### Scenario: Intro never rejected
- **WHEN** the pinned intro shares a person with the last prefix entry
- **THEN** planning proceeds with the intro at position 0

