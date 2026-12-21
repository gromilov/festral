import {project,item,site,free,local} from './dist/project.mjs'
import {createWorld} from './dist/world.mjs'
import assert from 'node:assert/strict'
const home={folder:'Лесгафта 19',lat:55.787095,lon:49.144361,source:'card'}
const one=project({markers:[home]})
assert.equal(one.sites.length,1)
assert.equal(project({markers:[]}).sites.length,0)
const m=one.sites[0]
assert(m.home && m.elevation>85 && m.elevation<95)
assert(!free(one.sites,0,0))
assert(free(one.sites,...local(m,0,12)))
const other=project({markers:[{...home,lat:50,lon:35,source:'exif'}]})
assert(!other.sites[0].home && !other.land && other.sites[0].model.kind==='point')
const data={origin:{lat:50,lon:35},x0:-10,z0:-10,step:20,rows:2,cols:2,roads:[],heights:[1200,1200,1300,1300]}
const test=project({terrain:data,markers:[{...home,lat:50,lon:35}]})
assert.equal(test.sites[0].elevation,125)
assert.equal(test.ground(0,0),5)
assert.equal(test.land.elevation(12,0),null)
const engine=createWorld({builders:{site}})
engine.dispatch({op:'load',world:{version:1,objects:one.sites.map(item)}})
assert.equal(engine.state().objects.length,1)
engine.dispatch({op:'patch',...item(other.sites[0])})
assert.equal(engine.state().objects[0].params.kind,'point')
engine.dispose()
console.log('PASS project-only scene, height grid, custom terrain, collision and point markers')

