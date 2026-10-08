// Artist spacing window (artistWindow N, node `people`, windowPrefix):
// no two tracks sharing a person within N positions, in every explorer and
// the partial fallback; inactive (byte-identical results) when N <= 1/absent.
import assert from 'assert'
import { planSet } from '../lib/setPlannerCore'
import { defaultCases, makeCrate } from './helpers/coreCrates'
import { windowOk, enumerate, scoreOrder, close, completeGraph } from './helpers/coreBrute'
import snapshot from './helpers/coreDefaults.snapshot.json'

const withPeople = (nodes, peopleOf) =>
  nodes.map((node) => {
    const people = peopleOf(node.id)
    return people ? { ...node, people } : { ...node }
  })

// ── Window 1 / absent / invalid leaves the default results identical ──────
{
  const peopleOf = (id) => [id % 3] // heavy overlap: would matter if active
  for (const [name, params] of Object.entries(defaultCases())) {
    const nodes = withPeople(params.nodes, peopleOf)
    const variants = [
      { ...params, nodes },
      { ...params, nodes, artistWindow: 1 },
      { ...params, nodes, artistWindow: 0 },
      { ...params, nodes, artistWindow: NaN },
      { ...params, nodes, artistWindow: 1, windowPrefix: [[0], [1], [2]] },
      { ...params, nodes, windowPrefix: [[0], [1], [2]] },
    ]
    for (const v of variants) {
      assert.deepStrictEqual(planSet(v), snapshot[name], `${name}: window off => snapshot (${v.artistWindow})`)
    }
  }
}

// A crate where shared people are common, but a legal 6-track order exists.
const PEOPLE = { 1: [1], 2: [1], 3: [2], 4: [2], 5: [3], 6: [3, 1], 7: [4] } // 8: none
const windowCrate = (seed) => {
  const crate = makeCrate({ size: 8, density: 1, rated: true, seed })
  return { ...crate, nodes: withPeople(crate.nodes, (id) => PEOPLE[id]) }
}

// ── Dives (greedy seed dives + randomized dives) honour the window ─────────
{
  // maxExpansions 0 stops the DFS at its first expansion, so every complete
  // ordering comes from the greedy seed dives and the randomized dives.
  let sampled = 0
  let violationsWithout = 0
  for (let seed = 0; seed < 40; seed++) {
    const crate = windowCrate(`dive-${seed % 4}`)
    const base = { ...crate, n: 6, k: 100, seed, weights: { cosine: 1 }, hammingThreshold: 1, maxExpansions: 0 }
    const res = planSet({ ...base, artistWindow: 3 })
    for (const c of res.candidates) {
      sampled++
      assert.ok(windowOk(c.order, crate.nodes, 3), `dive ordering ${c.order} breaks window 3`)
    }
    for (const c of planSet(base).candidates) if (!windowOk(c.order, crate.nodes, 3)) violationsWithout++
  }
  assert.ok(sampled > 100, `enough dive orderings sampled (${sampled})`)
  assert.ok(violationsWithout > 0, 'without the window the same dives do break it (test is meaningful)')
}

// ── Exhaustive DFS honours the window and equals brute force ───────────────
for (const seed of ['dfs-a', 'dfs-b', 'dfs-c']) {
  const crate = makeCrate({ size: 7, density: 0.85, rated: true, seed })
  const nodes = withPeople(crate.nodes, (id) => ({ 1: [1], 2: [1], 3: [2], 5: [2], 6: [1, 2] }[id]))
  const params = { nodes, edges: crate.edges, n: 5, k: 10, seed: 5, weights: { cosine: 1 }, hammingThreshold: 1, artistWindow: 2 }
  const res = planSet(params)
  const brute = enumerate(params)
  assert.strictEqual(res.partial, false)
  assert.ok(brute.length >= res.candidates.length && res.candidates.length > 0)
  for (const c of res.candidates) {
    assert.ok(windowOk(c.order, nodes, 2), `DFS ordering ${c.order} breaks window 2`)
    const sc = scoreOrder(params, c.order)
    assert.ok(close(sc.cost, c.cost), 'reported cost matches an independent recomputation')
  }
  const top = brute.slice(0, res.candidates.length)
  res.candidates.forEach((c, i) => {
    const sc = scoreOrder(params, c.order)
    assert.ok(close(sc.S, top[i].S) && close(c.cost, top[i].cost), `${seed}: rank ${i} equals brute force`)
  })
  assert.ok(close(scoreOrder(params, res.candidates[0].order).S, brute[0].S))
}

// ── Infeasible under the window => partial chain that honours it ───────────
{
  const ids = [1, 2, 3, 4]
  const nodes = [{ id: 1, people: [9] }, { id: 2, people: [9] }, { id: 3, people: [9] }, { id: 4 }]
  const params = { nodes, edges: completeGraph(ids), n: 4, k: 5, seed: 1, weights: { cosine: 1 }, artistWindow: 2 }
  assert.strictEqual(enumerate(params).length, 0, 'no complete legal ordering exists')
  assert.strictEqual(planSet({ ...params, artistWindow: 1 }).partial, false, 'feasible without the window')
  const res = planSet(params)
  assert.strictEqual(res.partial, true)
  assert.strictEqual(res.candidates.length, 1)
  const chain = res.candidates[0].order
  assert.ok(chain.length >= 2 && chain.length < 4)
  assert.ok(windowOk(chain, nodes, 2), `partial chain ${chain} breaks the window`)
}

// ── The prefix blocks early positions; position 0 is never rejected ───────
{
  const ids = [1, 2, 3, 4, 5, 6]
  const nodes = ids.map((id) => (id === 2 ? { id, people: [7] } : { id, people: [100 + id] }))
  const crate = makeCrate({ size: 6, density: 1, seed: 'prefix' })
  const base = { nodes, edges: crate.edges, n: 5, k: 200, weights: { cosine: 1 }, hammingThreshold: 1 }
  const prefix = [[7]]
  const positions = new Set()
  for (let seed = 0; seed < 5; seed++) {
    const res = planSet({ ...base, seed, artistWindow: 3, windowPrefix: prefix })
    assert.strictEqual(res.partial, false)
    for (const c of res.candidates) {
      assert.ok(windowOk(c.order, nodes, 3, prefix), `${c.order} breaks the window over the prefix`)
      positions.add(c.order.indexOf(2))
    }
  }
  assert.ok(!positions.has(1), 'node 2 is never at position 1 (distance 2 from the prefix)')
  assert.ok(!positions.has(2), 'node 2 is never at position 2 (distance 3 <= N = 3)')
  assert.ok(positions.has(0), 'position 0 is never rejected because of the prefix')
  assert.ok(positions.has(3) || positions.has(4), 'node 2 may appear beyond the window')

  // Only prefix entries within N of a position count: with N = 2 an entry at
  // -2 (distance 3 from position 1) no longer blocks position 1.
  const far = { ...base, seed: 1, artistWindow: 2, windowPrefix: [[7], [55]] }
  const farPositions = new Set(planSet(far).candidates.map((c) => c.order.indexOf(2)))
  assert.ok(farPositions.has(1), 'prefix entry at distance 3 does not block a window of 2')

  // A pinned intro sharing a person with the newest prefix entry still starts.
  const intro = planSet({ ...base, seed: 3, intro: 2, artistWindow: 3, windowPrefix: prefix })
  assert.strictEqual(intro.partial, false)
  assert.ok(intro.candidates.length > 0)
  for (const c of intro.candidates) assert.strictEqual(c.order[0], 2)
}

console.log('coreWindow tests passed')
