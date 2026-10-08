// Default behaviour of the headless core, pinned by fixed-seed snapshots.
//
// src/test/helpers/coreDefaults.snapshot.json was recorded from the core as
// recovered from the tfe vendored bundle (byte-identical rebuild of tfe
// 20510a91), before any feature change. Every later change must leave these
// results identical when its new inputs are absent or neutral (coreWindow.js /
// coreLabel.js re-check them with neutral inputs).
import assert from 'assert'
import { planSet, planStart, planStep } from '../lib/setPlannerCore'
import { defaultCases } from './helpers/coreCrates'
import snapshot from './helpers/coreDefaults.snapshot.json'

const cases = defaultCases()
assert.deepStrictEqual(Object.keys(cases).sort(), Object.keys(snapshot).sort())

for (const [name, params] of Object.entries(cases)) {
  // timeoutMs = 0 => run to DFS exhaustion: fully deterministic for a seed.
  assert.deepStrictEqual(planSet(params), snapshot[name], `planSet ${name} matches the snapshot`)

  // The incremental API reaches the same result.
  assert.deepStrictEqual(planStart(params), { started: true })
  const { done, ...rest } = planStep(0)
  assert.strictEqual(done, true)
  assert.deepStrictEqual(rest, snapshot[name], `planStart/planStep ${name} matches the snapshot`)
}

// Sanity: the snapshots are non-trivial (complete, k candidates, some rated).
for (const name of Object.keys(snapshot)) {
  assert.strictEqual(snapshot[name].partial, false)
  assert.strictEqual(snapshot[name].candidates.length, 5)
}
assert.ok(snapshot.rated.candidates.some((c) => c.ratings.some((r) => r != null)))

console.log('coreDefaults tests passed')
