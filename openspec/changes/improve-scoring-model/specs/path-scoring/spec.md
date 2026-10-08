## ADDED Requirements

### Requirement: A\* path penalty includes a transition-smoothness term

The A\* search SHALL compute the total path penalty as the sum of
per-position curve-fit penalties **plus** an optional smoothness term
`α · |property[i] − property[i-1]|` summed over all consecutive pairs,
where `α` is a non-negative weight supplied by the caller (default
`0.5`). This requirement applies only to `src/lib/astarWalk.js`; the
legacy `graphWalk.js` and `breadthWalk.js` algorithms continue to use
their pre-existing pure curve-fit penalty.

#### Scenario: Smoothness term contributes when α > 0
- **WHEN** the A\* search compares two candidate paths with identical
  curve-fit penalties
- **AND** path A has all adjacent property values equal while path B
  has a single jump of magnitude 5
- **AND** the smoothness weight `α` is positive
- **THEN** the A\* search SHALL assign path A a lower total penalty
  than path B

#### Scenario: α = 0 disables the smoothness term
- **WHEN** the smoothness weight `α` is zero
- **THEN** the A\* total penalty SHALL equal the pure curve-fit
  penalty

#### Scenario: Legacy algorithms are unaffected
- **WHEN** the user runs Generate Order with the `best-first` or DFS
  algorithm selected
- **THEN** the path penalty SHALL be computed without the smoothness
  term, regardless of the `α` value

### Requirement: A\* supports a tempo target curve

The A\* search SHALL accept an optional tempo target curve with its
own shape, in addition to the primary property target curve. When
supplied, the tempo curve contributes a weighted per-position
deviation `β · |target_tempo[i] − track[i].tempo|` to the total
penalty. The admissible heuristic SHALL include a lower bound on the
remaining tempo-curve contribution.

#### Scenario: Tempo curve influences A\* path selection
- **WHEN** the A\* search compares two candidate paths with identical
  primary-property penalties
- **AND** path A's tempo profile closely matches the requested tempo
  curve while path B's does not
- **AND** the tempo weight `β` is positive
- **THEN** the A\* search SHALL assign path A a lower total penalty
  than path B

#### Scenario: Tempo weight β = 0 means tempo is only the pairwise filter
- **WHEN** `β` is zero
- **THEN** tempo SHALL NOT contribute to the A\* total penalty; the
  pairwise tempo filter SHALL still be applied

#### Scenario: Heuristic remains admissible with the tempo term
- **WHEN** the A\* search evaluates `f = g + h` for any frontier node
  under a non-zero tempo weight
- **THEN** `h` SHALL include a per-position minimum-over-remaining
  lower bound for the tempo-curve contribution, so that `h` does not
  over-estimate the true remaining cost

### Requirement: A\* uses an extended tempo-ratio set

The A\* tempo-difference helper SHALL evaluate compatibility across
the ratio set `{1, 2, 1/2, 3/2, 2/3, 4/3, 3/4}` and return the minimum
percentage deviation across them. The legacy
`calculateTempoDifference` used by `graphWalk.js` and `breadthWalk.js`
SHALL remain unchanged.

#### Scenario: A\* treats 80 BPM and 120 BPM as mixable
- **WHEN** the A\* helper is called with tempos 80 and 120
- **THEN** the returned tempo difference SHALL be 0% (matched at
  ratio 3/2)

#### Scenario: Legacy helper still reports 80 vs 120 as a 33% difference
- **WHEN** the legacy `calculateTempoDifference` is called with
  tempos 80 and 120
- **THEN** the returned tempo difference SHALL match its pre-change
  behaviour (~33%)
