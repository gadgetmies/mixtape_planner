// Recovered from the track-feature-extractor vendored bundle
// (apps/desktop/vendor/setplanner_core.js at tfe 20510a91).
//
// esbuild entry for the embeddable, headless set-ordering bundle. Bundled to a
// single IIFE (`yarn build:core`) and loaded into an embedded V8 (mini-racer)
// by track-feature-extractor, which calls these globals. JSON in, JSON out --
// no Worker/DOM/postMessage. See ./lib/setPlannerCore.js.

import { planSet, planStart, planStep } from './lib/setPlannerCore'

globalThis.planSet = planSet
globalThis.planStart = planStart
globalThis.planStep = planStep
