// Recovered from the track-feature-extractor vendored bundle
// (apps/desktop/vendor/setplanner_core.js at tfe 20510a91); the original
// comments were lost in bundling except those esbuild keeps inside object
// patterns / switch cases. See docs/core-recovery.md.
//
// Search context: parses the planSet params into everything the explorers in
// ./search.js share -- the transition-cost hook, the per-position arc
// penalty, the rating-quality objective, the seeded rng and the neighbour
// ordering.
//
// MODEL (see track-feature-extractor docs/architecture/set-planner.md):
//   - key/BPM compatibility is edge existence (hard filter, built by the host);
//   - transition(edge) = wCos * cosine is the smoothness cost (the tiebreak);
//   - edgeQuality(rating) is the convex, weak-avoiding rating objective
//     (5* +2, 4* +1, 3* -A, 2* -4A, unrated 0); 1* edges are always excluded,
//     2* optionally (excludeTwoStar);
//   - arcs add a per-position penalty |target(pos) - feature| * weight.

import { saw, raisingSaw, absoluteSine } from '../penalties'
import { makeSeededRng } from '../seededRandom'

// Target-curve registry for per-position arcs. Values are normalised to the
// feature's observed [min, max] before being compared to track property values.
export const makeCurve = (name, n) => {
  const half = Math.max(1, Math.round(n / 2))
  switch (name) {
    case 'rising':
      return (i) => i // linear ramp; normalised below
    case 'sine':
      return absoluteSine
    case 'sawtooth':
      return saw(half)
    case 'rising-saw':
      return raisingSaw(half, n)
    default:
      return () => 0
  }
}

// Node ids: from `nodes` when given, else every id mentioned by the edges.
export const collectIds = (nodes, edges) => {
  if (nodes && nodes.length) return nodes.map((node) => node.id)
  const ids = new Set()
  for (const from of Object.keys(edges)) {
    ids.add(Number(from))
    for (const edge of edges[from]) ids.add(edge.to)
  }
  return [...ids]
}

// Per-edge rating quality. The max is +2 per edge: the DFS quality bound in
// search.js relies on that.
export function edgeQuality(rating, A) {
  switch (rating) {
    case 5:
      return 2
    case 4:
      return 1
    case 3:
      return -1 * A
    case 2:
      return -4 * A
    default:
      return 0
  }
}

export function pathQuality(edges, A) {
  let q = 0
  for (const edge of edges) q += edgeQuality(edge.rating, A)
  return q
}

export function buildContext(params) {
  const {
    nodes = [],
    edges = {},
    n,
    k = 10,
    seed = 0,
    timeoutMs = 0, // 0 => no deadline
    weights = {},
    arcs = [],
    hammingThreshold,
    // Optional truncation: stop after this many complete orderings are seen.
    // Default effectively unlimited so a real plan runs to its time budget /
    // tree exhaustion instead of stopping at an arbitrary count (a small value
    // is only for tests that want a truncated, seed-dependent sample).
    maxComplete = Number.MAX_SAFE_INTEGER,
    maxExpansions = 5000000, // safety backstop on DFS nodes expanded
    avoidStrength, // A: weak-mix avoidance strength (default 1.0)
    excludeTwoStar = false, // hard-drop 2-star transitions like 1-star
    maxMixCost, // optional per-step cost ceiling (cosine + curve), null => off
    intro, // optional pinned first node id
    outro, // optional pinned last node id
    artistWindow, // optional: no shared person within N positions (<= 1 => off)
    windowPrefix, // optional: people sets before position 0, oldest -> newest
    required, // optional ids every complete ordering must contain; absent => off
    labelWeight, // optional signed label term: > 0 cohesive, < 0 vary, 0 => off
  } = params

  let A = avoidStrength
  if (A == null) A = params.A
  if (A == null) A = 1
  A = Number(A)
  if (!isFinite(A) || A < 0) A = 0

  const wCos = weights.cosine != null ? weights.cosine : 0

  // Label term (labelWeight w, node `label`): a non-negative adjacent penalty
  // |w| on a differing pair when w > 0 (cohesive) or an equal pair when w < 0
  // (vary); 0 when either label is unknown. Never negative, so cMin and the DFS
  // cost bound stay admissible. Cost-only: it never enters edgeQuality / S.
  // With w = 0 / absent / non-finite the transition is exactly wCos * cosine
  // (a separate branch, not an added 0).
  const labelW = labelWeight == null || !isFinite(Number(labelWeight)) ? 0 : Number(labelWeight)
  const labelById = new Map()
  for (const node of nodes) if (node.label != null) labelById.set(node.id, node.label)
  const labelPenalty = (fromId, toId) => {
    const la = labelById.get(fromId)
    const lb = labelById.get(toId)
    if (la == null || lb == null) return 0
    if (labelW > 0) return la !== lb ? labelW : 0
    return la === lb ? -labelW : 0
  }
  const transition =
    labelW === 0 ? (edge) => wCos * edge.cosine : (edge, fromId) => wCos * edge.cosine + labelPenalty(fromId, edge.to)
  const maxCost = maxMixCost == null || maxMixCost === false ? Infinity : Number(maxMixCost)

  const allIds = collectIds(nodes, edges)
  const propsById = new Map(nodes.map((node) => [node.id, node.properties || {}]))

  const arcTerms = (arcs || []).map((arc) => {
    if (Array.isArray(arc.targets)) {
      return { feature: arc.feature, weight: arc.weight || 0, targets: arc.targets.slice(0, n) }
    }
    const values = allIds
      .map((id) => (propsById.get(id) || {})[arc.feature])
      .filter((v) => typeof v === 'number')
    const lo = values.length ? Math.min(...values) : 0
    const hi = values.length ? Math.max(...values) : 1
    const curve = makeCurve(arc.curve, n)
    const raw = []
    for (let i = 0; i < n; i++) raw.push(curve(i))
    const rlo = Math.min(...raw)
    const rhi = Math.max(...raw)
    const targets = raw.map((v) => (rhi === rlo ? lo : ((v - rlo) * (hi - lo)) / (rhi - rlo) + lo))
    return { feature: arc.feature, weight: arc.weight || 0, targets }
  })

  const arcPenalty = (pos, id) => {
    if (!arcTerms.length) return 0
    const props = propsById.get(id) || {}
    let sum = 0
    for (const term of arcTerms) {
      const v = props[term.feature]
      if (typeof v === 'number') sum += term.weight * Math.abs(term.targets[pos] - v)
    }
    return sum
  }

  const rng = makeSeededRng(seed)
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }

  // Artist spacing window (artistWindow N, node `people`, windowPrefix): no two
  // tracks sharing a person within N positions. Prefix entries sit at
  // positions -1, -2, ... (the last entry at -1). Only checked when placing
  // position L >= 1: the start node is never rejected. Off (windowSize 0, check
  // skipped entirely) when N is absent, non-finite or <= 1.
  const windowN = Number(artistWindow)
  const windowSize = artistWindow != null && isFinite(windowN) && windowN > 1 ? Math.floor(windowN) : 0
  const toPeopleSet = (people) => (Array.isArray(people) && people.length ? new Set(people) : null)
  const peopleById = new Map()
  for (const node of nodes) {
    const set = toPeopleSet(node.people)
    if (set) peopleById.set(node.id, set)
  }
  const prefix = windowSize && Array.isArray(windowPrefix) ? windowPrefix.map(toPeopleSet) : []
  const shares = (a, b) => {
    if (!a || !b) return false
    for (const p of a) if (b.has(p)) return true
    return false
  }
  // Would `candidate` at position order.length break the window?
  const conflicts = (order, candidate) => {
    const mine = peopleById.get(candidate)
    if (!mine) return false
    const L = order.length
    for (let i = Math.max(0, L - windowSize); i < L; i++) {
      if (shares(mine, peopleById.get(order[i]))) return true
    }
    // prefix[j] sits at position j - prefix.length; its distance to L is
    // L + prefix.length - j.
    for (let j = prefix.length - 1; j >= 0 && L + prefix.length - j <= windowSize; j--) {
      if (shares(mine, prefix[j])) return true
    }
    return false
  }

  const excluded = (edge) => edge.rating === 1 || (excludeTwoStar && edge.rating === 2)

  // Rated neighbours best-first (random tiebreak); an all-unrated list is
  // simply shuffled.
  const orderNeighbours = (list) => {
    const kept = []
    let anyRated = false
    for (const edge of list) {
      if (excluded(edge)) continue
      if (edge.rating >= 2 && edge.rating <= 5) anyRated = true
      kept.push(edge)
    }
    if (!anyRated) return shuffle(kept)
    const decorated = kept.map((edge) => ({ edge, r: rng() }))
    decorated.sort((a, b) => edgeQuality(b.edge.rating, A) - edgeQuality(a.edge.rating, A) || a.r - b.r)
    return decorated.map((d) => d.edge)
  }

  // ratingCounts index: [2*, 3*, 4*, 5*]; -1 for unrated.
  const ratingBucket = (edge) => {
    const r = edge.rating
    return r >= 2 && r <= 5 ? r - 2 : -1
  }

  const startTime = Date.now()
  const deadline = timeoutMs > 0 ? startTime + timeoutMs : Infinity

  return {
    n,
    k,
    seed,
    edges,
    allIds,
    weights,
    wCos,
    A,
    edgeQuality,
    pathQuality,
    excluded,
    maxCost,
    transition,
    labelWeight: labelW,
    labelPenalty,
    windowSize,
    conflicts,
    arcPenalty,
    rng,
    shuffle,
    orderNeighbours,
    ratingBucket,
    maxComplete,
    maxExpansions,
    excludeTwoStar,
    intro,
    outro,
    required: Array.isArray(required) ? required : [],
    hammingThreshold,
    timeoutMs,
    startTime,
    deadline,
  }
}
