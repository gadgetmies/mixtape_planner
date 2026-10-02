// Brute-force reference for the headless core tests: enumerates every legal
// length-n ordering of a crate with the same cost model as the core
// (edges/exclusions, intro/outro, max-cost ceiling, artist window, label term,
// arcs omitted) and ranks it by (S desc, cost asc). No pruning, no search.
import { routeQuality } from '../../lib/walks/finalize'

export const sharesPerson = (a, b) => !!a && !!b && a.some((p) => b.includes(p))

// Does `order` satisfy the artist window N (with optional prefix)?
export const windowOk = (order, nodes, N, prefix = []) => {
  const people = new Map(nodes.map((node) => [node.id, node.people]))
  const placed = [...prefix, ...order.map((id) => people.get(id))]
  const offset = prefix.length
  for (let q = offset + 1; q < placed.length; q++) {
    for (let p = Math.max(0, q - N); p < q; p++) {
      if (sharesPerson(placed[p], placed[q])) return false
    }
  }
  return true
}

export const labelPenaltyOf = (nodes, w) => {
  const labels = new Map(nodes.filter((node) => node.label != null).map((node) => [node.id, node.label]))
  return (a, b) => {
    const la = labels.get(a)
    const lb = labels.get(b)
    if (!w || la == null || lb == null) return 0
    if (w > 0) return la !== lb ? w : 0
    return la === lb ? -w : 0
  }
}

// Every legal complete ordering with its cost/S, ranked like the core.
export const enumerate = (params) => {
  const {
    nodes,
    edges,
    n,
    weights = {},
    avoidStrength = 1,
    excludeTwoStar = false,
    maxMixCost,
    intro,
    outro,
    artistWindow,
    windowPrefix = [],
    labelWeight = 0,
  } = params
  const wCos = weights.cosine != null ? weights.cosine : 0
  const maxCost = maxMixCost == null ? Infinity : maxMixCost
  const penalty = labelPenaltyOf(nodes, labelWeight)
  const N = artistWindow > 1 ? artistWindow : 0
  const excluded = (e) => e.rating === 1 || (excludeTwoStar && e.rating === 2)
  const out = []
  const walk = (order, cos, rc) => {
    if (order.length === n) {
      if (outro != null && order[n - 1] !== outro) return
      const S = routeQuality(rc, avoidStrength)
      out.push({ order: order.slice(), cos, cost: cos, S, rc: rc.slice() })
      return
    }
    const last = order[order.length - 1]
    for (const e of edges[last] || []) {
      if (excluded(e) || order.includes(e.to)) continue
      if (outro != null && e.to === outro && order.length !== n - 1) continue
      const next = order.concat(e.to)
      if (N && !windowOk(next, nodes, N, windowPrefix)) continue
      const step = labelWeight ? wCos * e.cosine + penalty(last, e.to) : wCos * e.cosine
      if (step > maxCost) continue
      const nrc = rc.slice()
      if (e.rating >= 2 && e.rating <= 5) nrc[e.rating - 2] += 1
      walk(next, cos + step, nrc)
    }
  }
  const starts = intro != null ? [intro] : nodes.map((node) => node.id)
  for (const id of starts) walk([id], 0, [0, 0, 0, 0])
  out.sort((a, b) => b.S - a.S || a.cos - b.cos)
  return out
}

// Recompute a returned candidate's S and cost independently.
export const scoreOrder = (params, order) => {
  const { nodes, edges, weights = {}, avoidStrength = 1, labelWeight = 0 } = params
  const wCos = weights.cosine != null ? weights.cosine : 0
  const penalty = labelPenaltyOf(nodes, labelWeight)
  const rc = [0, 0, 0, 0]
  let cos = 0
  for (let i = 0; i + 1 < order.length; i++) {
    const e = (edges[order[i]] || []).find((x) => x.to === order[i + 1])
    if (!e) return null
    if (e.rating >= 2 && e.rating <= 5) rc[e.rating - 2] += 1
    cos += labelWeight ? wCos * e.cosine + penalty(order[i], e.to) : wCos * e.cosine
  }
  return { S: routeQuality(rc, avoidStrength), cost: cos, rc }
}

export const close = (a, b) => Math.abs(a - b) <= 1e-9

// A complete directed graph over `nodes` with one cosine everywhere.
export const completeGraph = (ids, cosine = 0.5) => {
  const edges = {}
  for (const a of ids) edges[a] = ids.filter((b) => b !== a).map((b) => ({ to: b, cosine }))
  return edges
}
