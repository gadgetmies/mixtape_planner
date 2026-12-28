// Recovered from the track-feature-extractor vendored bundle
// (apps/desktop/vendor/setplanner_core.js at tfe 20510a91); the original
// comments were lost in bundling. See docs/core-recovery.md.
//
// The one anytime planner (tfe ADR 0015/0016): two explorers over one shared
// graph and cost model, both feeding a bounded diverse pool --
//   - greedy seed dives (one per start) and randomized rating-weighted dives
//     (weights exp(edgeQuality - arc)) for diversity / start-node coverage;
//   - a depth-first branch-and-bound (dfsStep) for exactness: it prunes on the
//     quality upper bound sMax = q + 2*remaining - arc against the k-th
//     incumbent's S, and on an S tie on cos + remaining*cMin.
// The pool keeps the best representative per Hamming cluster. When no
// complete ordering exists, result() falls back to the best DFS partial chain
// (tfe ADR 0017).
//
// With required tracks (./required.js) both explorers step only where all of them
// still fit. A dive that finds no such step goes on without that rule and ends as
// a partial; when the DFS proves that no ordering holds them all, it searches once
// more for the best partial instead.

import { defaultDiversityThreshold } from '../pathDiversity'
import { finalize, routeQuality } from './finalize'
import { createRequired } from './required'

export function createSearch(ctx) {
  const {
    n,
    k,
    edges,
    allIds,
    transition,
    windowSize,
    conflicts,
    arcPenalty,
    ratingBucket,
    orderNeighbours,
    excluded,
    maxCost,
    maxComplete,
    maxExpansions,
    intro,
    outro,
    shuffle,
    rng,
    A,
    edgeQuality,
  } = ctx

  // Minimum per-step transition cost (admissible cost lower bound; includes the
  // non-negative label term, which needs the source id).
  let cMin = Infinity
  for (const src of Object.keys(edges)) {
    const fromId = Number(src)
    for (const edge of edges[src]) {
      if (excluded(edge)) continue
      const c = transition(edge, fromId)
      if (c < cMin) cMin = c
    }
  }
  if (!isFinite(cMin)) cMin = 0

  const D = ctx.hammingThreshold != null ? ctx.hammingThreshold : defaultDiversityThreshold(n)
  const poolCap = Math.max(k, 40)
  const pool = []
  let foundCount = 0
  let distinctFound = 0
  let bound = null
  let bestPartial = null
  let expanded = 0
  let stopped = false
  let dfsDone = false
  let done = false
  let timedOut = false

  const must = ctx.required.length ? createRequired(ctx, ctx.required) : null
  // The DFS's second pass, after the first proved that no ordering is complete.
  let relaxed = false

  const routeS = (rc, arc) => routeQuality(rc, A) - arc
  const ranksAbove = (a, b) => a.S > b.S || (a.S === b.S && a.cos < b.cos)
  const hamming = (x, y) => {
    let d = 0
    const m = Math.min(x.length, y.length)
    for (let i = 0; i < m; i++) if (x[i] !== y[i]) d++
    return d + Math.abs(x.length - y.length)
  }

  const refreshBound = () => {
    if (pool.length < k) {
      bound = null
      return
    }
    const sorted = pool.slice().sort((a, b) => b.S - a.S || a.cos - b.cos)
    const kth = sorted[k - 1]
    bound = { S: kth.S, cos: kth.cos }
  }

  const addComplete = (order, cos, arc, rc) => {
    foundCount++
    const route = { order, cos, arc, ratingCounts: rc, S: routeS(rc, arc) }
    if (D > 0) {
      for (let i = 0; i < pool.length; i++) {
        if (hamming(pool[i].order, order) < D) {
          if (ranksAbove(route, pool[i])) pool[i] = route
          if (foundCount >= maxComplete) {
            stopped = true
            dfsDone = true
          }
          refreshBound()
          return
        }
      }
    }
    distinctFound++
    if (pool.length < poolCap) {
      pool.push(route)
    } else {
      let worst = 0
      for (let i = 1; i < pool.length; i++) if (ranksAbove(pool[worst], pool[i])) worst = i
      if (ranksAbove(route, pool[worst])) pool[worst] = route
    }
    refreshBound()
    if (foundCount >= maxComplete) {
      stopped = true
      dfsDone = true
    }
  }

  const lexLess = (a, b) => {
    const m = Math.min(a.length, b.length)
    for (let i = 0; i < m; i++) if (a[i] !== b[i]) return a[i] < b[i]
    return a.length < b.length
  }

  // Best partial chain: most required tracks, then longest, then S, then cost, then lexicographic.
  const considerPartial = (order, cos, arc, rc, L, placed = 0) => {
    if (L < 2) return
    const s = routeS(rc, arc)
    if (bestPartial && placed < bestPartial.placed) return
    if (
      !bestPartial ||
      placed > bestPartial.placed ||
      L > bestPartial.L ||
      (L === bestPartial.L && s > bestPartial.S) ||
      (L === bestPartial.L && s === bestPartial.S && cos < bestPartial.cos) ||
      (L === bestPartial.L && s === bestPartial.S && cos === bestPartial.cos && lexLess(order, bestPartial.order))
    ) {
      bestPartial = { order: order.slice(), cos, arc, ratingCounts: rc.slice(), L, S: s, placed }
    }
  }

  const prune = (q, arc, cos, L) => {
    if (!bound) return false
    const remaining = n - L
    const sMax = q + 2 * remaining - arc
    if (sMax < bound.S) return true
    if (sMax > bound.S) return false
    return cos + remaining * cMin > bound.cos
  }

  // Can this chain's descendants beat the best partial? Second DFS pass only.
  const prunePartial = (q, arc, cos, left, L) => {
    if (!bestPartial) return false
    const placed = must.all.length - left.length + Math.min(left.length, n - L)
    if (placed !== bestPartial.placed) return placed < bestPartial.placed
    if (bestPartial.L < n) return false
    const sMax = q + 2 * (n - L) - arc
    if (sMax !== bestPartial.S) return sMax < bestPartial.S
    return cos + (n - L) * cMin > bestPartial.cos
  }

  // Legal next steps from the end of `order` (shared by both dive kinds).
  const legalEdges = (order, visited) => {
    const out = []
    const last = order[order.length - 1]
    const pos = order.length
    for (const edge of edges[last] || []) {
      if (excluded(edge) || visited.has(edge.to)) continue
      if (outro != null && edge.to === outro && pos !== n - 1) continue
      if (outro != null && pos === n - 1 && edge.to !== outro) continue
      if (windowSize && conflicts(order, edge.to)) continue
      const cos = transition(edge, last)
      const arc = arcPenalty(pos, edge.to)
      if (cos + arc > maxCost) continue
      out.push({ edge, cos, arc, s: edgeQuality(edge.rating, A) - arc })
    }
    return out
  }

  // The steps that keep every required track placeable, with their pull; all of
  // `legal` when there is none (the dive then ends as a partial).
  const requiredEdges = (legal, order, left) => {
    const last = order[order.length - 1]
    const L = order.length
    const fits = legal.filter((c) => must.feasible(c.edge.to, must.without(left, c.edge.to), L + 1))
    const kept = fits.length ? fits : legal
    for (const c of kept) c.s += must.pull(last, c.edge.to, left, L)
    return kept
  }

  // End of a dive: complete only with all its tracks and all the required ones.
  const endDive = (order, cos, arc, rc, left) => {
    if (order.length === n && !left.length) addComplete(order.slice(), cos, arc, rc.slice())
    else if (must) considerPartial(order, cos, arc, rc, order.length, must.all.length - left.length)
  }
  const noneLeft = []
  const startLeft = (id) => (must ? must.without(must.all, id) : noneLeft)

  const greedyDive = (startId) => {
    let left = startLeft(startId)
    const order = [startId]
    const visited = new Set([startId])
    let cos = 0
    let arc = arcPenalty(0, startId)
    const rc = [0, 0, 0, 0]
    while (order.length < n) {
      let best = null
      let legal = legalEdges(order, visited)
      if (must) legal = requiredEdges(legal, order, left)
      for (const c of legal) {
        if (!best || c.s > best.s || (c.s === best.s && c.cos < best.cos)) best = c
      }
      if (!best) break
      const b = ratingBucket(best.edge)
      if (b >= 0) rc[b] += 1
      cos += best.cos
      arc += best.arc
      visited.add(best.edge.to)
      order.push(best.edge.to)
      if (must) left = must.without(left, best.edge.to)
    }
    endDive(order, cos, arc, rc, left)
  }

  const randomDive = (startId) => {
    let left = startLeft(startId)
    const order = [startId]
    const visited = new Set([startId])
    let cos = 0
    let arc = arcPenalty(0, startId)
    const rc = [0, 0, 0, 0]
    while (order.length < n) {
      let legal = legalEdges(order, visited)
      if (must) legal = requiredEdges(legal, order, left)
      if (!legal.length) break
      let tot = 0
      const w = new Array(legal.length)
      for (let i = 0; i < legal.length; i++) {
        const wt = Math.exp(legal[i].s)
        w[i] = wt
        tot += wt
      }
      let r = rng() * tot
      let pick = legal.length - 1
      for (let i = 0; i < legal.length; i++) {
        r -= w[i]
        if (r <= 0) {
          pick = i
          break
        }
      }
      const chosen = legal[pick]
      const b = ratingBucket(chosen.edge)
      if (b >= 0) rc[b] += 1
      cos += chosen.cos
      arc += chosen.arc
      visited.add(chosen.edge.to)
      order.push(chosen.edge.to)
      if (must) left = must.without(left, chosen.edge.to)
    }
    endDive(order, cos, arc, rc, left)
  }

  let starts = intro != null ? [intro] : shuffle(allIds.slice())
  // The pinned last track opens no chain: it would count as a placed required one.
  if (must && n > 1 && outro != null && starts.length > 1) starts = starts.filter((id) => id !== outro)
  let diveCursor = 0
  const nextDiveStart = () => {
    const id = starts[diveCursor % starts.length]
    diveCursor++
    return id
  }

  let startCursor = 0
  const stack = []
  const pushRoot = (id) => {
    stack.push({
      order: [id],
      visited: new Set([id]),
      cos: 0,
      arc: arcPenalty(0, id),
      rc: [0, 0, 0, 0],
      q: 0,
      children: orderNeighbours((edges[id] || []).slice()),
      ci: 0,
      left: startLeft(id),
    })
  }

  // One DFS expansion; returns true when the whole tree is exhausted.
  const dfsStep = () => {
    if (stack.length === 0) {
      if (startCursor >= starts.length) {
        if (!must || relaxed || pool.length) return true
        relaxed = true
        startCursor = 0
      }
      pushRoot(starts[startCursor++])
      return false
    }
    const frame = stack[stack.length - 1]
    if (frame.ci >= frame.children.length) {
      stack.pop()
      return false
    }
    const edge = frame.children[frame.ci++]
    if (frame.visited.has(edge.to)) return false
    const posOfNext = frame.order.length
    if (outro != null && edge.to === outro && posOfNext !== n - 1) return false
    // Window before costs: partials (and so the partial fallback) stay legal.
    if (windowSize && conflicts(frame.order, edge.to)) return false
    const cosStep = transition(edge, frame.order[posOfNext - 1])
    const arcStep = arcPenalty(posOfNext, edge.to)
    if (cosStep + arcStep > maxCost) return false
    const childCos = frame.cos + cosStep
    const childArc = frame.arc + arcStep
    const bucket = ratingBucket(edge)
    const childRc = frame.rc.slice()
    if (bucket >= 0) childRc[bucket] += 1
    const childQ = frame.q + edgeQuality(edge.rating, A)
    const childL = frame.order.length + 1
    const left = must ? must.without(frame.left, edge.to) : noneLeft
    if (must && !relaxed && !must.feasible(edge.to, left, childL)) return false
    const childOrder = frame.order.concat(edge.to)
    if (childL === n) {
      if (outro == null || edge.to === outro) {
        if (left.length) considerPartial(childOrder, childCos, childArc, childRc, childL, must.all.length - left.length)
        else addComplete(childOrder, childCos, childArc, childRc)
      }
      return false
    }
    considerPartial(childOrder, childCos, childArc, childRc, childL, must ? must.all.length - left.length : 0)
    if (relaxed && prunePartial(childQ, childArc, childCos, left, childL)) return false
    if (prune(childQ, childArc, childCos, childL)) return false
    if (++expanded > maxExpansions) {
      stopped = true
      return true
    }
    const childVisited = new Set(frame.visited)
    childVisited.add(edge.to)
    stack.push({
      order: childOrder,
      visited: childVisited,
      cos: childCos,
      arc: childArc,
      rc: childRc,
      q: childQ,
      children: orderNeighbours((edges[edge.to] || []).slice()),
      ci: 0,
      left,
    })
    return false
  }

  if (n === 1) {
    for (const id of starts) {
      if (startLeft(id).length) continue
      addComplete([id], 0, arcPenalty(0, id), [0, 0, 0, 0])
      if (stopped) break
    }
    dfsDone = true
    done = true
  } else {
    for (const id of starts) {
      if (stopped) break
      greedyDive(id)
    }
  }

  // Anytime driver: interleave 8 randomized dives with 256 DFS steps until the
  // DFS exhausts its tree or the slice budget elapses.
  const run = (budgetMs) => {
    if (done) return true
    const deadline = budgetMs === Infinity ? Infinity : Date.now() + budgetMs
    while (true) {
      if (stopped) {
        done = dfsDone
        break
      }
      if (Date.now() >= deadline) {
        timedOut = true
        break
      }
      for (let i = 0; i < 8 && !stopped; i++) randomDive(nextDiveStart())
      for (let i = 0; i < 256 && !dfsDone && !stopped; i++) {
        if (dfsStep()) {
          dfsDone = true
          break
        }
      }
      if (dfsDone) {
        done = true
        break
      }
    }
    return done
  }

  const result = () => {
    let rows = pool
    let partial = false
    if (pool.length === 0 && bestPartial && bestPartial.L >= 2) {
      rows = [{ order: bestPartial.order, cos: bestPartial.cos, arc: bestPartial.arc, ratingCounts: bestPartial.ratingCounts }]
      partial = true
    }
    return finalize(rows.slice(), ctx, { expanded, timedOut, partial, found: distinctFound })
  }

  return { run, result, isDone: () => done }
}
