// Post-processing helper that filters a list of candidate paths so the
// surviving ones differ from each other by at least `D` positions on
// position-indexed Hamming distance over track identity (the `id` field
// assigned in parseTracklist.js).
//
// The input is expected to be the same shape as the paths the search
// algorithms emit: `{ penalty, path: [{ id, ... }, ...] }`. The list does
// NOT need to be pre-sorted by penalty, but the caller in Planner.js sorts
// it anyway so the lowest-penalty representative of a near-duplicate
// cluster is the one already at the front.
//
// Two paths of different length are always considered diverse: the
// algorithm only emits completed paths so length differences are
// effectively never observed in practice, but treating them as diverse
// avoids accidentally dropping a path of a different target length that
// happens to share a prefix.

const trackIdentity = (track) => {
  if (track == null) return '__null__'
  if (track.id != null) return track.id
  // Fallback for tracks that lack an id (defensive — parseTracklist
  // always sets one, but the manual-edit path in Planner.js re-parses
  // freeform text and could in theory drop it).
  return `${track.artist}${track.title}`
}

export const hammingDistance = (a, b) => {
  if (!a || !b) return Infinity
  if (a.length !== b.length) return Infinity
  let d = 0
  for (let i = 0; i < a.length; ++i) {
    if (trackIdentity(a[i]) !== trackIdentity(b[i])) d++
  }
  return d
}

export const defaultDiversityThreshold = (targetLength) => Math.max(1, Math.floor(targetLength / 4))

// Greedy clustering. We rely on the caller sorting `paths` by penalty
// ascending so that the first path representing a cluster is the
// lowest-penalty one. If a later candidate is within `D` positions of any
// already-kept path, it is dropped in favour of the existing
// representative (the spec: "Lower-penalty path wins over a
// near-duplicate"). The implementation is O(N*M) on the kept-set size,
// which is fine for the UI's MAX_PATHS_TO_DISPLAY = 20.
export const dedupeByHammingDistance = (paths, D) => {
  if (!Array.isArray(paths) || paths.length === 0) return []
  const targetLength = (paths[0] && paths[0].path && paths[0].path.length) || 0
  const threshold = D != null ? D : defaultDiversityThreshold(targetLength)
  if (threshold <= 0) return paths.slice()

  const kept = []
  for (const candidate of paths) {
    if (!candidate || !Array.isArray(candidate.path)) continue
    let isDuplicate = false
    for (const existing of kept) {
      if (hammingDistance(candidate.path, existing.path) < threshold) {
        isDuplicate = true
        break
      }
    }
    if (!isDuplicate) kept.push(candidate)
  }
  return kept
}
