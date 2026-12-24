import { project, free, item, site, projection } from './dist/project.mjs'
import { streetData, pathFor } from './project/street.js'
import { createWorld } from './dist/world.mjs'
import fs from 'node:fs'
const markers = [
  ['Волкова-42', 55.784834, 49.140304, 'mal42.json'],
  ['Волкова 42А', 55.784726, 49.140022, 'volkova42a.json'],
  ['Лесгафта 19', 55.787095, 49.144361, 'home19.json'],
].map(([folder, lat, lon, f]) => ({
  folder,
  title: folder,
  lat,
  lon,
  model: JSON.parse(fs.readFileSync(process.argv[2] ? f : '../../../' + folder + '/модель-3d.json')),
}))

const m = project(streetData({ markers }, true, projection)),
  path = pathFor(m.geo)
import { streetscape, yards } from './project/lanes.js'
import assert from 'node:assert/strict'
const fences = streetscape(m)
assert(fences.params.gates.length > 0)
assert.equal(m.sites.length, 48)
assert.equal(streetData({ markers }, false, projection).markers.length, 36)
const engine = createWorld({ builders: { site, yards } })
engine.dispatch({ op: 'load', world: { version: 1, objects: [...m.sites.map(item), fences] } })
engine.dispose()
console.log(m.sites.length, path.total)
for (const s of m.sites) {
  for (let t = 0; t < path.total; t += 0.1)
    if (!free([s], ...path.pos(t))) {
      throw Error('blocked ' + s.title + ' ' + t)
    }
  for (const a of m.sites) {
    if (a.id >= s.id) continue
    const sep = [a, s]
      .flatMap((b) => [b.model.yaw, b.model.yaw + 90])
      .some((d) => {
        const r = (d * Math.PI) / 180
        const size = (b) => {
          const u = r - (b.model.yaw * Math.PI) / 180
          return (Math.abs(Math.cos(u)) * b.model.w + Math.abs(Math.sin(u)) * b.model.d) / 2
        }
        return Math.abs((a.x - s.x) * Math.cos(r) - (a.z - s.z) * Math.sin(r)) > size(a) + size(s)
      })
    if (!sep) throw Error('overlap ' + a.title + ' ' + s.title)
  }
}
const base = project(streetData({markers}, false, projection))
assert.equal(base.sites.filter(h=>h.historical).length,18)
assert.equal(new Set(base.sites.map(h=>h.title)).size,36)
for(const h of base.sites.filter(h=>h.historical)){
  assert.ok(Number.isInteger(h.view) && h.elevation != null, h.title)
  for(const [a,b,c,d,w] of base.land.roads){
    if(w<5)continue
    const steps=Math.ceil(Math.hypot(c-a,d-b))
    const r=h.model.yaw*Math.PI/180, cos=Math.cos(r),sin=Math.sin(r)
    for(let i=0;i<=steps;i++){
      const x=a+(c-a)*i/steps-h.x,z=b+(d-b)*i/steps-h.z
      const dx=Math.abs(x*cos-z*sin)-h.model.w/2
      const dz=Math.abs(x*sin+z*cos)-h.model.d/2
      assert.ok(Math.hypot(Math.max(0,dx),Math.max(0,dz))>w/2,h.title)
    }
  }
}
