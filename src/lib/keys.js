// Camelot wheel has 12 positions; distance is the shorter arc on the circle.
export const wheelDistance = (a, b) => {
  const raw = Math.abs(a - b)
  return Math.min(raw, 12 - raw)
}

export const isSuitableKey = (t1, t2, useConservativeKeyTransitions = false) =>
  wheelDistance(t1.keyNumber, t2.keyNumber) <= 1 &&
  (!useConservativeKeyTransitions || t1.isMinor === t2.isMinor || t1.keyNumber === t2.keyNumber)

export const findSuitableTracksByKey = (current, tracks, useConservativeKeyTransitions = false) => {
  return tracks.filter((t) => isSuitableKey(current, t, useConservativeKeyTransitions))
}

export const keyDistance = (useConservativeKeyTransitions) => (t1, t2) =>
  wheelDistance(t1.keyNumber, t2.keyNumber) +
  (useConservativeKeyTransitions && t1.isMinor !== t2.isMinor ? 1 : 0)

export const getKeyString = (keyNumber, isMinor) => `${keyNumber}${isMinor ? 'B' : 'A'}`
