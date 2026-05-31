# Mixtape Planner — Algorithm Analysis

Analysis of the two track-ordering algorithms in this codebase, the bugs they
contain, and a prioritised list of improvements.

- **`src/lib/graphWalk.js`** — recursive depth-first search (DFS). Lives on
  `main` and on `breadth`. Wired into the UI on `main`.
- **`src/lib/breadthWalk.js`** — best-first frontier search in a Web Worker
  (despite the name, it is **not** classic BFS). Only on the `breadth` branch.
  Wired into the UI there.

Both algorithms share the helpers in `keys.js`, `penalties.js` and
`arrayHelppers.js`, and they inherit several of the same bugs from those
helpers.

---

## 1. Background concepts

### 1.1 The Camelot wheel

Harmonic mixing relies on the Camelot key system: 12 positions arranged in a
circle, with an inner ring (minor, `A`) and an outer ring (major, `B`).
Adjacent positions on the wheel sound compatible.

```
                  12B ── 1B
              11B            2B
          10B                    3B
        9B        (outer = B)       4B
        8B        (inner = A)       5B
          7B                    6B
              6B            7B
                  ...... ......
```

The current rules in `keys.js`:

| Transition                              | Allowed?                                  |
|-----------------------------------------|-------------------------------------------|
| Same number, same mode (`5A → 5A`)      | yes                                       |
| Same number, swap mode (`5A → 5B`)      | yes (unless conservative mode is on)      |
| Adjacent on wheel (`5A → 4A` or `6A`)   | yes                                       |
| Diagonal (`5A → 4B`)                    | only if conservative mode is **off**      |
| Anything else                           | no                                        |

### 1.2 Target curves and penalties

The user picks a target curve (raising saw, saw, abs-sine, manual) for one
property (Energy, Danceability, …). It is sampled at `targetLength` points and
normalised to the property's range:

```
target[i] = normalize(min, max, fn(i))   for i in 0..targetLength-1
```

Per-track penalty at position `i` is `|target[i] − track.property|` (L1
deviation). Path penalty is the sum over all positions.

---

## 2. Algorithm 1 — DFS (`graphWalk.js`)

### 2.1 How it works

```mermaid
flowchart TD
  A[Start at intro<br/>currentLength=0<br/>currentPenalty=0]
  A --> B{At target length?}
  B -->|yes| C[Record path if<br/>penalty < best]
  B -->|no| D[Find suitable tracks<br/>by key + tempo + tolerance]
  D --> E{Too far from outro<br/>or no candidates<br/>or already worse than best?}
  E -->|yes| F[Backtrack]
  E -->|no| G[For each candidate:<br/>recurse with track added]
  G --> B
```

The search is a classic depth-first walk. `setImmediate` is used between
recursions to yield to the event loop. A `Promise.race` provides a wall-clock
timeout.

```
              intro
              /  |  \
            t1   t2   t3
           /  \      / | \
         t4   t5   t6 t7 t8     ← DFS dives all the way down
        /                          one branch before trying the next
       t9
       |
       ...
```

### 2.2 Issues

#### B&B prune is off by one — `graphWalk.js:111` (fixed)

Previously:

```js
if (filterByPenalty && node.currentPenalty > bestRoute.penalty) return
```

`node.currentPenalty` was the cumulative penalty *up to but not including*
this node's contribution. The local `currentPenalty` computed at line 75
already includes it. Using the wrong one let the search descend one extra
ply past the bound — exponential overhead at depth.

Fixed in `fix-search-algorithm-bugs`: the prune now compares the local
`currentPenalty` (post-addition) against `bestRoute.penalty`, so pruning
fires one ply earlier as intended.

#### The seeded shuffle does nothing — `graphWalk.js:152` (fixed)

Previously:

```js
R.without([intro, outro], tracks).sort(() => seedrandom(seed) - 0.5)
```

`seedrandom(seed)` constructed a **new RNG instance** every comparator
call. Subtracting `0.5` from an object yields `NaN`, so the comparator
never indicated an order → no shuffling at all. The `seed` UI control was
dead.

Fixed in `fix-search-algorithm-bugs`: one `seedrandom(String(seed))`
instance per run, then an unbiased Fisher–Yates shuffle. Same input + same
seed now produces identical exploration order.

#### `keyDistance` ignores the Camelot wheel wrap — `keys.js` (fixed)

Previously `keyDistance` returned `Math.abs(t1.keyNumber - t2.keyNumber)`,
which on a circular wheel is wrong: the distance between key `1` and key
`12` is **1**, not 11. This corrupted the `tooFarFromOutro` pruner at
`graphWalk.js:104-105`, killing many valid wrap-around paths.

Fixed in `fix-camelot-key-correctness`: a `wheelDistance(a, b) =
min(|a-b|, 12 - |a-b|)` helper lives in `src/lib/keys.js` and is the
single source of truth used by both `keyDistance` and `isSuitableKey`.

#### `% 11` in `isSuitableKey` — `keys.js` (fixed)

Previously `isSuitableKey` used `Math.abs(t1.keyNumber - t2.keyNumber) %
11 <= 1`, which gave the right answer for a 12-key wheel only by
arithmetic accident and was unreadable. Rewritten in
`fix-camelot-key-correctness` to use the shared `wheelDistance(...) <= 1`
helper.

#### Timeout doesn't actually cancel — `promiseHelpers.js:1-16`

The TODO comment (`// TODO: this does not seem to work`) is right.
`Promise.race` only resolves; it cannot stop the underlying `setImmediate`
chain, which keeps spinning until the recursion naturally completes.

### 2.3 Suggested improvements

1. **Branch-and-bound ordering.** Sort candidate children by next-step
   penalty ascending before recursing. Cheap children first → tight upper
   bound on `bestRoute.penalty` fast → far more pruning later.
2. **Switch DFS → beam search / A\*.** DFS on a 100-track / 30-position
   problem is `O(B^D)`; you only ever see whatever fits inside the timeout.
   Beam search is `O(K·N·B)` and finds equivalent quality far sooner. A\*
   with an admissible heuristic terminates with optimality proofs.
3. **Move the work to a Web Worker.** The DFS blocks React render today;
   the `breadth` branch already proves this works.
4. **Add a smoothness term.** Two paths with identical curve fit but very
   different track-to-track jumps score the same right now. Adding
   `α · |property[i] − property[i-1]|` rewards listenable transitions.

---

## 3. Algorithm 2 — Best-first frontier (`breadthWalk.js`)

### 3.1 How it works

Despite the filename, this is not classic BFS. The outer loop
(`breadthWalk.js:186-195`) is:

```mermaid
flowchart TD
  S[Seed frontier with intro node]
  S --> L{frontier non-empty<br/>and foundPaths < MAX?}
  L -->|no| Z[Done — postMessage 'done']
  L -->|yes| O[Sort entire frontier by<br/>currentPenalty / currentLength]
  O --> P[Pop 1 node<br/>until first path found,<br/>then pop 100 per batch]
  P --> I[iterate batch:<br/>expand each node's<br/>suitable children,<br/>push back onto frontier]
  I --> L
```

So it's **greedy best-first search with batching**, executed inside a Web
Worker. Completed paths stream back to the UI via `postMessage`, which sorts
them by penalty as they arrive.

#### What the frontier looks like

```
   frontier (sorted ascending by penalty/length):

   ┌──────────────┬──────────────┬──────────────┬─────┐
   │ path A       │ path B       │ path C       │ ... │
   │ len=4 p=2.1  │ len=3 p=1.8  │ len=5 p=3.2  │     │
   │ score=0.525  │ score=0.600  │ score=0.640  │     │
   └──────────────┴──────────────┴──────────────┴─────┘
        ↑
        pop next   →   expand its key-compatible children   →   push back
```

### 3.2 Issues

#### `return` should be `continue` — twice — `breadthWalk.js:126, 159` (fixed)

The outer code passes a batch of up to 100 nodes into `iterate(paths, outro)`.
Inside, the loop is `for (const node of paths)`. Previously when **any** node
hit an early-exit condition it `return`ed out of the entire function —
abandoning every remaining node in the batch.

```
   Intended (continue):                Actual (return):

   Batch of 100 nodes                  Batch of 100 nodes
   ┌──┬──┬──┬──┬──┬──┐                ┌──┬──┬──┬──┬──┬──┐
   │ok│ok│✗ │ok│ok│ok│ →              │ok│ok│✗ │..│..│..│ →
   └──┴──┴──┴──┴──┴──┘                └──┴──┴──┴──┴──┴──┘
   skip one, continue                  drop ALL remaining
```

Almost certainly the single biggest perf bug — the effective batch size
was close to 1 whenever pruning fired. Fixed in
`fix-search-algorithm-bugs`: both early-exit branches now `continue` to
the next node in the batch.

#### Module-level mutable state — `breadthWalk.js:16-17` (fixed)

Previously:

```js
let foundPaths = 0
let lowestPenalties = []
```

These lived at module scope and were never reset between runs. It "worked"
only because the UI does `new worker()` on every Generate click — a fresh
worker means a fresh module. The day someone reused the worker, or
imported the module twice, results from previous runs poisoned the next
one.

Fixed in `fix-search-algorithm-bugs`: both are now local `let` bindings
inside `run`, so each invocation starts with empty state.

#### Same seedrandom bug — `breadthWalk.js:109` (fixed)

Identical to §2.2. Fixed alongside the DFS case in
`fix-search-algorithm-bugs`: single seeded RNG + Fisher–Yates.

#### Same `keyDistance` wrap bug — `breadthWalk.js:155` (fixed)

Fixed alongside the DFS case in `fix-camelot-key-correctness`: both
algorithms now consume the wheel-aware `keyDistance` from
`src/lib/keys.js`.

#### `Math.random() - 0.5` as a sort comparator — `breadthWalk.js:190` and `Planner.js` (fixed)

Non-transitive comparators are undefined behaviour in
`Array.prototype.sort`. Fixed in `fix-search-algorithm-bugs`: both
tiebreakers now compare stable track ids (joined path-ids in the
Planner.js case, tail-node id then length in the frontier sort).

#### Wasted local sort — `breadthWalk.js:162`

Children are sorted locally before being pushed onto the frontier, but the
outer loop re-sorts the entire frontier on the next iteration. The local
sort is dead work.

#### Off-by-one in per-track penalty stored in path — `breadthWalk.js:89, 173-179`

Each pushed child stores `currentPenalty: node.currentPenalty + penalty`,
where `penalty` is the **parent's** contribution. The path total at the leaf
is correct, but the per-track penalty written into each node by
`createRoute` is shifted by one position.

```
   Position:    0       1       2       3
   Track:     intro   t1      t2      t3
   "Pen"   :    0     p(0)   p(0)+p(1)  p(0)+p(1)+p(2)
                ↑      ↑          ↑           ↑
                |      |          |           |
   Means:   correct  should be   should be   should be
                     p(0)+p(1)  p(0..2)     p(0..3)
```

UI displays the wrong per-track penalty.

#### Frontier is unbounded — `breadthWalk.js:173`

Every iteration pushes new children, with no cap. For 100 tracks / target
30, the frontier grows into the tens of thousands and the outer loop pays
`O(N log N)` per pass.

```
   N        sort cost per outer pass
   ──────   ─────────────────────────
      100   ~  700 comparisons
    1,000   ~ 10,000
   10,000   ~140,000
  100,000   ~1.7M               ← typical mid-run on a 100-track playlist
```

A binary heap would make push/pop `O(log N)`.

#### Heuristic is not admissible

`currentPenalty / currentLength` is the average cost so far. It is a
*greedy* score, not an A\* score. It does not estimate remaining cost, so
the search frequently expands cheap-so-far paths that are doomed mid-mix.

```
   Greedy best-first              A* with admissible h
   ─────────────────              ────────────────────
   f = g/depth                    f = g + h
                                  h = lower bound on remaining penalty
   sorts by past efficiency       sorts by best plausible total
   can chase a dead end           guaranteed optimal first pop
   for a long time                given an admissible h
```

A simple admissible `h` for this problem:

```
h(position p, tracks remaining R) =
    Σ over i in p+1..targetLength of  min over t in R of |target[i] − t.property|
```

#### First-path latency

Until the first complete path is found, batch size is **1**
(`breadthWalk.js:193`), but the frontier is re-sorted every pass. So while
seeking the first solution it behaves like pure greedy best-first with
`O(N log N)` overhead per single node expanded — usually slower than the
DFS at the same task.

Fix: start with a larger batch, and/or run a quick greedy pass to seed
`lowestPenalties[targetLength]`.

#### `R.without` clones the remaining-tracks array per child — `breadthWalk.js:176`

For 100 tracks × ~5 children × thousands of iterations, that is heavy GC
pressure. Replace with a bitmask (`bigint`) or a persistent Set.

#### Algorithm calls `postMessage` directly — `breadthWalk.js:151, 201`

This couples the algorithm to the Web Worker context and makes it
untestable in isolation. Inject `{ onPath, onDone }` callbacks.

#### `MAX_PATHS = Infinity` — `breadthWalk.js:15`

The only way to stop the worker from inside is to drain the frontier; in
practice it always runs to the UI's timeout. A quality-based early stop
("stop after K paths within X% of best") is what users actually want.

### 3.3 Suggested improvements

1. **Fix `return → continue` first.** Smallest, lowest-risk change with the
   biggest payoff.
2. **Replace the sorted array with a binary heap** (`mnemonist`/`heap-js`).
   Push/pop become `O(log N)`.
3. **Cap the frontier** (beam search). Drop the worst nodes when the heap
   exceeds size K. Bounds memory and tends to improve quality.
4. **Add an admissible `h`** and switch from `g/length` to `f = g + h`.
   Real A\*.
5. **Reset `foundPaths` and `lowestPenalties` inside `run`.**
6. **Drop the local `suitableTracks.sort`.**
7. **Inject `onPath` / `onDone` callbacks** instead of calling
   `postMessage` from the algorithm.
8. **Replace `R.without(...)` with a bitmask** for the remaining-tracks
   set.

---

## 4. Comparison

| Aspect                       | DFS (`graphWalk.js`)                  | Best-first (`breadthWalk.js`)            |
|------------------------------|---------------------------------------|------------------------------------------|
| Algorithm                    | Recursive DFS with B&B                | Greedy best-first with batching          |
| Runs on                      | Main thread                           | Web Worker                               |
| Cancellation                 | Broken (`Promise.race` doesn't stop)  | Real (`worker.terminate()`)              |
| UI feedback                  | All-or-nothing at end                 | Streams paths as found                   |
| Memory                       | `O(depth)` stack                      | Unbounded frontier                       |
| Path diversity in results    | Near-duplicates from one branch       | More variety                             |
| First-path latency           | Fast (greedy DFS)                     | Often slow (1 node / iter pre-first)     |
| Carried-over shared bugs     | seed                                  | seed                                     |

---

## 5. Shared / cross-cutting improvements

Beyond the per-algorithm fixes above:

### 5.1 Penalty / scoring

- **Smoothness term**: penalise track-to-track jumps in the target property,
  not just deviation from the curve.
- **Tempo curve as a first-class target**: today tempo is only constrained
  pairwise; DJs often want a BPM arc across the whole set.
- **More tempo ratios**: `calculateTempoDifference` checks 1× and 2× only.
  80→120 (1.5×, very mixable) currently scores as 33% off and is filtered.
  Add 3/2 and 4/3.

### 5.2 Results

- ~~**Diversity in returned paths.** Today's "N alternatives" buttons in the
  UI are often near-identical because all paths come from the same DFS
  branch (or the same best-first prefix). De-duplicate by Hamming distance
  before returning, or run independent restarts with different seeds.~~ —
  done in `improve-result-diversity-and-ux`: `src/lib/pathDiversity.js`
  exposes `dedupeByHammingDistance` and is wired into the path-handling
  site in `Planner.js`. Default `D = max(1, floor(targetLength / 4))`
  with an advanced-options override.

### 5.3 UX

- ~~**Visualise tempo in the result chart**, not just keys. Tuning
  `maxTempoDifference` is blind right now.~~ — done in
  `improve-result-diversity-and-ux`: the result panel now renders a
  tempo chart with `+/-maxTempoDifference%` reference bands around each
  transition.
- ~~**Expose `filterByPenalty`** instead of gating it on the magic threshold
  `minimumTrackCountForPenalties = 80` in `Planner.js:37`.~~ — done in
  `improve-result-diversity-and-ux`: the magic gate is gone; an explicit
  "Filter by per-step penalty" toggle in advanced options controls the
  behaviour, defaulting to on for playlists larger than 80 tracks but
  visible and overridable at any size.

---

## 6. Prioritised action list

### Quick wins (small change, big impact)

| # | Where                                | What                                                   |
|---|--------------------------------------|--------------------------------------------------------|
| 1 | `breadthWalk.js:126, 159`            | ~~`return` → `continue`~~ — done in `fix-search-algorithm-bugs` |
| 2 | `keys.js:9-10`                       | ~~Make `keyDistance` use `min(d, 12-d)`~~ — done in `fix-camelot-key-correctness` |
| 3 | `graphWalk.js:111`                   | ~~Compare bound against `currentPenalty`, not `node.currentPenalty`~~ — done in `fix-search-algorithm-bugs` |
| 4 | `breadthWalk.js:16-17`               | ~~Move module-level mutable state into `run`~~ — done in `fix-search-algorithm-bugs` |
| 5 | `graphWalk.js:152` / `breadthWalk.js:109` | ~~Fix the seeded shuffle (use `const rng = seedrandom(...)`, Fisher–Yates)~~ — done in `fix-search-algorithm-bugs` |
| 5b | `breadthWalk.js:190` / `Planner.js` | ~~Deterministic sort tiebreaker (no `Math.random() - 0.5`)~~ — done in `fix-search-algorithm-bugs` |

### Medium

| # | Where                                | What                                                   |
|---|--------------------------------------|--------------------------------------------------------|
| 6 | `breadthWalk.js`                     | Replace frontier with a binary heap                    |
| 7 | `breadthWalk.js`                     | Cap frontier size (beam search)                        |
| 8 | `breadthWalk.js`                     | Add admissible `h`, switch to `f = g + h`              |
| 9 | `breadthWalk.js:176`                 | Bitmask / Set for remaining tracks                     |
| 10 | `breadthWalk.js`                    | Inject `onPath` / `onDone` callbacks                   |
| 11 | `keys.js:2`                         | ~~Rewrite `isSuitableKey` using explicit wheel distance~~ — done in `fix-camelot-key-correctness` |

### Larger refactors

| #  | Area                                | What                                                   |
|----|-------------------------------------|--------------------------------------------------------|
| 12 | Scoring model                       | Add smoothness term and tempo target curve             |
| 13 | Result diversity                    | De-duplicate / cluster returned paths                  |
| 14 | UI                                  | Tempo chart + expose advanced filter toggles           |

The first five can be done in an afternoon and remove most of the
correctness landmines. The medium tier turns `breadthWalk.js` into a proper
A\* / beam-search implementation and is where the real quality and speed
gains live.
