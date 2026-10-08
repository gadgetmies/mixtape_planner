import assert from 'assert'
import { isSuitableKey } from '../lib/keys'

assert(isSuitableKey({ keyNumber: 1, isMinor: true }, { keyNumber: 1, isMinor: false }, true))
assert(isSuitableKey({ keyNumber: 1, isMinor: false }, { keyNumber: 1, isMinor: true }, true))
assert(isSuitableKey({ keyNumber: 1, isMinor: true }, { keyNumber: 1, isMinor: true }, true))
assert(isSuitableKey({ keyNumber: 1, isMinor: false }, { keyNumber: 1, isMinor: false }, true), true)

assert(isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 1, isMinor: true }, true))
assert(isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 11, isMinor: true }, true), true)

assert(!isSuitableKey({ keyNumber: 1, isMinor: true }, { keyNumber: 3, isMinor: true }, true))
assert(!isSuitableKey({ keyNumber: 1, isMinor: true }, { keyNumber: 3, isMinor: false }, true))
assert(!isSuitableKey({ keyNumber: 1, isMinor: true }, { keyNumber: 10, isMinor: true }, true))
assert(!isSuitableKey({ keyNumber: 1, isMinor: true }, { keyNumber: 10, isMinor: false }, true), true)

assert(!isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 1, isMinor: false }, true))
assert(!isSuitableKey({ keyNumber: 0, isMinor: false }, { keyNumber: 1, isMinor: true }, true))
assert(!isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 11, isMinor: false }, true))
assert(!isSuitableKey({ keyNumber: 0, isMinor: false }, { keyNumber: 11, isMinor: true }, true))

assert(isSuitableKey({ keyNumber: 1, isMinor: true }, { keyNumber: 1, isMinor: false }))
assert(isSuitableKey({ keyNumber: 1, isMinor: false }, { keyNumber: 1, isMinor: true }))
assert(isSuitableKey({ keyNumber: 1, isMinor: true }, { keyNumber: 1, isMinor: true }))
assert(isSuitableKey({ keyNumber: 1, isMinor: false }, { keyNumber: 1, isMinor: false }))

assert(isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 1, isMinor: true }))
assert(isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 11, isMinor: true }))

assert(!isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 2, isMinor: true }))
assert(!isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 2, isMinor: false }))
assert(!isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 10, isMinor: true }))
assert(!isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 10, isMinor: false }))

assert(isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 1, isMinor: false }))
assert(isSuitableKey({ keyNumber: 0, isMinor: false }, { keyNumber: 1, isMinor: true }))
assert(isSuitableKey({ keyNumber: 0, isMinor: true }, { keyNumber: 11, isMinor: false }))
assert(isSuitableKey({ keyNumber: 0, isMinor: false }, { keyNumber: 11, isMinor: true }))

// Wrap-around adjacency across the wheel seam (12 <-> 1).
// Non-conservative: any mode pairing on adjacent positions is compatible.
assert(isSuitableKey({ keyNumber: 12, isMinor: true }, { keyNumber: 1, isMinor: true }))
assert(isSuitableKey({ keyNumber: 1, isMinor: true }, { keyNumber: 12, isMinor: true }))
assert(isSuitableKey({ keyNumber: 12, isMinor: true }, { keyNumber: 1, isMinor: false }))
assert(isSuitableKey({ keyNumber: 12, isMinor: false }, { keyNumber: 1, isMinor: true }))

// Conservative: adjacent across the seam is only compatible when mode matches.
assert(isSuitableKey({ keyNumber: 12, isMinor: true }, { keyNumber: 1, isMinor: true }, true))
assert(isSuitableKey({ keyNumber: 1, isMinor: false }, { keyNumber: 12, isMinor: false }, true))
assert(!isSuitableKey({ keyNumber: 12, isMinor: true }, { keyNumber: 1, isMinor: false }, true))
assert(!isSuitableKey({ keyNumber: 12, isMinor: false }, { keyNumber: 1, isMinor: true }, true))

// Non-adjacent across the seam should still be rejected.
assert(!isSuitableKey({ keyNumber: 12, isMinor: true }, { keyNumber: 2, isMinor: true }))
assert(!isSuitableKey({ keyNumber: 11, isMinor: true }, { keyNumber: 1, isMinor: true }))
