import * as R from 'ramda'

import { limits, normalize } from './arrayHelppers'
import { findSuitableTracksByKey, keyDistance } from './keys'
import { promiseOrTimeout } from './promiseHelpers'
import { penaltyFn } from './penalties'
import * as seedrandom from 'seedrandom'

export const graphWalk = async ({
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
  const minAndMaxValuesForPenalties = Object.fromEntries(
    Object.keys(penalties).map((key) => {
      const values = R.map(R.path(['properties', key]), tracks)
      return [key, limits(values)]
    })
  )

  const penaltyLookup = R.mapObjIndexed((_, key, ps) => {
    const { min, max } = minAndMaxValuesForPenalties[key]

    return {
      weight: ps[key].weight,
      values: normalize(min, max)(R.range(0, targetLength).map((i) => ps[key].fn(i))),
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

  let routes = []

  function storeRoute(node, currentPenalty, outro) {
    let path = []
    let currentNode = node
    while (currentNode !== null) {
      path.push(currentNode.track)
      currentNode = currentNode.previous
    }

    let reversedPath = R.reverse(path)
    let route = {
      penalty: currentPenalty,
      path: outro === undefined ? reversedPath : [...reversedPath, outro]
    }

    routes.splice(0, 0, route)

    console.log(`Found route with penalty: ${currentPenalty}`)
  }

  // TODO: make this a generator
  const iterate = (paths, outro) => {
    return new Promise((accept) =>
      setImmediate(async () => {
        let nextPaths = []
        for (const node of paths) {
          const penalty = calculatePenalty(node.currentLength, node.track)
          const currentPenalty = node.penalty + penalty
          const atTargetLength = node.currentLength === targetLength - (outro === undefined ? 1 : 2)
          const suitableTracks = atTargetLength
            ? undefined
            : findSuitableTracksByKey(node.track, node.tracksLeft, useConservativeKeyTransitions)
              .filter((t) => calculateTempoDifference(node.track, t) < maxTempoDifference)
              .filter((t) => !filterByPenalty || calculatePenalty(node.currentLength + 1, t) < tolerance)

          if (atTargetLength) {
            storeRoute(node, currentPenalty, outro)
          }

          const tooFarFromOutro =
            outro !== undefined && keyDistance(false)(node.track, outro) > targetLength - node.currentLength - 3

          if (
            tooFarFromOutro ||
            atTargetLength ||
            suitableTracks.length === 0
          ) {
            return accept()
          }

          suitableTracks.sort((a, b) => calculatePenalty(node.currentLength + 1, b) - calculatePenalty(node.currentLength + 1, a))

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

        await iterate(
          nextPaths,
          outro
        )

        return accept()
      })
    )
  }

  const graphStart = Date.now()

  await promiseOrTimeout(
    () =>
      iterate(
        [{
          previous: null,
          track: intro,
          tracksLeft: R.without([intro, outro], tracks).sort(() => seedrandom(seed) - 0.5),
          currentLength: 0,
          currentPenalty: 0,
        }],
        outro
      ),
    timeout * 60 * 1000
  )

  const graphTime = Date.now() - graphStart

  console.log('Graph done')
  console.log(`Tracks: ${tracks.length}, Graph time: ${graphTime}`)

  return routes
}
