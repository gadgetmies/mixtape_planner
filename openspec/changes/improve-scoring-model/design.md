## Context

The current penalty is purely a per-position curve fit. Both the DFS in
`graphWalk.js` and the best-first search in `breadthWalk.js` filter by:

- Harmonic compatibility (`isSuitableKey`).
- Pairwise tempo difference (`calculateTempoDifference`).
- Optional per-track tolerance against the target curve.

Listeners experience much more than curve fit. Two paths with identical
average deviation can feel completely different if one of them has wild
energy jumps between adjacent tracks.

This change extends the scoring model in three directions:
**smoothness**, **tempo curve**, and **more tempo ratios**. Per the
user's separation requirement, the model changes are applied only to the
new A\* algorithm in `src/lib/astarWalk.js`. The legacy `graphWalk.js`
and `breadthWalk.js` keep their current scoring model.

An earlier draft of this change also added time-signature filtering and
imported extra audio features from Spotify (`loudness`, `acousticness`,
`liveness`). Those depended on Spotify's `audio-features` endpoint,
which is deprecated. Spotify is being removed in
`remove-spotify-integration`, so those items are dropped from this
design. The TSV importer is already generic over additional property
columns, so users can supply such fields manually if they have them.

## Goals / Non-Goals

**Goals:**

- Reward smoother transitions in addition to curve fit, in A\*.
- Allow the user to express a tempo arc, applied in A\*.
- Stop filtering out tracks that are actually mixable at 1.5× or 1.33×,
  in A\*'s tempo-distance helper.
- Keep the existing DFS / best-first algorithms unchanged so users can
  A/B-compare scoring models.

**Non-Goals:**

- This change does NOT modify `graphWalk.js` or `breadthWalk.js`.
- This change does NOT introduce a new algorithm — that is
  `add-astar-search`.
- This change does NOT introduce ML / learned scoring. The model stays
  hand-tuned and interpretable.
- This change does NOT add time-signature, loudness, acousticness, or
  liveness handling — see `remove-spotify-integration`.

## Decisions

### 1. Scope: A\* only

The user has asked that legacy algorithm files stay frozen to bug-fix
deltas only. Scoring improvements are real behaviour changes, so they
land exclusively in `src/lib/astarWalk.js`. The selector added by
`add-astar-search` lets users still pick the legacy algorithm if they
want the old scoring back.

If a helper is currently shared (e.g. `penalties.js`,
`calculateTempoDifference`), we will either:

- Add new helpers used only by A\* (preferred), or
- Add new optional parameters to existing helpers, defaulting to the
  current behaviour.

We will NOT modify a shared helper's default behaviour in a way that
changes legacy output.

### 2. Smoothness term

Add to the A\* per-step penalty:

```
smoothness(i) = α · |track[i].property − track[i-1].property|
```

with `α` configurable (default `0.5`, range `0..2`). At `α = 0` the
A\* algorithm's behaviour reduces to the pure curve-fit model used by
the legacy algorithms (modulo other A\*-specific additions).

We chose a linear (L1) term because the existing curve penalty is L1;
the two combine without normalisation tricks. A quadratic term
penalises single big jumps harder relative to many small jumps —
interesting but harder to reason about; defer to a follow-up if users
want it.

### 3. Tempo target curve

Today only the user's selected `targetProperty` has a target curve.
Tempo participates only in the hard pairwise filter. Under A\* we add
tempo as a *second* target curve with its own selectable shape
(raising saw, saw, sine, manual). Its per-position contribution is
weighted by `β` (default `0.3`, range `0..2`); at `β = 0` tempo is
only the pairwise filter, matching legacy behaviour.

A\*'s admissible heuristic includes a lower bound on the remaining
tempo-curve contribution to remain admissible with this new term:

```
h_tempo(pos, remaining) =
    β · Σ over i in pos+1..targetLength-1 of
        min over t in remaining of |target_tempo[i] − t.tempo|
```

### 4. More tempo ratios (A\* only)

A\* uses a forked `calculateTempoDifferenceAstar` that returns
`min over r in {1, 2, 1/2, 3/2, 2/3, 4/3, 3/4}` of the absolute
percentage deviation. This admits 1.5× and 1.33× transitions that DJs
treat as trivially mixable today.

The legacy helper used by `graphWalk.js` and `breadthWalk.js` is
untouched, so their results do not shift.

## Risks / Trade-offs

- **Smoothness can over-constrain.** A pure energy curve from 0 to 10
  *requires* jumps. Smoothness rewards small steps. Users who want a
  dramatic curve will need to set `α` low. Default of 0.5 chosen so
  curve fit still dominates.
- **Tempo curve can conflict with pairwise filter.** If the target
  curve asks for a 130 BPM at position 5 but the only key-compatible
  candidate is 100, the search will return no path. Document this as
  intentional — it is what the constraint set says.
- **Two scoring models coexist.** A\* and legacy now produce
  numerically incomparable penalties. The result panel must clarify
  which algorithm produced the displayed penalty.
- **More target dimensions = more user knobs.** The advanced-options
  panel grows. Keep defaults sensible so most users never open it.
