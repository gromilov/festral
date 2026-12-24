import {frontage} from './frontage.js'
import kazan from './kazan.json'
import {builders} from '../example/kazan.js'
import base from './lesgafta.json'

export const rad=Math.PI/180, meter=6371000*rad
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export const validPoint=m=>Number.isFinite(m.lat)&&Math.abs(m.lat)<=90&&Number.isFinite(m.lon)&&Math.abs(m.lon)<=180
export function projection(origin){
  const k=meter*Math.max(.0001,Math.cos(origin.lat*rad))
  return {
    xy:({lat,lon})=>[(((lon-origin.lon)+540)%360-180)*k,(origin.lat-lat)*meter],
    ll:(x,z)=>({lat:origin.lat-z/meter,lon:((origin.lon+x/k+540)%360)-180})
  }
}
export function terrain(data,origin){
  const {step,cols,rows,heights}=data
  const [dx,dz]=projection(origin).xy(data.origin)
  const x0=dx+data.x0,z0=dz+data.z0
  const lookup=(i,j)=>heights[i+j*cols]
  function elevation(x,z){
    const u=(x-x0)/step,v=(z-z0)/step,i=Math.floor(u),j=Math.floor(v)
    if(i<0||j<0||i>=cols-1||j>=rows-1)return null
    const a=lookup(i,j),b=lookup(i+1,j),c=lookup(i,j+1),d=lookup(i+1,j+1)
    if(![a,b,c,d].every(Number.isFinite))return null
    const s=u-i,t=v-j
    return (s+t<=1?a+(b-a)*s+(c-a)*t:d+(c-d)*(1-s)+(b-d)*(1-t))/10
  }
  return {x0,z0,step,cols,rows,heights,elevation,roads:data.roads.map(([a,b,c,d,w])=>[a+dx,b+dz,c+dx,d+dz,w])}
}
function facing(m,roads){
  let angle=0,dist=65
  for(const [a,b,c,d] of roads){
    const dx=c-a,dz=d-b
    const t=clamp(((m.x-a)*dx+(m.z-b)*dz)/(dx*dx+dz*dz||1),0,1)
    const x=a+t*dx-m.x,z=b+t*dz-m.z,r=Math.hypot(x,z)
    if(r<dist && r>1){dist=r;angle=Math.atan2(x,z)/rad}
  }
  return Math.round(angle)
}
export function project(data){
  const markers=data.markers.filter(validPoint)
  const origin=markers[0]||data.terrain?.origin||{lat:0,lon:0}
  const geo=projection(origin)
  const sites=markers.map((m,i)=>{
    const [x,z]=geo.xy(m)
    const home=Math.hypot((m.lat-55.78710)*meter,(m.lon-49.14436)*meter*.562)<12 && [m.address,m.title,m.folder].some(s=>/лесгафта[\s,–-]+(?:д\.?\s*)?19(?:$|[\s,(])/i.test(s||''))
    return {...m,x,z,home,saved:!!m.model,id:'site-'+i}
  })
  let land=terrain(data.terrain||kazan,origin)
  const covered=sites.filter(m=>land.elevation(m.x,m.z)!=null)
  if(!covered.length)land=null
  const datum=land?land.heights.reduce((n,h)=>h==null?n:Math.min(n,h),Infinity)/10:0
  const ground=(x,z)=>(land?.elevation(x,z)??datum)-datum
  const paints=['#546f77','#916245','#7e5142','#536d65','#8a7353']
  for(const m of sites){
    const seed=Array.from(m.folder).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,0)
    m.elevation=land?.elevation(m.x,m.z)??null
    m.y=ground(m.x,m.z)

    const defaults=m.home?{...base,yaw:1,kind:'house'}:{
      kind:m.source==='exif'||/выставка/i.test(m.address||'')?'point':'house',
      w:10,d:8,h:3.1,levels:1+seed%2,yaw:facing(m,land?.roads||[]),paint:paints[seed%paints.length]}
    m.model={...defaults,...m.model}
    if(m.model.plan){
      const samples=m.model.plan.outline.map(([x,z])=>ground(...local(m,x,z)))
      m.y=Math.max(m.y,...samples)+.12
      m.baseDepth=Math.max(.35,m.y-Math.min(...samples)+.3)
    }
  }
  return {origin,geo,sites,ground,land,datum,missing:data.missing||[]}
}
export function item(m){
  const p=m.model,n=Math.max(3,Math.floor(p.w/2.3))
  return {id:m.id,position:[m.x,m.y,m.z],type:'site',yaw:p.yaw,params:{...p,...(p.plan?{baseDepth:m.baseDepth}:{}),n,trim:'#ecd09c',doors:[0],sideDoor:m.home,plate:m.home,litBay:Math.floor(n/2)}}
}
export function local(m,x,z){
  const a=m.model.yaw*rad
  return [m.x+x*Math.cos(a)+z*Math.sin(a),m.z+z*Math.cos(a)-x*Math.sin(a)]
}
import {construct} from './construction.js'
import {blocked,inside} from './plan.js'
export function site(p,box){
  if(p.facade)return frontage(p,box)
  if(p.plan)return construct(p,box)
  if(p.kind==='point'){
    box(0,1.3,0,.13,2.7,.13,'#373f50')
    box(0,2.8,0,.75,.75,.75,'#ffd484',0,0,'point',true)
    return
  }
  box(0,-1.45,0,p.w,2.91,p.d,'#735447')
  builders.house(p,(x,y,z,...args)=>box(x,y,z+p.d/2,...args))
  if(p.plate){
    for(const [x,segments] of [[-.108,'bc'],[.072,'abcdfg']]) for(const seg of segments){
      const k='abcdefg'.indexOf(seg),flat=[0,3,6].includes(k)
      box(x+[0,1,1,0,-1,-1,0][k]*.052,2.92+[2,1,-1,-2,-1,0,0][k]*.056,p.d/2+.227,flat?.117:.019,flat?.019:.12,.012,'#ffebc1',0,0,null,true)
    }
  }
}
export function free(sites,x,z){
  return !sites.some(m=>{
    if(m.model.kind==='point')return false
    const a=m.model.yaw*rad, dx=x-m.x,dz=z-m.z
    if(m.model.plan)return blocked(m.model.plan,[dx*Math.cos(a)-dz*Math.sin(a),dx*Math.sin(a)+dz*Math.cos(a)])
    return Math.abs(dx*Math.cos(a)-dz*Math.sin(a))<m.model.w/2+.55 &&
      Math.abs(dx*Math.sin(a)+dz*Math.cos(a))<m.model.d/2+.6
  })
}


export function eyeHeight(sites,ground,x,z){
 for(const m of sites)if(m.model.plan){
 const a=m.model.yaw*rad,dx=x-m.x,dz=z-m.z
 if(inside([dx*Math.cos(a)-dz*Math.sin(a),dx*Math.sin(a)+dz*Math.cos(a)],m.model.plan))return m.y+.025+1.65
 }
 return ground(x,z)+1.65
}

// Keep floor identity on the landings. Enter the flight only through an open end.
export function walkStep(sites,ground,from,x,z){
 const [oldX,eye,oldZ]=from
 if(!free(sites,x,z))return from
 for(const m of sites){
  const p=m.model.plan,s=p?.stair
  if(!s)continue
  const a=m.model.yaw*rad,c=Math.cos(a),d=Math.sin(a)
  const relative=(X,Z)=>[(X-m.x)*c-(Z-m.z)*d,(X-m.x)*d+(Z-m.z)*c]
  const q=relative(x,z),prev=relative(oldX,oldZ)
  const floor=m.y+.025+1.65,h=m.model.h
  const upper=inside(prev,p)&&eye>floor+h/2
  if(upper&&(!inside(q,p)||blocked(p,q,true)))return from
  if(!inside(q,p))continue
  const on=([u,v])=>Math.abs(u-s.x)<=s.w/2+.06 && v<s.z && v>s.z-s.run
  if(on(q)){
    if(Math.abs(q[0]-s.x)>s.w/2-.16)return from
    if(!on(prev)&&(upper?prev[1]>s.z-s.run:prev[1]<s.z))return from
    const elevation=(s.z-q[1])*h/s.run
    if(Math.abs(floor+elevation-eye)>.34)return from
    return [x,floor+elevation,z]
  }
  if(on(prev)&&q[1]>s.z-s.run&&q[1]<s.z)return from
  if(upper&&Math.abs(q[0]-s.x)<s.w/2+.12&&q[1]>=s.z&&q[1]<s.z+.16)return from
  return [x,floor+(upper?h:0),z]
 }
 return [x,eyeHeight(sites,ground,x,z),z]
}
