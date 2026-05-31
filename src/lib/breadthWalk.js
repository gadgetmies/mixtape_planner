import * as R from 'ramda'

import { limits, normalize } from './arrayHelppers'
import { findSuitableTracksByKey, keyDistance } from './keys'
import { absoluteSine, normalizedSine, penaltyFn, raisingSaw, saw } from './penalties'
import * as seedrandom from 'seedrandom'

const penaltyFns = {
  saw,
  raisingSaw,
  absoluteSine,
  normalizedSine,
}

const MAX_PATHS = Infinity

export const run = async ({
  tracks,
  intro,
  outro,
  targetLength,
  penalties,
  tolerance,
  maxTempoDifference,
  useConservativeKeyTransitions,
  seed,
  filterByPenalty = true,
  timeout = 0.5,
}) => {
  console.log({
    tracks,
    intro,
    outro,
    targetLength,
    penalties,
    tolerance,
    maxTempoDifference,
    useConservativeKeyTransitions,
    seed,
    filterByPenalty,
    timeout,
  })

  // State is local to this invocation so two back-to-back runs cannot
  // poison each other via stale best-so-far records.
  let foundPaths = 0
  let lowestPenalties = []

  const minAndMaxValuesForPenalties = Object.fromEntries(
    Object.keys(penalties).map((key) => {
      const values = R.map(R.path(['properties', key]), tracks)
      return [key, limits(values)]
    })
  )

  const penaltyLookup = R.mapObjIndexed((_, key, ps) => {
    const { min, max } = minAndMaxValuesForPenalties[key]

    const penaltyDetails = ps[key]
    return {
      values: normalize(
        min,
        max
      )(
        R.range(0, targetLength).map((i) => {
          const fn = penaltyDetails.fn
          return penaltyFns[fn.name](...fn.args)(i)
        })
      ),
      weight: penaltyDetails.weight,
    }
  }, penalties)

  const calculatePenalty = (level, track) => {
    const mapped = Object.keys(penaltyLookup).map((name) => {
      const penaltyObj = penaltyLookup[name]
      return penaltyObj.weight * penaltyFn(penaltyObj.values[level], track.properties[name])
    })
    return R.sum(mapped)
  }

  const calculateTempoDifference = (t1, t2) => {
    const normalDiff = Math.abs(1 - Math.min(t1.tempo, t2.tempo) / Math.max(t1.tempo, t2.tempo))
    const scaledDiff = Math.abs(1 - (Math.min(t1.tempo, t2.tempo) * 2) / Math.max(t1.tempo, t2.tempo))
    return Math.min(normalDiff, scaledDiff) * 100
  }

  function createRoute(node, currentPenalty, outro) {
    let path = []
    let currentNode = node
    while (currentNode !== null) {
      path.unshift({ ...currentNode.track, penalty: currentNode.currentPenalty, position: currentNode.currentLength })
      currentNode = currentNode.previous
    }

    path[0].locked = true

    console.log(`Found route with penalty: ${currentPenalty}`)
    return {
      penalty: currentPenalty,
      path:
        outro === undefined
          ? path
          : [...path, { ...outro, penalty: currentPenalty, locked: true, position: node.currentLength + 1 }],
    }
  }

  // Construct exactly one seeded RNG and shuffle with Fisher–Yates.
  // The previous form `sort(() => seedrandom(seed) - 0.5)` built a new RNG
  // per comparator call and subtracted 0.5 from an object, yielding NaN —
  // the comparator never indicated an order, so no shuffle happened.
  const rng = seedrandom(String(seed))
  const initialTracksLeft = R.without([intro, outro], tracks)
  for (let i = initialTracksLeft.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[initialTracksLeft[i], initialTracksLeft[j]] = [initialTracksLeft[j], initialTracksLeft[i]]
  }

  let nextPaths = [
    {
      previous: null,
      track: intro,
      tracksLeft: initialTracksLeft,
      currentLength: 0,
      currentPenalty: 0,
    },
  ]

  const iterate = async (paths, outro) => {
    if (foundPaths > MAX_PATHS) {
      return
    }

    for (const node of paths) {
      if (
        (node.currentPenalty > lowestPenalties[targetLength] && node.currentLength > targetLength / 2) ||
        node.currentPenalty > (lowestPenalties[node.currentLength] || Infinity) * 2
      ) {
        console.log('Penalty too high')
        // Skip just this node; the remaining nodes in the batch are
        // independent and must still be processed.
        continue
      }

      lowestPenalties[node.currentLength] = Math.min(
        lowestPenalties[node.currentLength] || Infinity,
        node.currentPenalty
      )
      /*
      console.log(`Next paths`, nextPaths.length)
      console.log(`Current length: ${node.currentLength}`)
      console.log(`Current penalty: ${node.currentPenalty}`)
      console.log(`Tracks left:`, node.tracksLeft.length)
 */
      const penalty = calculatePenalty(node.currentLength, node.track)
      const currentPenalty = node.currentPenalty + penalty
      const atTargetLength = node.currentLength === targetLength - (outro === undefined ? 1 : 2)
      const suitableTracks = atTargetLength
        ? undefined
        : findSuitableTracksByKey(node.track, node.tracksLeft, useConservativeKeyTransitions)
            .filter((t) => calculateTempoDifference(node.track, t) < maxTempoDifference)
            .filter((t) => !filterByPenalty || calculatePenalty(node.currentLength + 1, t) < tolerance)

      if (atTargetLength) {
        foundPaths++
        console.log('Path found')
        postMessage({ type: 'path', path: createRoute(node, currentPenalty, outro) })
      }

      const tooFarFromOutro =
        outro !== undefined && keyDistance(false)(node.track, outro) > targetLength - node.currentLength - 3

      if (tooFarFromOutro || atTargetLength || suitableTracks.length === 0) {
        console.log('Too far from outro or no suitable tracks found')
        // Skip just this node; the remaining nodes in the batch are
        // independent and must still be processed.
        continue
      }

      suitableTracks.sort(
        (a, b) => calculatePenalty(node.currentLength + 1, b) - calculatePenalty(node.currentLength + 1, a)
      )

      let index = 0
      for (const t of suitableTracks) {
        if (node.currentLength === 0) {
          console.log(`${Math.round(index / suitableTracks.length)}%`)
          index++
        }

        nextPaths.push({
          previous: node,
          track: t,
          tracksLeft: R.without([t], node.tracksLeft),
          currentLength: node.currentLength + 1,
          currentPenalty: node.currentPenalty + penalty,
        })
      }
    }
  }

  const graphStart = Date.now()

  while (nextPaths.length > 0 && foundPaths < MAX_PATHS) {
    // TODO: order first by length, then by penalty? Or use remaining tracks?
    nextPaths.sort((a, b) => {
      const value = a.currentPenalty / a.currentLength - b.currentPenalty / b.currentLength
      if (value !== 0) return value
      // Deterministic, transitive tiebreaker: compare track ids of the
      // tail node, then length. `Math.random() - 0.5` is non-transitive
      // and undefined behaviour for Array.prototype.sort.
      const aId = a.track && a.track.id != null ? String(a.track.id) : ''
      const bId = b.track && b.track.id != null ? String(b.track.id) : ''
      if (aId < bId) return -1
      if (aId > bId) return 1
      return a.currentLength - b.currentLength
    })

    await iterate(nextPaths.splice(0, !foundPaths ? 1 : 100), outro)
    //console.log('Moving to next batch', nextPaths.length)
  }

  const graphTime = Date.now() - graphStart

  console.log('Graph done')
  console.log(`Tracks: ${tracks.length}, Paths: ${foundPaths}, Graph time: ${graphTime}`)
  postMessage({ type: 'done' })
}
