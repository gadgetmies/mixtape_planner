// Required tracks (`required`): every complete ordering contains them, the best
// one is exact on a small crate, and the partial fallback keeps the most of them.
import assert from 'assert'
import { planSet, planStart, planStep } from '../lib/setPlannerCore'
import { defaultCases, makeCrate } from './helpers/coreCrates'
import { enumerate, scoreOrder, close } from './helpers/coreBrute'
import snapshot from './helpers/coreDefaults.snapshot.json'

const has = (order, ids) => ids.every((id) => order.includes(id))

// ── None required leaves the default results identical ────────────────────
for (const [name, params] of Object.entries(defaultCases())) {
  for (const required of [undefined, null, []]) {
    assert.deepStrictEqual(planSet({ ...params, required }), snapshot[name], `${name}: required ${required}`)
  }
}

// ── The best ordering equals brute force over the orders that hold them all ─
{
  let complete = 0
  let partial = 0
  let changed = 0
  for (let seed = 0; seed < 60; seed++) {
    const crate = makeCrate({ size: 7, density: 0.35 + (seed % 4) * 0.15, rated: seed % 3 !== 0, seed: `req-${seed}` })
    const ids = crate.nodes.map((node) => node.id)
    const required = [ids[seed % 7], ids[(seed + 3) % 7], ids[(seed + 5) % 7]].slice(0, 1 + (seed % 3))
    const params = { ...crate, n: 5, k: 3, seed, weights: { cosine: 1 }, hammingThreshold: 1 }
    if (seed % 5 === 1) params.outro = ids[(seed + 1) % 7]
    if (seed % 5 === 2) params.intro = ids[(seed + 2) % 7]
    if (seed % 5 === 3) params.outro = required[0] // pinned and required: one position
    const legal = enumerate(params) // best first
    const want = legal.find((o) => has(o.order, required))
    const got = planSet({ ...params, required })
    for (const c of got.candidates) {
      assert.strictEqual(new Set(c.order).size, c.order.length, 'no track twice')
      if (!got.partial) assert.ok(c.order.length === 5 && has(c.order, required), `${seed}: ${c.order} lacks one`)
    }
    if (want) {
      complete++
      assert.strictEqual(got.partial, false, `seed ${seed}: an ordering exists`)
      const mine = scoreOrder(params, got.candidates[0].order)
      assert.ok(close(mine.S, want.S) && close(mine.cost, want.cost), `seed ${seed}: best ${want.order}, got ${got.candidates[0].order}`)
      if (!has(legal[0].order, required)) changed++
    } else {
      partial++
      assert.ok(got.partial || got.candidates.length === 0, `seed ${seed}: marked partial`)
      let most = 0
      for (let len = 2; len <= 5; len++) {
        // A pinned last track is only ever last in a full-length ordering.
        const shorter = len < 5 ? { ...params, n: len, outro: undefined } : params
        for (const { order } of enumerate(shorter)) {
          if (len < 5 && order.includes(params.outro)) continue
          most = Math.max(most, required.filter((id) => order.includes(id)).length)
        }
      }
      const kept = got.candidates.length ? required.filter((id) => got.candidates[0].order.includes(id)).length : 0
      assert.strictEqual(kept, most, `seed ${seed}: the partial keeps ${most}`)
    }
  }
  assert.ok(complete > 20 && partial > 5 && changed > 10, `cases ${complete}/${partial}/${changed}`)
}

const link = (pairs) => {
  const edges = {}
  for (const [a, b] of pairs) (edges[a] = edges[a] || []).push({ to: b, cosine: 0.1 })
  return edges
}
const nodes = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, properties: {} }))

// ── Every position required ───────────────────────────────────────────────
{
  const edges = link([[1, 2], [2, 3], [3, 4], [2, 5], [5, 1]])
  const res = planSet({ nodes: nodes(5), edges, n: 4, seed: 1, weights: { cosine: 1 }, required: [4, 3, 2, 1] })
  assert.strictEqual(res.partial, false)
  assert.deepStrictEqual(res.candidates[0].order, [1, 2, 3, 4])
}

// ── A track that nothing joins: partial, with all the others ──────────────
{
  const pairs = []
  for (let a = 1; a <= 7; a++) for (let b = 1; b <= 7; b++) if (a !== b) pairs.push([a, b])
  const params = { nodes: nodes(8), edges: link(pairs), n: 6, seed: 1, weights: { cosine: 1 }, required: [1, 2, 3, 4, 8] }
  const res = planSet(params)
  assert.strictEqual(res.partial, true)
  assert.ok(has(res.candidates[0].order, [1, 2, 3, 4]), `keeps the other 4: ${res.candidates[0].order}`)
  assert.strictEqual(res.candidates[0].order.length, 6)
}

// ── Fewer tracks but more required ones wins ──────────────────────────────
{
  // 1-2-3-4-5-6 is longest and holds one required track; 7-8-9 holds three.
  const edges = link([[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [7, 8], [8, 9]])
  const res = planSet({ nodes: nodes(9), edges, n: 8, seed: 1, weights: { cosine: 1 }, required: [3, 7, 8, 9] })
  assert.strictEqual(res.partial, true)
  assert.deepStrictEqual(res.candidates[0].order, [7, 8, 9])
}

// ── Stepping gives the one-shot result ────────────────────────────────────
{
  const crate = makeCrate({ size: 8, density: 0.6, rated: true, seed: 'req-step' })
  const params = { ...crate, n: 5, seed: 3, weights: { cosine: 1 }, required: [2, 5] }
  planStart(params)
  let last
  do last = planStep(5)
  while (!last.done)
  assert.deepStrictEqual(last.candidates, planSet(params).candidates)
}

console.log('coreRequired tests passed')
