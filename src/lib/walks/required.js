// Required tracks (tfe / harmonia openspec change set-must-include-crate): every
// complete ordering has to contain them. Built only when `required` is given, so
// a plan without it takes exactly the old code path and draws the same numbers.
//
// A chain can still hold them all only if, with `left` required tracks unplaced
// and `slots` free positions:
//   - left.length <= slots (so at equality only a required track is legal);
//   - each unplaced track is within `slots` hops of the chain's end, and the
//     nearest one within slots - (left.length - 1).
// Hop distances ignore visited tracks and position penalties, so they never
// overestimate: a chain that could be completed is never cut.

export function createRequired(ctx, ids) {
  const { n, edges, allIds, transition, excluded, maxCost, outro } = ctx
  const all = [...new Set(ids)]
  const isRequired = new Set(all)

  // Reversed usable edges, for the distance TO a track.
  const sources = new Map(allIds.map((id) => [id, []]))
  for (const src of Object.keys(edges)) {
    const from = Number(src)
    for (const edge of edges[src]) {
      if (excluded(edge) || transition(edge, from) > maxCost) continue
      if (!sources.has(edge.to)) sources.set(edge.to, [])
      sources.get(edge.to).push(from)
    }
  }
  const hopsTo = (target) => {
    const dist = new Map([[target, 0]])
    let layer = [target]
    for (let d = 1; layer.length && d < n; d++) {
      const next = []
      for (const id of layer) {
        for (const from of sources.get(id) || []) {
          if (dist.has(from)) continue
          dist.set(from, d)
          next.push(from)
        }
      }
      layer = next
    }
    return dist
  }
  const hops = new Map(all.map((id) => [id, hopsTo(id)]))
  // A pinned last track that is not required holds the last position.
  const freeOutro = outro != null && !isRequired.has(outro)
  const outroHops = freeOutro ? hopsTo(outro) : null

  const without = (left, id) => (isRequired.has(id) ? left.filter((x) => x !== id) : left)
  const nearest = (id, left) => {
    let min = Infinity
    for (const w of left) {
      const h = hops.get(w).get(id)
      if (h !== undefined && h < min) min = h
    }
    return min
  }

  // Can a chain of `length` tracks ending at `id` still place all of `left`?
  const feasible = (id, left, length) => {
    if (length === n) return left.length === 0
    if (freeOutro) {
      const h = outroHops.get(id)
      if (h === undefined || h > n - length) return false
    }
    if (!left.length) return true
    const slots = n - length - (freeOutro ? 1 : 0)
    if (left.length > slots) return false
    let min = Infinity
    for (const w of left) {
      const h = hops.get(w).get(id)
      if (h === undefined || h > slots) return false
      if (h < min) min = h
    }
    return min + left.length - 1 <= slots
  }

  // Added to a dive's draw exponent for a step that places a required track or
  // gets nearer to one; grows as the free positions run out. It changes which
  // orderings are sampled, never how they are scored.
  const pull = (from, to, left, length) => {
    if (!left.length) return 0
    if (!isRequired.has(to) && nearest(to, left) >= nearest(from, left)) return 0
    const slots = Math.max(1, n - length - (freeOutro ? 1 : 0))
    return Math.min(1, left.length / slots)
  }

  return { all, without, feasible, pull }
}
