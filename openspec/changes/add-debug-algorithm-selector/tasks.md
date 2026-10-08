## 1. Debug-mode gate

- [ ] 1.1 In `src/Planner.js`, parse `window.location.search` on
      mount; if `debug=1` is present, set
      `sessionStorage['mixtape_planner.debug'] = '1'`.
- [ ] 1.2 Derive an in-component `debug` boolean from
      `sessionStorage`. Use it to conditionally render the debug
      affordances.
- [ ] 1.3 Add a "Disable debug" `Button` that clears the
      sessionStorage key and updates state.

## 2. DFS worker wrapper

- [ ] 2.1 Add `src/lib/graphWalkWorker.js` — a thin worker that
      imports `graphWalk` from `src/lib/graphWalk.js`, calls it with
      the message-supplied parameters, and posts a `done` message
      containing the resulting paths.
- [ ] 2.2 Verify that the recursive `setImmediate`-driven iteration
      in `graphWalk.js` runs correctly under `workerize-loader`'s
      worker polyfill; if not, document and stub a small polyfill in
      the wrapper.
- [ ] 2.3 Confirm `src/lib/graphWalk.js` is unchanged.

## 3. Algorithm selector + dispatch

- [ ] 3.1 In `src/Planner.js`, render an Algorithm `Select` with
      values `dfs`, `best-first`, `astar` (default `astar`), gated
      on `debug`.
- [ ] 3.2 In the Generate Order `onClick`, dispatch to the matching
      worker based on the current selection (DFS worker, legacy
      `breadthWalk.js` worker, or A\* worker).
- [ ] 3.3 Reuse the existing message-handling logic for streaming
      paths from `breadthWalk.js` and A\*; for DFS, populate the
      paths state from the single `done` message.

## 4. Stats block

- [ ] 4.1 Record `start = Date.now()` when the worker is constructed
      and `end = Date.now()` when either `done` arrives or the
      timeout fires.
- [ ] 4.2 Compute `bestPenalty = Math.min(...paths.map(p => p.penalty))`
      after each run.
- [ ] 4.3 Render a Stats block above the result chart showing
      `algorithm`, `(end - start)/1000` seconds, `paths.length`,
      `bestPenalty`. Gate on `debug`.

## 5. Documentation

- [ ] 5.1 Add a short note to the README explaining `?debug=1`,
      what it surfaces, and the "Disable debug" affordance.
- [ ] 5.2 Update `docs/algorithm-analysis.md` to mention the debug
      selector as the new way to A/B compare the three algorithms.

## 6. Verification

- [ ] 6.1 Load the Planner without the query string; confirm no
      debug affordances are visible.
- [ ] 6.2 Load with `?debug=1`; confirm the selector, "Disable
      debug" button, and Stats block render.
- [ ] 6.3 Run each algorithm in turn; confirm the wall-clock,
      paths, and best-penalty values look sane.
- [ ] 6.4 Reload the page without the query string; confirm debug
      mode survives.
- [ ] 6.5 Click "Disable debug"; confirm the affordances disappear
      and a reload without `?debug=1` does not bring them back.
