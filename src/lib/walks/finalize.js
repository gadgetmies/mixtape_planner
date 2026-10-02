// Recovered from the track-feature-extractor vendored bundle
// (apps/desktop/vendor/setplanner_core.js at tfe 20510a91); the original
// comments were lost in bundling. See docs/core-recovery.md.
//
// Ranks the discovered orderings by S = routeQuality - arc (desc), cosine cost
// as the tiebreak, dedupes near-identical orderings by Hamming distance and
// shapes the top-k candidates for the host.

import { dedupeByHammingDistance, defaultDiversityThreshold } from '../pathDiversity'

export const perTransitionRatings = (order, edges) => {
  const out = []
  for (let i = 0; i < order.length - 1; i++) {
    const from = order[i]
    const to = order[i + 1]
    const edge = (edges[from] || []).find((e) => e.to === to)
    out.push(edge && typeof edge.rating === 'number' ? edge.rating : null)
  }
  return out
}

// rc = ratingCounts [2*, 3*, 4*, 5*]; the same weights as edgeQuality.
export const routeQuality = (rc, A) => rc[3] * 2 + rc[2] * 1 + rc[1] * (-1 * A) + rc[0] * (-4 * A)

export function finalize(found, ctx, stats) {
  const A = ctx.A
  const S = (r) => routeQuality(r.ratingCounts, A) - (r.arc || 0)
  found.forEach((route, i) => (route.idx = i))
  found.sort((a, b) => S(b) - S(a) || (a.cos || 0) - (b.cos || 0) || a.idx - b.idx)
  const shaped = found.map((route) => ({ ...route, path: route.order.map((id) => ({ id })) }))
  const D = ctx.hammingThreshold != null ? ctx.hammingThreshold : defaultDiversityThreshold(ctx.n)
  const deduped = dedupeByHammingDistance(shaped, D)
  const candidates = deduped.slice(0, ctx.k).map((route) => ({
    order: route.order,
    cost: (route.cos || 0) + (route.arc || 0),
    ratingCounts: route.ratingCounts,
    ratings: perTransitionRatings(route.order, ctx.edges),
  }))
  return {
    seed: ctx.seed,
    candidates,
    // Total DISTINCT orderings discovered (not just those kept for display); at
    // least the number returned. The host shows this as the growing "Found: N".
    found: Math.max(stats.found || 0, found.length),
    expanded: stats.expanded,
    timedOut: stats.timedOut,
    partial: !!stats.partial,
  }
}
