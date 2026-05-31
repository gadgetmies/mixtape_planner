## ADDED Requirements

### Requirement: Tracks are imported via TSV only

The system SHALL provide exactly one way to import a playlist: pasting
a tab-separated-values block into the import text field and clicking
Parse. The system SHALL NOT offer a third-party music-service
integration (Spotify or otherwise) for track import.

#### Scenario: TSV import remains functional
- **WHEN** the user pastes a valid TSV (headers
  `Artist | Title | Tempo | Key | …property columns…`) and clicks
  Parse
- **THEN** the system SHALL parse the TSV into the tracks list and
  populate the property dropdown with the supplied property column
  names

#### Scenario: No Spotify-related UI is present
- **WHEN** the user opens the Planner
- **THEN** the UI SHALL NOT show an "Import from Spotify" button,
  a Spotify playlist-selection dialog, or any OAuth-related affordance

#### Scenario: No Spotify code or dependency remains
- **WHEN** a reviewer searches the codebase for `spotify-web-api-js`,
  `@bity/oauth2-auth-code-pkce`, `SpotifyWebApi`, or `OAuth2AuthCodePKCE`
- **THEN** no source file SHALL import or reference any of them
- **AND** `package.json` SHALL NOT list `spotify-web-api-js` or
  `@bity/oauth2-auth-code-pkce` as dependencies
