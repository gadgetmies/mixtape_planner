## 1. Remove the Spotify code path from Planner.js

- [ ] 1.1 Delete the "Import from Spotify" `Button` and its
      `onClick` handler.
- [ ] 1.2 Delete the playlist-selection `Dialog` and its
      `DialogTitle` / `DialogContent` / `DialogActions` blocks.
- [ ] 1.3 Delete the React state hooks `playlistDialogOpen`,
      `selectedSpotifyPlaylist`, `spotifyPlaylistItems`,
      `importingSpotifyPlaylist`.
- [ ] 1.4 Delete the handler functions
      `initializeAndOpenSpotifyPlaylistDialog`,
      `handlePlaylistSelected`, `handleSpotifyPlaylistChange`,
      `handlePlaylistDialogClose`.
- [ ] 1.5 Delete the `useEffect` that constructs the
      `OAuth2AuthCodePKCE` instance and handles
      `isReturningFromAuthServer`.
- [ ] 1.6 Delete the module-level `let oauth` and `let spotify`
      variables.
- [ ] 1.7 Delete the imports `SpotifyWebApi` and
      `OAuth2AuthCodePKCE` from `Planner.js`.

## 2. Remove dependencies

- [ ] 2.1 Remove `spotify-web-api-js` from `package.json`
      dependencies.
- [ ] 2.2 Remove `@bity/oauth2-auth-code-pkce` from `package.json`
      dependencies.
- [ ] 2.3 Run `yarn install` to refresh `yarn.lock`.
- [ ] 2.4 Run `yarn build` and confirm the bundle still builds.

## 3. Clean up helpers

- [ ] 3.1 Search for usages of
      `src/lib/pitchClassToCamelotKeyNumber.js`. If the only caller
      was the Spotify import block (which it likely is), delete the
      file. Otherwise leave it.
- [ ] 3.2 Search for any other dead imports in `Planner.js` left
      behind by the removal (e.g. an unused `Dialog` import).

## 4. Documentation

- [ ] 4.1 Update the README: remove any "Import from Spotify"
      reference; clarify that the only import path is TSV.
- [ ] 4.2 Update `docs/algorithm-analysis.md`: remove the §3.2
      "isMinor hard-coded for Spotify imports" item; remove any
      mention of importing `loudness`, `acousticness`, `liveness`,
      or `time_signature` from Spotify.

## 5. Verification

- [ ] 5.1 Manually load the app; confirm only the "Import / Edit
      TSV" affordance is present.
- [ ] 5.2 Paste a known-good TSV; confirm parsing and ordering
      still work end-to-end.
- [ ] 5.3 Confirm `git grep -i spotify` returns no source-file
      matches (matches in this docs/changelog file are fine).
