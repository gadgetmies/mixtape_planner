import assert from 'assert'
import { wheelDistance } from '../lib/keys'

// Same key
assert.strictEqual(wheelDistance(1, 1), 0)
assert.strictEqual(wheelDistance(7, 7), 0)
assert.strictEqual(wheelDistance(12, 12), 0)

// Adjacent on either side of the seam
assert.strictEqual(wheelDistance(12, 1), 1)
assert.strictEqual(wheelDistance(1, 12), 1)
assert.strictEqual(wheelDistance(1, 2), 1)
assert.strictEqual(wheelDistance(11, 12), 1)

// Opposite ends of the wheel
assert.strictEqual(wheelDistance(1, 7), 6)
assert.strictEqual(wheelDistance(7, 1), 6)
assert.strictEqual(wheelDistance(3, 9), 6)

// Mid-wheel pairs
assert.strictEqual(wheelDistance(1, 4), 3)
assert.strictEqual(wheelDistance(4, 1), 3)
assert.strictEqual(wheelDistance(10, 1), 3) // wraps: |10-1|=9, 12-9=3
assert.strictEqual(wheelDistance(2, 11), 3) // wraps: |2-11|=9, 12-9=3
