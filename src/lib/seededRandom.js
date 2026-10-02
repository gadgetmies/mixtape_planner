// Recovered from the track-feature-extractor vendored bundle
// (apps/desktop/vendor/setplanner_core.js at tfe 20510a91); the original
// comments were lost in bundling. See docs/core-recovery.md.
//
// Dependency-free seeded PRNG for the headless core (the bundle must carry no
// third-party code, so the React app's `seedrandom` is not used here):
// xmur3 string hash -> 32-bit seed -> mulberry32 generator in [0, 1).

export const xmur3 = (str) => {
  let h = 1779033703 ^ str.length
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return h >>> 0
  }
}

export const mulberry32 = (a) => () => {
  a |= 0
  a = (a + 1831565813) | 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// A reproducible rng() for any seed value (numbers and strings alike).
export const makeSeededRng = (seed) => mulberry32(xmur3(String(seed))())
