// Synthetic crates for the headless core tests (src/test/core*.js).
// Deterministic: built from the core's own seeded PRNG, never Math.random.
import { makeSeededRng } from '../../lib/seededRandom'

const round3 = (x) => Math.round(x * 1000) / 1000

// A directed crate of `size` nodes. Each ordered pair gets an edge with
// probability `density`; cosine in [0.05, 0.95]. With `rated`, ~half the edges
// get a 1..5 star rating (1-star edges are excluded by the core).
export const makeCrate = ({ size = 7, density = 0.8, rated = false, seed = 'crate' } = {}) => {
  const rng = makeSeededRng(seed)
  const nodes = []
  for (let id = 1; id <= size; id++) {
    nodes.push({ id, properties: { energy: round3(rng()) } })
  }
  const edges = {}
  for (const a of nodes) {
    edges[a.id] = []
    for (const b of nodes) {
      if (a.id === b.id || rng() > density) continue
      const edge = { to: b.id, cosine: round3(0.05 + 0.9 * rng()) }
      if (rated && rng() < 0.5) edge.rating = 1 + Math.floor(rng() * 5)
      edges[a.id].push(edge)
    }
  }
  return { nodes, edges }
}

// The three default-behaviour crates snapshotted by coreDefaults.js.
export const defaultCases = () => {
  const unrated = makeCrate({ seed: 'unrated' })
  const rated = makeCrate({ seed: 'rated', rated: true })
  const arc = makeCrate({ seed: 'arc', rated: true })
  return {
    unrated: { ...unrated, n: 5, k: 5, seed: 11, weights: { cosine: 1 } },
    rated: { ...rated, n: 5, k: 5, seed: 22, weights: { cosine: 1 } },
    ratedArc: {
      ...arc,
      n: 5,
      k: 5,
      seed: 33,
      weights: { cosine: 1 },
      arcs: [{ feature: 'energy', curve: 'rising', weight: 0.5 }],
    },
  }
}
