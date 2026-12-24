import {tram} from './tram.js'
import {winter} from '../walk/winter.js'
import {rad,local} from './model.js'

export function landscape(ctx,model,current){
  const {scene,THREE:T}=ctx,{land,datum,ground}=model
  const root=new T.Group()
  scene.add(root)
  const add=(geometry,material)=>{
    const mesh=new T.Mesh(geometry,material)
    root.add(mesh)
    return mesh
  }
  const floor=add(new T.PlaneGeometry(200000,200000),new T.MeshStandardMaterial({color:0xc2cede}))
  floor.rotation.x=-Math.PI/2
  floor.position.y=-.12
  const vertices=[],colors=[]
  function triangle(a,b,c,color){
    for(const v of [a,b,c]){vertices.push(v[0],v[1],v[2]);colors.push(...(color||v[3]).toArray())}
  }
  if(land){
    const {cols,rows,step,x0,z0,heights}=land
    const points=heights.map((h,i)=>{
      if(h==null)return null
      const y=h/10-datum
      const color=new T.Color(0x9caec6).lerp(new T.Color(0xe5edfa),Math.min(1,y/45))
      return [x0+i%cols*step,y,z0+Math.floor(i/cols)*step,color]
    })
    for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
      const n=i+j*cols,a=points[n],b=points[n+1],c=points[n+cols],d=points[n+cols+1]
      if(a&&b&&c&&d){triangle(a,c,b);triangle(b,c,d)}
    }
    const road=new T.Color(0x65738a),walk=new T.Color(0xeef4ff)
    for(const [x,z,u,v,width] of land.roads){
      const len=Math.hypot(u-x,v-z)
      if(!len)continue
      const dx=(u-x)/len,dz=(v-z)/len,steps=Math.ceil(len/3)
      function at(i,s){
        const X=x+dx*i*len/steps-dz*s,Z=z+dz*i*len/steps+dx*s
        return [X,ground(X,Z)+.135,Z]
      }
      const w=width/2
      for(const [l,r,color] of [[-w,w,road],[-w-1.6,-w,walk],[w,w+1.6,walk]]){
        for(let i=0;i<steps;i++){
          const a=at(i,l),b=at(i,r),c=at(i+1,l),d=at(i+1,r)
          triangle(a,b,c,color);triangle(b,d,c,color)
        }
      }
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geom.computeVertexNormals()
    const terrain=add(geom,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
    terrain.receiveShadow=true
  }
  const effect=winter(ctx,{h:3.25,project:true})
  const fog=scene.fog
  const night=new T.Color(0x374865),day=new T.Color(0xb7cbe1)

  const train=model.street?tram(T,root,model):null
  let lastCamera
  return {
    train,point(x,y){
      if(!lastCamera)return null
      const ray=new T.Raycaster()
      ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),lastCamera)
      const hit=ray.intersectObjects(root.children)[0]
      return hit && model.geo.ll(hit.point.x,hit.point.z)
    },
    update({camera,light}){
      lastCamera=camera
      train?.update(light,current().walking)
      const {selected:m,mode}=current()
      const street=mode==='walk'
      const framed=!model.street && m && !m.model.plan && mode!=='all' && m.model.kind==='house'
      const group=effect.group
      group.visible=!!framed
      if(framed){
        const p=m.model,[x,z]=local(m,0,p.d/2)
        group.position.set(x,m.y,z)
        group.rotation.y=p.yaw*rad
        effect.house.h=p.h
        for(const lamp of effect.lamps){
          const [lx,lz]=local(m,lamp.x,lamp.z+p.d/2)
          const offset=ground(lx,lz)-m.y
          for(const {obj,y} of lamp.parts)obj.position.y=y+offset
        }

      }
      scene.fog=street?fog:null
      scene.background=night.clone().lerp(day,light)
      effect.update({camera,light})
      if(street){
        fog.density=.027-.012*light
        if(framed)effect.dome.position.copy(group.worldToLocal(camera.position.clone()))
      }
      effect.dome.visible=!!(street&&framed)
    },
    dispose(){
      train?.dispose();effect.dispose()
      root.traverse(m=>{m.geometry?.dispose();m.material?.dispose()})
      scene.remove(root)
    }
  }
}
