import fs from 'node:fs'
import assert from 'node:assert/strict'
import { normalizePlanModel } from './project/plan.js'
import { construct } from './project/construction.js'
import { rooms } from './project/rooms.js'
import { roofParts } from './project/heritage.js'
import { createWorld } from './dist/world.mjs'
import { project, local, walkStep, site, item } from './dist/project.mjs'
const model = JSON.parse(fs.readFileSync(process.argv[2] || '../../../Лесгафта 19/модель-3d.json'))
assert.deepEqual(normalizePlanModel(model), model)
const p = model.plan
assert.equal(rooms(p).length, 6)
assert.equal(roofParts(p).r, 7.07)
let lights = 0,
  glass = 0,
  holes = 0
const box = (...v) => {
  if (v[10] === 'glass') {
    glass++
    if (v[9]?.endsWith('bay-3')) portals.push(v[9])
  }
}
box.slab = (p, y, d, c, hole) => {
  if (hole) holes++
}
box.faces = () => {}
box.light = () => lights++
const portals = []
construct({ ...model, plate: true }, box)
assert.deepEqual(portals, ['floor-0-bay-3', 'floor-1-bay-3'])
assert.deepEqual(
  [lights, glass, holes],
  [12 + (p.furniture || []).filter((f) => ['lamp', 'desk', 'work', 'cat'].includes(f.kind)).length, 35, 1],
)
const { sites, ground } = project({
  markers: [{ folder: 'Лесгафта 19', lat: 55.787095, lon: 49.144361, model }],
})
const m = sites[0],
  engine = createWorld({ builders: { site } })
engine.dispatch({ op: 'load', world: { version: 1, objects: [item(m)] } })
for (const patch of [{ cut: true }, { upper: true }, { structure: true, upper: false }]) {
  engine.dispatch({ op: 'patch', id: m.id, params: patch })
}
engine.dispose()
const floor = m.y + 0.025 + 1.65
let loc = [-5.86, 8.5],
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
travel(-5.86, 5)
travel(-5.86, 5)
travel(-5.86, -2.5)
assert(Math.abs(pos[1] - floor - model.h) < 0.001)
travel(-4.97, -2.5)
travel(-4.97, 0)
travel(0, 0)
travel(-4.97, 0)
travel(-4.97, -2.5)
travel(-5.86, -2.5)
travel(-5.86, 5)
travel(-5.86, 5)
assert(Math.abs(pos[1] - floor) < 0.001)
travel(-5.86, 8.5)
console.log('PASS classic facade, windows, levels, stairs and walk')
