# headless-core-source Specification

## Purpose
TBD - created by archiving change planner-artist-window-label-term. Update Purpose after archive.
## Requirements
### Requirement: Core sources are recovered from the vendored bundle and committed
The repository SHALL contain the headless core sources `src/setPlannerEntry.js`, `src/lib/setPlannerCore.js`, `src/lib/seededRandom.js`, `src/lib/walks/context.js`, `src/lib/walks/search.js` and `src/lib/walks/finalize.js`. They SHALL be recovered from the `track-feature-extractor` vendored bundle and committed in a dedicated "recovered from vendored bundle" commit before any feature change. `src/lib/penalties.js` and `src/lib/pathDiversity.js` SHALL remain the shared sources. They SHALL be changed only where the bundle's sections differ, and the React app's imports SHALL keep working. The recovery SHALL NOT modify, stage or overwrite any file in the user's `breadth` main checkout. Its untracked core files SHALL only be compared and the differences recorded.

#### Scenario: Recovered modules present
- **WHEN** the recovery commit is checked out
- **THEN** every module marked in the vendored bundle has a committed source file

#### Scenario: User's checkout untouched
- **WHEN** recovery is complete
- **THEN** `git status` of the `breadth` main checkout is unchanged from before recovery

### Requirement: A pinned esbuild script rebuilds the bundle byte-identically
The repository SHALL provide a `build:core` script using a pinned esbuild devDependency with tfe's documented flags (`--bundle --format=iife --platform=browser --target=es2020`). It SHALL write `build-core/setplanner_core.js`. The rebuild at the recovery commit SHALL be byte-identical to the vendored bundle, or identical after stripping one documented header. An identity check script SHALL verify this, and its result SHALL be recorded before any feature edit. The bundle SHALL contain no third-party code.

#### Scenario: Identity check passes at recovery
- **WHEN** the identity check runs against tfe's vendored `setplanner_core.js` at the recovery commit
- **THEN** it reports a byte-identical match, or a match modulo the documented header

#### Scenario: Build output does not collide with the React build
- **WHEN** `yarn build` (Create React App) runs after `build:core`
- **THEN** `build-core/setplanner_core.js` still exists

### Requirement: Core tests run under node
The repository SHALL provide a `test:core` script that runs the headless core tests (`src/test/core*.js`, assert style) under node without Create React App. It SHALL fail on any assertion failure.

#### Scenario: Test run
- **WHEN** `yarn test:core` runs on a green tree
- **THEN** it exits 0

