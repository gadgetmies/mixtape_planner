## Why

The Spotify integration in this app is functionally dead and a
maintenance burden:

- **Spotify deprecated the `audio-features` endpoint on 27 Nov 2024.**
  Applications registered after that date cannot call it. Apps that
  existed before that date kept access only if they had already been
  granted "extended mode"; apps in "development mode" lost access.
  The deprecated endpoints include `audio-features`, `audio-analysis`,
  and `recommendations`.
- This is a hobby project on GitHub Pages with no realistic path to
  Spotify's current extended-access threshold (250 k MAU since May
  2025). Since Feb 2026, development-mode apps are further capped at
  5 test users and require the developer to hold a Premium
  subscription.
- The `audio-features` call is the entire point of the integration:
  it returns `key`, `mode`, `tempo`, `energy`, `danceability`,
  `valence`, `instrumentalness`. Without it, Spotify import yields
  only titles and IDs — useless for harmonic planning.
- The app's primary input path was always TSV (per the README and the
  in-app instructions). Removing Spotify simplifies the codebase
  considerably without removing a feature anyone can realistically
  use.

This change rips out the entire Spotify code path and its
dependencies, and updates the UI to make TSV the sole import flow.

## What Changes

- Remove the "Import from Spotify" button and its `onClick` handler.
- Remove the Spotify playlist-selection `Dialog` (the
  `playlistDialogOpen` state and its rendering).
- Remove all related React state: `playlistDialogOpen`,
  `selectedSpotifyPlaylist`, `spotifyPlaylistItems`,
  `importingSpotifyPlaylist`.
- Remove `initializeAndOpenSpotifyPlaylistDialog`,
  `handlePlaylistSelected`, `handleSpotifyPlaylistChange`,
  `handlePlaylistDialogClose`.
- Remove the `useEffect` that constructs the `OAuth2AuthCodePKCE`
  instance and handles the return-from-auth-server flow.
- Remove the module-level `oauth` and `spotify` variables.
- Remove the imports `SpotifyWebApi` and `OAuth2AuthCodePKCE` from
  `Planner.js`.
- Remove the dependencies `spotify-web-api-js` and
  `@bity/oauth2-auth-code-pkce` from `package.json`.
- Remove any `pitchClassToCamelotKeyNumber` references that exist
  solely to translate Spotify's pitch class into the app's key
  numbering (the helper itself can stay if it has other callers; verify
  during implementation).
- Update the README to drop the Spotify mention (if any) and clarify
  that import is TSV-only.
- Update `docs/algorithm-analysis.md` (the §3 / §5 mentions of
  Spotify-derived features) accordingly.

## Capabilities

### New Capabilities

- `track-import`: the supported ways for a user to load tracks into
  the planner.

### Modified Capabilities

(none — there is no prior `spotify-import` baseline spec to modify or
remove; the Spotify-related ADDED requirements that earlier drafts of
other changes contained have already been dropped from those changes.)

## Impact

- `src/Planner.js` — substantial removal: imports, state, handlers,
  effects, dialog rendering, button.
- `package.json` / `yarn.lock` — two dependencies removed.
- `src/lib/pitchClassToCamelotKeyNumber.js` — review and remove if
  unused after the Spotify path is gone.
- README and `docs/algorithm-analysis.md` updated.
- Behavioural: the only import path becomes TSV. Existing TSV users
  see no change.
- Bundle size: meaningful reduction — `spotify-web-api-js` plus the
  OAuth library and their transitive deps.
