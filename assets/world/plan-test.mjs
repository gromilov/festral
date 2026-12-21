import assert from 'node:assert/strict'
import {
  normalizePlanModel as validate,
  starter,
  extend,
  nearest,
  area,
  blocked,
} from './project/plan.js'
import { rooms } from './project/rooms.js'

import { project, site, item, free, local, eyeHeight } from './dist/project.mjs'
import { createWorld } from './dist/world.mjs'
const m = starter({ yaw: 37 }),
  p = m.plan
p.partitions.push({ a: [-2, -4], b: [-2, 4] })
p.openings.push({ wall: 4, at: 3, w: 0.9, h: 2.1, sill: 0, kind: 'door' })
extend(p, nearest(p, [5, 0]), 3, 2)
assert.deepEqual(validate(m).plan, p)
assert.equal(area(p.outline), 86)
assert.deepEqual(
  rooms(p)
    .map((r) => r.size)
    .sort(),
  [24, 62],
)
assert.equal(p.openings.at(-1).wall, 8)
assert(!blocked(p, [-2, -1]))
assert(blocked(p, [-2, 1]))
assert(!blocked(p, [0, 4]))
assert(blocked(p, [7, 0]))
function invalid(fn) {
  const bad = structuredClone(m)
  fn(bad.plan)
  assert.throws(() => validate(bad))
}
invalid((q) => q.partitions.push({ a: [0, 0], b: [8, 2] }))
invalid((q) => q.openings.push(q.openings[0]))
invalid((q) => (q.openings[0].h = 3))
invalid((q) => (q.outline[0] = [5, 4]))
assert.equal(
  area(
    validate({ ...m, plan: { ...p, outline: p.outline.slice().reverse(), openings: [] } }).plan.outline,
  ),
  -86,
)
const simple = starter()
simple.plan.openings = []
simple.plan.outline = [
  [0, 0],
  [6, 0],
  [5, 4],
  [2, 4],
  [2, 2],
  [0, 2],
]
validate(simple)
simple.plan.partitions = [{ a: [0, 2], b: [4, 4] }]
assert.throws(() => validate(simple))
simple.plan.partitions = []
const engine = createWorld({ builders: { site } })
for (const model of [
  validate(m),
  validate(simple),
  validate({ ...m, plan: { ...p, type: 'flat', system: 'brick' } }),
]) {
  const { sites, ground } = project({ markers: [{ folder: 'sample', model, lat: 50, lon: 40 }] })
  const a = sites[0]

  if (model.plan === p || model.plan.outline.length === 8) {
    assert(!free(sites, ...local(a, -2, 1)))
    assert(free(sites, ...local(a, -2, -1)))
    assert.equal(eyeHeight(sites, ground, ...local(a, 0, 1)), a.y + 0.025 + 1.65)
  }
  engine.dispatch({ op: 'load', world: { version: 1, objects: [item(a)] } })
  engine.dispatch({ op: 'patch', id: a.id, params: { structure: true, cut: true } })
}
engine.dispose()
console.log(
  'PASS annex, rooms, partition, door, openings, concave footprint, local rotation, both systems',
)
