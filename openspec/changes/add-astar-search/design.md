## Context

`src/lib/breadthWalk.js` is the current in-worker search engine. It is
greedy best-first with:

- A flat `Array<Node>` frontier sorted in full on every outer iteration
  (`breadthWalk.js:186-195`).
- A heuristic of `currentPenalty / currentLength` — average past cost,
  no estimate of remaining cost.
- No cap on frontier size.
- Per-child cloning of the remaining-tracks array via `R.without`.
- Direct `postMessage` calls from inside the algorithm.

These choices make the search scale poorly and produce inconsistent
quality.

This change introduces a parallel algorithm in a new file
(`src/lib/astarWalk.js`) without touching `breadthWalk.js`. The two
implementations co-exist and the user picks between them. Bug fixes
landing in `breadthWalk.js` are covered by `fix-search-algorithm-bugs`
and are out of scope here.

## Goals / Non-Goals

**Goals:**

- Provide a bounded-beam A\* algorithm in a self-contained new file.
- Use an admissible heuristic so that, with infinite beam width, the
  first complete path popped is provably optimal under the L1 penalty
  model.
- Bound memory via a configurable beam width.
- Avoid per-child array cloning by representing remaining tracks as a
  `bigint` bitmask.
- Decouple the algorithm from the Web Worker context via injected
  callbacks.
- Allow the user to compare both algorithms side-by-side via an
  Algorithm selector.

**Non-Goals:**

- This change does NOT modify `breadthWalk.js` in any way. Bugs in that
  file are tracked separately in `fix-search-algorithm-bugs`.
- This change does NOT alter the scoring model (smoothness, tempo
  curve, etc.) — that is covered by `improve-scoring-model`, which
  layers on top of the new algorithm.
- This change does NOT introduce a new algorithm beyond A\* / beam
  search (e.g. genetic, ILS).

## Decisions

### 1. Brand-new file, not a rewrite

Putting A\* in `astarWalk.js` (with a thin `astarWorker.js` wrapper)
lets reviewers diff one self-contained module instead of a delta against
202 lines of unrelated legacy code. It also lets us ship the algorithms
side-by-side under a selector, so users can A/B-compare on real
playlists before we commit to deprecating the old one.

### 2. Binary heap over sorted array

Pushing one item costs `O(log N)` on a heap vs the amortised cost of an
unsorted push followed by an eventual full re-sort. For frontiers in the
10⁴–10⁵ range, this is the difference between sub-millisecond per pass
and double-digit milliseconds per pass.

We will use `heap-js` (small, well-maintained, no transitive deps).
Alternative: a ~50-line in-repo implementation in `src/lib/heap.js` —
viable, and arguably preferable to avoid a new dependency.

### 3. Admissible heuristic

Define:

```
h(pos, remaining) =
    Σ over i in pos+1..targetLength-1 of
        min over t in remaining of |target[i] − t.property|
```

This is a lower bound on any continuation's remaining penalty: for each
remaining position the best any reachable track can do is the minimum
deviation among the remaining set, and we do not enforce key/tempo
compatibility in the bound (we may under-estimate, never over-estimate).
Therefore A\* with `f = g + h` is admissible and the first popped
complete path is optimal under the L1 penalty model — within the beam.

Compute `h` incrementally where possible: each child decreases the
remaining set by one and advances position by one, so the previous `h`
can be adjusted in `O(remaining_positions)` rather than recomputed from
scratch. For typical sizes this is the right trade-off; full
incremental maintenance is more code than it is worth at these problem
sizes.

### 4. Beam cap

Real-world inputs (100 tracks, target 30) generate frontiers in the
hundreds of thousands without a cap. We will cap the heap at `K`
(default 5000, configurable). When `size > K`, drop the worst (max-`f`)
entry. This is no longer optimal — it is beam search — but in practice
the optimal path is always retained for reasonable `K`.

### 5. Bitmask remaining set

`tracks.length` is bounded by playlist size — realistically ≤ 256. A
`bigint` bitmask lets us:

- Test membership in `O(1)`: `(remaining >> i) & 1n`.
- Iterate via bit-scan.
- Clone in `O(1)` (bigints are immutable).
- Remove in `O(1)`: `remaining ^ (1n << i)`.

`R.without` is `O(n)` per call and allocates a fresh array. The bitmask
removes both costs.

### 6. Inject callbacks instead of calling `postMessage`

`astarWalk.run({ ..., onPath, onDone, shouldStop })`. The
`astarWorker.js` wrapper wires these to `postMessage(...)` and to a
worker-side `stop` message that flips a flag returned by `shouldStop`.

Benefits:

- Algorithm is testable from Node / jest without a worker.
- Future non-worker callers (e.g. an SSR or CLI) become possible.
- Cancellation becomes explicit: the algorithm checks `shouldStop()`
  between expansions and exits promptly.

### 7. No user-facing algorithm selector

Originally this design proposed a user-facing `Select` switching
between `best-first` and `astar`. End users do not care which
algorithm produced the result, only the result itself, so we drop the
selector from the default UI. A\* is wired in unconditionally as the
default Generate Order target. The legacy `breadthWalk.js` module is
left in the codebase so a separate debug feature can invoke it for
A/B comparison.

Algorithm switching as a developer aid is moved to a separate change
(`add-debug-algorithm-selector`), which adds a `?debug=1`-gated panel
with a 3-way selector (DFS, best-first, A\*) and comparison metrics.

## Risks / Trade-offs

- **Two algorithms to maintain.** Carrying both is the price of
  side-by-side comparison. Plan to deprecate `breadthWalk.js` after a
  few weeks of positive feedback on A\*.
- **Beam cap discards potentially good paths.** Mitigated by making `K`
  configurable; default chosen empirically. Document in the analysis
  doc.
- **Heuristic computation cost.** A naive `h` recomputation per node is
  `O(targetLength · remaining_count)`. For 30 positions × 100 tracks
  that is 3000 ops per node. We will measure; if it dominates we will
  move to an incremental update.
- **`bigint` is slower than `Number` for small operations on some
  engines.** We are doing at most a few bit operations per child push
  and one membership test per candidate; the overall cost is dwarfed by
  penalty computation. Verified during implementation, not a priori.
- **Behavioural change visible to the user.** With the new heuristic
  and early stop, the order and number of returned paths will differ
  from the existing best-first algorithm. Document this in the release
  notes for the `breadth` branch and call it out in the selector.
