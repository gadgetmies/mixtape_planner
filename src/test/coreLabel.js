// Label term (labelWeight w, node `label`): a non-negative adjacent penalty in
// the transition cost (cMin, the cost tie bound, the max-cost ceiling and the
// reported cost), never in rating quality / S; a no-op at w = 0.
import assert from 'assert'
import { planSet } from '../lib/setPlannerCore'
import { buildContext } from '../lib/walks/context'
import { defaultCases, makeCrate } from './helpers/coreCrates'
import { enumerate, scoreOrder, close, completeGraph } from './helpers/coreBrute'
import snapshot from './helpers/coreDefaults.snapshot.json'

const withLabels = (nodes, labelOf) =>
  nodes.map((node) => {
    const label = labelOf(node.id)
    return label != null ? { ...node, label } : { ...node }
  })

const labelChanges = (order, labelOf) => {
  let c = 0
  for (let i = 0; i + 1 < order.length; i++) if (labelOf(order[i]) !== labelOf(order[i + 1])) c++
  return c
}

// ── w = 0 / absent / non-finite with labels equals the default snapshots ──
for (const [name, params] of Object.entries(defaultCases())) {
  const nodes = withLabels(params.nodes, (id) => id % 2)
  for (const labelWeight of [undefined, 0, -0, NaN, Infinity, null]) {
    assert.deepStrictEqual(planSet({ ...params, nodes, labelWeight }), snapshot[name], `${name}: w=${labelWeight}`)
  }
}

// ── Step costs: >= 0, exact mapping, unknown label adds 0 ─────────────────
{
  const crate = makeCrate({ size: 6, density: 1, rated: true, seed: 'steps' })
  const labelOf = (id) => ({ 1: 10, 2: 10, 3: 20, 4: 20, 5: 10 }[id]) // node 6: unknown
  const nodes = withLabels(crate.nodes, labelOf)
  for (const w of [1, -1, 0.4, -2.5]) {
    const ctx = buildContext({ nodes, edges: crate.edges, n: 4, weights: { cosine: 1 }, labelWeight: w })
    for (const src of Object.keys(crate.edges)) {
      const from = Number(src)
      for (const edge of crate.edges[src]) {
        const c = ctx.transition(edge, from)
        assert.ok(c >= 0, `step cost ${c} >= 0 at w=${w}`)
        const la = labelOf(from)
        const lb = labelOf(edge.to)
        let expected = 0
        if (la != null && lb != null) expected = w > 0 ? (la !== lb ? w : 0) : la === lb ? -w : 0
        assert.strictEqual(ctx.labelPenalty(from, edge.to), expected)
        assert.strictEqual(c, edge.cosine + expected)
        if (from === 6 || edge.to === 6) assert.strictEqual(c, edge.cosine, 'unknown label adds 0')
      }
    }
  }
  // w = 0: the transition is exactly wCos * cosine, whatever the labels.
  const ctx0 = buildContext({ nodes, edges: crate.edges, n: 4, weights: { cosine: 0.7 }, labelWeight: 0 })
  for (const src of Object.keys(crate.edges)) {
    for (const edge of crate.edges[src]) assert.strictEqual(ctx0.transition(edge, Number(src)), 0.7 * edge.cosine)
  }
  // Reported costs are >= 0 at w = +-1.
  for (const w of [1, -1]) {
    const res = planSet({ nodes, edges: crate.edges, n: 5, k: 10, seed: 2, weights: { cosine: 1 }, labelWeight: w })
    for (const c of res.candidates) assert.ok(c.cost >= 0)
  }
}

// ── Admissibility: pruned exhaustive top-k equals brute force ─────────────
{
  const configs = []
  for (const seed of ['adm-a', 'adm-b', 'adm-c']) {
    const crate = makeCrate({ size: 6, density: 0.9, rated: true, seed })
    const nodes = withLabels(crate.nodes, (id) => (id === 4 ? null : id % 2))
    for (const n of [5, 6]) {
      configs.push({ nodes, edges: crate.edges, n })
      configs.push({ nodes, edges: crate.edges, n, maxMixCost: 1.1 }) // ceiling includes the term
      configs.push({ nodes, edges: crate.edges, n, excludeTwoStar: true })
    }
  }
  // An unrated, equal-S crate: the ranking is decided by cost alone, so the
  // cost tie bound (cos + remaining * cMin) does the pruning.
  const flat = makeCrate({ size: 6, density: 1, seed: 'adm-flat' })
  configs.push({ nodes: withLabels(flat.nodes, (id) => id % 3), edges: flat.edges, n: 6 })

  let compared = 0
  for (const cfg of configs) {
    for (const w of [-1, 0, 1]) {
      const params = { ...cfg, k: 8, seed: 9, weights: { cosine: 1 }, hammingThreshold: 1, labelWeight: w }
      const res = planSet(params)
      const brute = enumerate(params)
      if (!brute.length) {
        assert.strictEqual(res.candidates.length <= 1, true)
        continue
      }
      assert.strictEqual(res.partial, false)
      assert.strictEqual(res.candidates.length, Math.min(8, brute.length))
      res.candidates.forEach((c, i) => {
        const sc = scoreOrder(params, c.order)
        assert.ok(close(sc.cost, c.cost), 'reported cost includes the label term')
        assert.ok(close(sc.S, brute[i].S) && close(c.cost, brute[i].cost), `rank ${i} at w=${w} equals brute force`)
        if (cfg.maxMixCost != null) {
          for (let j = 0; j + 1 < c.order.length; j++) {
            const step = scoreOrder(params, c.order.slice(j, j + 2)).cost
            assert.ok(step <= cfg.maxMixCost, 'ceiling sees cosine + label')
          }
        }
      })
      compared++
    }
  }
  assert.ok(compared >= 50, `compared ${compared} configurations`)
}

// ── Cohesion vs variety on an equal-cosine, unrated, two-label crate ──────
{
  const ids = [1, 2, 3, 4, 5, 6]
  const labelOf = (id) => (id <= 3 ? 1 : 2)
  const nodes = ids.map((id) => ({ id, label: labelOf(id) }))
  const base = { nodes, edges: completeGraph(ids, 0.5), n: 6, k: 5, seed: 4, weights: { cosine: 1 } }

  const cohesive = planSet({ ...base, labelWeight: 1 })
  assert.strictEqual(labelChanges(cohesive.candidates[0].order, labelOf), 1, 'w > 0: fewest label changes first')

  const vary = planSet({ ...base, labelWeight: -1 })
  const samePairs = (order) => order.length - 1 - labelChanges(order, labelOf)
  assert.strictEqual(samePairs(vary.candidates[0].order), 0, 'w < 0: fewest same-label pairs (alternation) first')

  // Without the term every ordering ties: the top is not forced either way.
  const costs = planSet({ ...base, labelWeight: 0 }).candidates.map((c) => c.cost)
  assert.ok(costs.every((c) => close(c, costs[0])))
}

// ── A higher-S ordering outranks a better-label one ───────────────────────
{
  const ids = [1, 2, 3, 4]
  const labelOf = (id) => (id % 2 ? 1 : 2) // 1,3 -> 1; 2,4 -> 2
  const nodes = ids.map((id) => ({ id, label: labelOf(id) }))
  const edges = completeGraph(ids, 0.5)
  const rate = (a, b) => (edges[a].find((e) => e.to === b).rating = 5)
  rate(1, 2)
  rate(2, 3)
  rate(3, 4) // 1-2-3-4: three 5-star mixes, three label changes
  const res = planSet({ nodes, edges, n: 4, k: 10, seed: 1, weights: { cosine: 1 }, labelWeight: 1, hammingThreshold: 1 })
  const top = res.candidates[0]
  assert.deepStrictEqual(top.order, [1, 2, 3, 4], 'ratings outrank labels')
  assert.strictEqual(labelChanges(top.order, labelOf), 3)
  const fewer = res.candidates.find((c) => labelChanges(c.order, labelOf) < 3)
  assert.ok(fewer, 'a better-label ordering exists')
  assert.ok(fewer.cost < top.cost, 'and is cheaper, yet ranks below')
}

console.log('coreLabel tests passed')
