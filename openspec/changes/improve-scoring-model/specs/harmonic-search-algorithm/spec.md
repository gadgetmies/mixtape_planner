## ADDED Requirements

### Requirement: A\* respects the tempo target curve

When a tempo target curve is supplied to A\*, the search SHALL
include the tempo-curve penalty in `g` (the cumulative cost so far)
and in the admissible heuristic's lower bound. This requirement does
not apply to `graphWalk.js` or `breadthWalk.js`.

#### Scenario: Tempo penalty contributes to A\* expansion ordering
- **WHEN** A\* compares two frontier nodes with equal property
  penalty
- **AND** node A's accumulated tempo-curve penalty is lower than
  node B's
- **THEN** node A SHALL be popped before node B
