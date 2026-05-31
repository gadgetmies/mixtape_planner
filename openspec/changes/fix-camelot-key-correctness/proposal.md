## Why

The Camelot key system is the core musical correctness model in this app,
but two bugs make it produce wrong results today:

1. **`keyDistance` in `src/lib/keys.js` ignores wheel wrap.** It returns
   `|t1.keyNumber - t2.keyNumber|`, so the distance from key 12 to key 1 is
   reported as 11 even though it's 1 on the circular wheel. This corrupts the
   `tooFarFromOutro` pruner in both `graphWalk.js` and `breadthWalk.js`,
   killing many valid paths that wrap around the wheel.
2. **`isSuitableKey` uses `% 11`** as an opaque hack to wrap around the
   12-position wheel. It works by accident for the current key range, but is
   unreadable and breaks if key indices ever change. It should use explicit
   circular distance.

(The previously-listed third bug — `isMinor` hard-coded to `false` for
Spotify imports — is dropped from this change. Spotify's
`audio-features` endpoint is deprecated for new and development-mode apps;
the Spotify integration is being removed entirely in
`remove-spotify-integration`.)

These are small, low-risk fixes that improve correctness immediately.

## What Changes

- Replace the raw-subtraction body of `keyDistance` with a circular distance
  on a 12-position wheel: `min(|a - b|, 12 - |a - b|)`.
- Rewrite `isSuitableKey` using the same explicit circular distance helper
  and drop the `% 11` trick.
- Extract a small `wheelDistance(a, b)` helper inside `src/lib/keys.js` so
  both helpers (and any future caller) use the same definition.

## Capabilities

### New Capabilities

- `track-key-compatibility`: rules for Camelot wheel adjacency, wheel
  distance, and mode handling between tracks.

### Modified Capabilities

(none — there are no existing specs yet.)

## Impact

- `src/lib/keys.js` — body of `isSuitableKey`, `keyDistance`; new
  `wheelDistance` helper.
- `src/test/suitableKeys.js` — existing assertions still pass; new
  cases for wheel wrap can be added.
- Behavioural change for any existing user paths: more valid wrap-around
  sequences will be returned.
