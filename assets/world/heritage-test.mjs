import assert from 'node:assert/strict'
import { normalizePlanModel, starter, blocked } from './project/plan.js'
import { roofParts } from './project/heritage.js'
import { createWorld } from './dist/world.mjs'
import { site } from './dist/project.mjs'
const draft = starter()
draft.plan.finish = 'heritage'
const m = normalizePlanModel(draft)
assert.deepEqual(normalizePlanModel(JSON.parse(JSON.stringify(m))), m)
assert.equal(roofParts(m.plan).wing, null)
for (const [k, v] of Object.entries({
  rise: -1,
  spire: 7,
  trim: 'red',
  roof: 'blue',
  number: 4.2,
  teeth: 0,
  archWidth: 2,
  transom: 0,
})) {
  const bad = structuredClone(m)
  bad.plan.decor[k] = v
  assert.throws(() => normalizePlanModel(bad))
}
const engine = createWorld({ builders: { site } })
function show(model) {
  const a = normalizePlanModel(model)
  for (const params of [
    a,
    { ...a, preview: true },
    { ...a, cut: true },
    { ...a, cut: true, structure: true },
  ]) {
    engine.dispatch({ op: 'load', world: { version: 1, objects: [{ id: 'sample', type: 'site', params }] } })
  }
}
show(m)
m.plan.outline = [
  [-2, -9],
  [6, -9],
  [6, 8],
  [-2, 8],
  [-7, 8],
  [-7, -6],
  [-2, -6],
]
m.plan.openings = [
  { wall: 3, kind: 'door', at: 1.45, w: 1.2, h: 2.4, sill: 0 },
  ...[2, 4, 6].map((at) => ({ wall: 2, at, w: 1.1, h: 2, sill: 0.8, kind: 'window' })),
]
m.levels = 2
m.h = 4.15
m.plan.decor.number = 42
assert.equal(roofParts(m.plan).wing.r, -2)
assert(!blocked(m.plan, [-3.45, 8]))
show(m)
m.plan.outline[0][0] = -1.5
assert.equal(roofParts(m.plan), null)
show(m)
engine.dispose()
console.log('PASS carved facade, L footprint, rectangular roof, fallback, door, cut and structure')
