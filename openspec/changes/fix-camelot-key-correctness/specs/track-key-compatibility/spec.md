## ADDED Requirements

### Requirement: Wheel distance is circular

The system SHALL compute the distance between two Camelot key numbers as the
shorter arc on a 12-position circular wheel.

#### Scenario: Distance for keys on the same side of the wheel
- **WHEN** the system computes wheel distance between key numbers 1 and 4
- **THEN** the result is 3

#### Scenario: Distance that wraps across the seam
- **WHEN** the system computes wheel distance between key numbers 12 and 1
- **THEN** the result is 1

#### Scenario: Distance between opposite ends of the wheel
- **WHEN** the system computes wheel distance between key numbers 1 and 7
- **THEN** the result is 6

#### Scenario: Distance between identical keys
- **WHEN** the system computes wheel distance between two tracks with the
  same key number
- **THEN** the result is 0

### Requirement: Key compatibility uses circular adjacency

The system SHALL treat two tracks as harmonically compatible when their
Camelot wheel distance is at most 1, optionally requiring the same mode
when conservative key transitions are enabled.

#### Scenario: Adjacent keys on opposite sides of the seam are compatible
- **WHEN** the system checks compatibility between key 12 and key 1
- **THEN** the tracks are reported as compatible regardless of mode (when
  conservative transitions are disabled)

#### Scenario: Non-adjacent keys are not compatible
- **WHEN** the system checks compatibility between key 1 and key 3
- **THEN** the tracks are reported as not compatible

#### Scenario: Conservative mode rejects diagonal transitions
- **WHEN** conservative key transitions are enabled
- **AND** the system checks compatibility between a key 1A track and a
  key 2B track
- **THEN** the tracks are reported as not compatible

#### Scenario: Conservative mode allows same-number mode swap
- **WHEN** conservative key transitions are enabled
- **AND** the system checks compatibility between a key 5A track and a
  key 5B track
- **THEN** the tracks are reported as compatible

### Requirement: A single source of truth for wheel distance

The system SHALL expose one wheel-distance function from
`src/lib/keys.js` that is reused by `isSuitableKey`, `keyDistance`, and any
future caller, so adjacency rules cannot drift between modules.

#### Scenario: Distance helpers agree
- **WHEN** the wheel-distance helper and `keyDistance` are called for the
  same pair of tracks with conservative mode disabled
- **THEN** they return the same numerical distance
