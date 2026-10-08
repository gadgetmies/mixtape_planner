# label-adjacency-term Specification

## Purpose
TBD - created by archiving change planner-artist-window-label-term. Update Purpose after archive.
## Requirements
### Requirement: Signed label weight is a no-op at zero
The core SHALL accept an optional `labelWeight` param and node `label` field. When `labelWeight` is absent, 0 or non-finite, the transition cost SHALL be exactly `wCos·cosine` (no added term). The output SHALL be identical to the recovered core's output for the same inputs and seed.

#### Scenario: Zero weight with labels
- **WHEN** `planSet` runs with `labelWeight = 0` and labelled nodes
- **THEN** the result equals the result without `labelWeight` and without labels

### Requirement: Non-negative adjacent label penalty
With `labelWeight = w ≠ 0`, the per-step transition cost from node a to node b SHALL increase by:
- `w`, when w > 0 and both labels are known and differ
- `−w`, when w < 0 and both labels are known and equal

It SHALL otherwise increase by 0. The penalty SHALL never be negative. It SHALL apply to adjacent positions only.

#### Scenario: Cohesive ranking
- **WHEN** a synthetic crate with equal cosine costs, no ratings and two labels is planned with w = +1
- **THEN** the top candidate has the minimum number of adjacent label changes

#### Scenario: Variety ranking
- **WHEN** the same crate is planned with w = −1
- **THEN** the top candidate has the minimum number of adjacent same-label pairs

#### Scenario: Unknown label
- **WHEN** either node of a step has no `label`
- **THEN** that step's label penalty is 0

### Requirement: Bounds stay admissible with the label term
The label penalty SHALL be included in the per-step cost used for the minimum per-step cost (`cMin`), the cost tie bound, the max-cost ceiling and the reported `cost`. It SHALL NOT enter rating quality or the objective `S`. Pruned search SHALL return the same top-k orderings as an unpruned enumeration on small crates for w ∈ {−1, 0, +1}.

#### Scenario: Pruning matches brute force
- **WHEN** a 6-node labelled crate is planned to exhaustion at w = +1
- **THEN** its top-k equals the top-k of a brute-force enumeration ranked by (S desc, cost asc)

#### Scenario: Ratings outrank labels
- **WHEN** ordering A has a higher S than ordering B but more label changes, at w = +1
- **THEN** A ranks above B

