// Recovered from the track-feature-extractor vendored bundle
// (apps/desktop/vendor/setplanner_core.js at tfe 20510a91); the original
// comments were lost in bundling. See docs/core-recovery.md.
//
// Headless, Worker-free set-ordering core: JSON in, JSON out, synchronous, no
// DOM / postMessage / third-party code, so it can run in an embedded V8
// (mini-racer) inside track-feature-extractor. The web UI still uses
// breadthWalk.js.
//
//   planSet(params)       -> run to the time budget / tree exhaustion at once
//   planStart(params)     -> start an incremental (anytime) plan
//   planStep(sliceMs)     -> advance it by one slice; returns the current
//                            best-so-far result plus `done`

import { buildContext } from './walks/context'
import { createSearch } from './walks/search'

const emptyResult = (p) => ({
  seed: p.seed || 0,
  candidates: [],
  found: 0,
  expanded: 0,
  timedOut: false,
  partial: false,
})

export function planSet(params) {
  const p = params || {}
  if (!p.n || p.n <= 0) return emptyResult(p)
  const ctx = buildContext(p)
  const search = createSearch(ctx)
  search.run(ctx.timeoutMs > 0 ? ctx.timeoutMs : Infinity)
  return search.result()
}

let _current = null

export function planStart(params) {
  const p = params || {}
  if (!p.n || p.n <= 0) {
    _current = null
    return { started: false }
  }
  _current = createSearch(buildContext(p))
  return { started: true }
}

export function planStep(sliceMs) {
  if (!_current) return { candidates: [], done: true, found: 0, expanded: 0, timedOut: false, partial: false }
  const done = _current.run(sliceMs > 0 ? sliceMs : Infinity)
  return { ..._current.result(), done }
}
