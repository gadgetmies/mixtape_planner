import assert from 'assert'
import { dedupeByHammingDistance, hammingDistance, defaultDiversityThreshold } from '../lib/pathDiversity'

const t = (id) => ({ id })

// hammingDistance basics
assert.strictEqual(hammingDistance([t(1), t(2), t(3)], [t(1), t(2), t(3)]), 0)
assert.strictEqual(hammingDistance([t(1), t(2), t(3)], [t(1), t(9), t(3)]), 1)
assert.strictEqual(hammingDistance([t(1), t(2), t(3)], [t(9), t(9), t(9)]), 3)
assert.strictEqual(hammingDistance([t(1), t(2)], [t(1), t(2), t(3)]), Infinity)

// Default threshold: max(1, floor(targetLength / 3)) (the headless core's
// stronger diversity threshold, tfe 7744a5d0)
assert.strictEqual(defaultDiversityThreshold(0), 1)
assert.strictEqual(defaultDiversityThreshold(3), 1)
assert.strictEqual(defaultDiversityThreshold(4), 1)
assert.strictEqual(defaultDiversityThreshold(8), 2)
assert.strictEqual(defaultDiversityThreshold(9), 3)
assert.strictEqual(defaultDiversityThreshold(20), 6)

// Scenario: two near-identical paths collapse to the lower-penalty one.
{
  const a = { penalty: 1.0, path: [t(1), t(2), t(3), t(4), t(5), t(6), t(7), t(8)] }
  const b = { penalty: 2.0, path: [t(1), t(2), t(3), t(4), t(5), t(6), t(7), t(9)] } // 1 differ
  const result = dedupeByHammingDistance([a, b]) // default D = floor(8/3) = 2
  assert.strictEqual(result.length, 1, 'near-duplicate should collapse')
  assert.strictEqual(result[0].penalty, 1.0, 'lower-penalty representative kept')
}

// Scenario: truly diverse paths all pass through.
{
  const a = { penalty: 1.0, path: [t(1), t(2), t(3), t(4), t(5), t(6), t(7), t(8)] }
  const b = { penalty: 2.0, path: [t(1), t(9), t(10), t(11), t(12), t(13), t(14), t(15)] }
  const c = { penalty: 3.0, path: [t(1), t(20), t(21), t(22), t(23), t(24), t(25), t(26)] }
  const result = dedupeByHammingDistance([a, b, c])
  assert.strictEqual(result.length, 3, 'diverse paths all retained')
}

// Scenario: lower-penalty wins even when fed out of order... callers always
// sort first, but verify the implementation respects insertion order.
{
  const a = { penalty: 5.0, path: [t(1), t(2), t(3), t(4)] }
  const b = { penalty: 1.0, path: [t(1), t(2), t(3), t(99)] } // 1 differ
  const sorted = [a, b].sort((x, y) => x.penalty - y.penalty)
  // Explicit D = 2: the default for a 4-track path is 1, which keeps a
  // 1-position difference (see the explicit-D scenario below).
  const result = dedupeByHammingDistance(sorted, 2)
  assert.strictEqual(result.length, 1)
  assert.strictEqual(result[0].penalty, 1.0)
}

// Explicit D override
{
  const a = { penalty: 1.0, path: [t(1), t(2), t(3), t(4)] }
  const b = { penalty: 2.0, path: [t(1), t(2), t(3), t(5)] } // 1 differ
  // With D=1 these are considered duplicates (need at least 1 diff is NOT
  // enough; the spec says "differ in at least D positions" so a diff of
  // exactly 1 satisfies D=1 and the path should be kept).
  const keep = dedupeByHammingDistance([a, b], 1)
  assert.strictEqual(keep.length, 2, 'D=1 keeps paths that differ in 1 position')
  // With D=2 they collapse.
  const drop = dedupeByHammingDistance([a, b], 2)
  assert.strictEqual(drop.length, 1, 'D=2 collapses paths that differ in 1 position')
}

console.log('pathDiversity tests passed')
