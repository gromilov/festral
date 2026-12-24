import fs from 'node:fs'
import assert from 'node:assert/strict'
import { normalizePlanModel } from './project/plan.js'
import { construct } from './project/construction.js'
import { rooms } from './project/rooms.js'
import { roofParts } from './project/heritage.js'
import { createWorld } from './dist/world.mjs'
import { project, local, walkStep, site, item } from './dist/project.mjs'
const model = JSON.parse(fs.readFileSync(process.argv[2] || '../../../Волкова-42/модель-3d.json'))
assert.deepEqual(normalizePlanModel(model), model)
const p = model.plan
assert.equal(rooms(p).length, 7)
assert.equal(roofParts(p).wing.b, 7.02)
let lights = 0,
  glass = 0,
  holes = 0
const box = (...v) => {
  if (v[10] === 'glass' && !v[9]?.startsWith('furniture-')) glass++
}
box.slab = (p, y, d, c, hole) => {
  if (hole) holes++
}
box.faces = () => {}
box.light = () => lights++
construct(model, box)
assert.deepEqual([lights, glass, holes], [p.lampOnly ? 1 : 14, 17, 1])
const { sites, ground } = project({
  markers: [{ folder: 'Волкова-42', lat: 55.784834, lon: 49.140304, model }],
})
const m = sites[0],
  engine = createWorld({ builders: { site } })
engine.dispatch({ op: 'load', world: { version: 1, objects: [item(m)] } })
for (const patch of [{ cut: true }, { upper: true }, { structure: true, upper: false }]) {
  engine.dispatch({ op: 'patch', id: m.id, params: patch })
}
engine.dispose()
const floor = m.y + 0.025 + 1.65
let loc = [-3.68, 8.5],
  pos = [0, 0, 0]
function travel(x, z) {
  const [a, b] = loc,
    n = Math.ceil(Math.hypot(x - a, z - b) / 0.048)
  for (let i = 1; i <= n; i++) {
    const q = [a + ((x - a) * i) / n, b + ((z - b) * i) / n]
    const next = walkStep(sites, ground, pos, ...local(m, ...q))
    assert.notEqual(next, pos, 'blocked at ' + q)
    pos = next
  }
  loc = [x, z]
}
travel(-3.68, 5.25)
travel(-5.85, 5.25)
travel(-5.85, 1.3)
assert.equal(walkStep(sites, ground, pos, ...local(m, -5, 1.3)), pos)
travel(-5.85, -3.18)
assert(Math.abs(pos[1] - floor - model.h) < 0.001)
travel(-1.23, -3.18)
travel(-1.23, 5.25)
travel(-3.68, 5.25)
travel(-3.68, 6.45)
assert.equal(walkStep(sites, ground, pos, ...local(m, -3.68, 6.8)), pos)
travel(-3.68, -3.18)
travel(-5.85, -3.18)
travel(-5.85, 5.25)
assert(Math.abs(pos[1] - floor) < 0.001)
travel(-3.68, 5.25)
travel(-3.68, 8.5)
console.log('PASS daylight, stairs, landing, upper rooms, guardrails, return through entrance')
