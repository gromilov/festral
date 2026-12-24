import { project, projection, free } from './dist/project.mjs'
import { streetData } from './project/street.js'
import { railLine } from './project/rail.js'
import assert from 'node:assert/strict'
const model = project(streetData({ markers: [] }, true, projection))
const r = railLine(model.geo, model.ground)
console.log(
  r.paths.map((t) => t.length),
  r.duration,
)
let prev = r.sample(0),
  gap = 0,
  angle = 0,
  blocked = new Set()
for (let i = 0; i < r.duration; i += 0.05) {
  const o = r.sample(i)
  const {
    p: [x, y, z],
    u,
    v,
  } = o
  gap = Math.max(gap, Math.hypot(x - prev.p[0], z - prev.p[2]))
  angle = Math.max(angle, (Math.acos(Math.min(1, prev.u * u + prev.v * v)) * 180) / Math.PI)
  for (const [a, b] of [
    [11.2, 4.22],
    [0, 3.48],
    [5.7, 1.23],
    [-5.7, 1.23],
    [5.7, -1.23],
    [-5.7, -1.23],
  ]) {
    const X = x + a * u + b * v,
      Z = z + a * v - b * u
    if (!free(model.sites, X, Z)) blocked.add(a + ' ' + b + ' ' + o.leg)
  }
  prev = o
}
console.log(gap, angle, blocked)
assert(r.sample(r.duration).done)

assert.equal(blocked.size, 0)
assert(gap < 0.33 && angle < 2)
import { ride } from './project/ride.js'
let status, pose
const trip = ride({ line: r, move: (o) => (pose = o) }, (s) => (status = s))
const view = {}
trip.start()
trip.advance(0, view)
assert(status.name.includes('Лесгафта'))
trip.action('interior')
trip.advance(6, view)
assert(status.inside)
trip.action('pauseRide')
trip.advance(0, view)
const before = pose
trip.advance(5, view)
assert.deepEqual(before, pose)
trip.action('pauseRide')
const legs = new Set()
for (let i = 0; i < 1200; i++) {
  trip.advance(0.1, view)
  legs.add(pose.leg)
  assert(view.target.every(Number.isFinite))
}
assert(status.done && legs.size === 3)
trip.action('pauseRide')
trip.advance(0, view)
assert.equal(pose.leg, 0)
trip.exit(view)
assert(!trip.active && !status)
console.log('PASS stops, reversal, return, replay, exit')
