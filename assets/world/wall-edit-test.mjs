import assert from 'node:assert/strict'
import { starter, normalizePlanModel as check } from './project/plan.js'
import { resizeWall, shiftWall, splitWall, moveJoint } from './project/wall-edit.js'
import { rooms } from './project/rooms.js'
const m = starter(),
  p = m.plan
p.partitions.push({ a: [-2, -4], b: [-2, 4] }, { a: [-2, 2], b: [5, 2] })
p.openings.push({ kind: 'door', w: 1, h: 2.1, sill: 0, wall: 4, at: 4 })
shiftWall(p, 4, [0, 0], [0.99, 0.9])
check(m)
assert.deepEqual(p.partitions[0], { a: [-1, -4], b: [-1, 4] })
assert.deepEqual(p.partitions[1].a, [-1, 2])
assert.equal(rooms(p).length, 3)
shiftWall(p, 0, [0, 0], [0.4, -1])
assert.equal(p.partitions[0].a[1], -5)
assert.equal(rooms(p).length, 3)
check(m)
resizeWall(p, 0, 12, 'b')
assert.equal(check(m).w, 12)
assert.deepEqual(p.outline[0], [-7, -5])
assert.equal(p.outline[3][0], -7)
assert.equal(rooms(p).length, 3)
splitWall(p, 0, [-5, -5])
assert.equal(check(m).plan.openings.at(-1).wall, 5)
assert.equal(p.openings.find((o) => o.wall === 1).at, 4)
splitWall(p, 5, [p.partitions[0].a[0], -3])
assert.equal(check(m).plan.openings.at(-1).wall, 6)
moveJoint(p, p.partitions[0].b, [-2, -3])
assert.deepEqual(p.partitions[1].a, [-2, -3])
assert.equal(rooms(check(m).plan).length, 3)
const diag = starter()
diag.plan.openings = []
diag.plan.outline = [
  [0, 0],
  [8, 0],
  [6, 5],
  [1, 5],
]
shiftWall(diag.plan, 1, [8, 0], [9, 0])
check(diag)
assert(Math.abs(diag.plan.outline[1][1]) < 1e-9)
assert(Math.abs(diag.plan.outline[2][1] - 5) < 1e-9)
assert.throws(() => splitWall(starter().plan, 0, [0, -4]), /проёма/)
assert.throws(() => resizeWall(p, 0, 0.1))
console.log(
  'PASS wall shift, angled supports, T joints, rectangle anchors, split, opening indices and shared point',
)
